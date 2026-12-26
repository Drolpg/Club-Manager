"""Chave de idempotência nas criações (ADR-030): repetir o mesmo envio devolve o registro já criado.

A linha da chave é a primeira gravação da transação da criação. Dois envios iguais ao mesmo tempo esperam um
pelo outro no índice único: o segundo recebe a resposta do primeiro ou, se ele foi desfeito, cria.
"""

import functools
import hashlib
import json
import logging
import uuid
from collections.abc import Callable
from datetime import datetime, timedelta
from typing import Any, overload

from django.core.files.uploadedfile import UploadedFile
from django.db import transaction
from django.http import HttpResponse, QueryDict
from django.http.response import HttpResponseBase
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.exceptions import ValidationError
from rest_framework.renderers import JSONRenderer
from rest_framework.request import Request

from kernel.errors import BusinessError
from kernel.models import ChaveDeIdempotencia

logger = logging.getLogger(__name__)

CABECALHO = "Idempotency-Key"
VALIDADE = timedelta(hours=48)

_PARAMETRO = OpenApiParameter(
    CABECALHO,
    OpenApiTypes.UUID,
    OpenApiParameter.HEADER,
    description=(
        "UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. "
        "A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). "
        "Vale por 48 horas."
    ),
)


def _reutilizada() -> BusinessError:
    return BusinessError(
        "CHAVE_DE_IDEMPOTENCIA_REUTILIZADA",
        "Esta chave já foi usada em outro envio. Envie de novo.",
        status=409,
    )


def _ja_registrado() -> BusinessError:
    return BusinessError("ENVIO_JA_REGISTRADO", "Este envio já foi registrado. Confira a lista.", status=409)


def _ler_chave(texto: str) -> uuid.UUID:
    try:
        chave = uuid.UUID(texto)
        # `uuid.UUID` também aceita `{...}`, `urn:uuid:` e texto sem hífens: só vale a forma do contrato.
        if str(chave) == texto.lower():
            return chave
    except ValueError:
        pass
    raise ValidationError({CABECALHO: ["Envie um UUID válido."]})


def resumo_do_conteudo(dados: Any) -> str:
    """SHA-256 do conteúdo já lido pelo DRF. A ordem dos campos e o separador do multipart não contam."""
    resumo = hashlib.sha256()

    def juntar(rotulo: str, conteudo: bytes) -> None:
        # O rótulo e o tamanho impedem que dois conteúdos diferentes formem os mesmos bytes.
        resumo.update(f"{rotulo}:{len(conteudo)}:".encode())
        resumo.update(conteudo)

    if not isinstance(dados, QueryDict):
        juntar("json", json.dumps(dados, sort_keys=True, separators=(",", ":")).encode())
        return resumo.hexdigest()

    for campo, valores in sorted(dados.lists()):
        for valor in valores:
            juntar("campo", campo.encode())
            if isinstance(valor, UploadedFile):
                juntar("nome", (valor.name or "").encode())
                juntar("tipo", (valor.content_type or "").encode())
                juntar("arquivo", _resumo_do_arquivo(valor))
            else:
                juntar("texto", str(valor).encode())
    return resumo.hexdigest()


def _resumo_do_arquivo(arquivo: UploadedFile[Any]) -> bytes:
    """Lido em partes, sem trazer um arquivo grande para a memória, e devolvido ao início para a validação."""
    resumo = hashlib.sha256()
    tamanho = 0
    for parte in arquivo.chunks():
        resumo.update(parte)
        tamanho += len(parte)
    arquivo.seek(0)
    return f"{tamanho}:{resumo.hexdigest()}".encode()


def _reservar(
    usuario_id: uuid.UUID, chave: uuid.UUID, rota: str, resumo: str
) -> tuple[ChaveDeIdempotencia, bool]:
    """A linha da chave e se ela é deste envio. Espera quem estiver usando a mesma chave agora."""
    # Duas voltas: a limpeza pode apagar a linha vencida entre o conflito e a leitura.
    for _ in range(2):
        nova = ChaveDeIdempotencia(
            usuario_id=usuario_id, chave=chave, rota=rota, resumo=resumo, criada_em=timezone.now()
        )
        ChaveDeIdempotencia.objects.bulk_create([nova], ignore_conflicts=True)
        linha = ChaveDeIdempotencia.objects.filter(usuario_id=usuario_id, chave=chave).first()
        if linha is not None:
            return linha, linha.id == nova.id
    raise RuntimeError("A linha da chave de idempotência sumiu duas vezes seguidas.")


def _repetir(linha: ChaveDeIdempotencia, rota: str, resumo: str) -> HttpResponse:
    if (linha.rota, linha.resumo) != (rota, resumo):
        raise _reutilizada()
    if linha.corpo is None:
        raise _ja_registrado()
    return HttpResponse(linha.corpo, status=linha.codigo, content_type="application/json")


def _atender(
    request: Request, atender: Callable[[], HttpResponseBase], *, guarda_resposta: bool
) -> HttpResponseBase:
    chave = _ler_chave(request.headers[CABECALHO])
    # O resumo sai antes de abrir a transação: ler o arquivo pode demorar.
    rota, resumo = request.path, resumo_do_conteudo(request.data)
    with transaction.atomic():
        linha, nova = _reservar(uuid.UUID(str(request.user.pk)), chave, rota, resumo)
        if not nova:
            return _repetir(linha, rota, resumo)
        resposta = atender()
        if not 200 <= resposta.status_code < 300:
            transaction.set_rollback(True)
            return resposta
        linha.codigo = resposta.status_code
        if guarda_resposta:
            # O texto, e não JSONB, que mudaria a ordem dos campos.
            linha.corpo = JSONRenderer().render(getattr(resposta, "data", None)).decode()
        linha.save(update_fields=["codigo", "corpo"])
        return resposta


@overload
def idempotente[M: Callable[..., HttpResponseBase]](metodo: M) -> M: ...


@overload
def idempotente[M: Callable[..., HttpResponseBase]](*, guarda_resposta: bool) -> Callable[[M], M]: ...


def idempotente(metodo: Any = None, *, guarda_resposta: bool = True) -> Any:
    """Protege da repetição o método `post` de uma view que exige pessoa autenticada.

    Sem o cabeçalho, nada muda. Fica no método, e não no `dispatch`: ali o DRF já trocou a exceção por uma
    resposta, e aqui ela atravessa a transação e desfaz tudo, inclusive a chave. A autenticação e a permissão
    da rota já foram conferidas. Com `guarda_resposta=False`, para a rota que devolve um segredo, a resposta
    não é guardada e a repetição recebe 409.
    """

    def proteger(original: Callable[..., HttpResponseBase]) -> Any:
        @functools.wraps(original)
        def post(self: Any, request: Request, *args: Any, **kwargs: Any) -> HttpResponseBase:
            if CABECALHO not in request.headers:
                return original(self, request, *args, **kwargs)
            return _atender(
                request,
                lambda: original(self, request, *args, **kwargs),
                guarda_resposta=guarda_resposta,
            )

        # O teste das rotas confere por esta marca que toda rota de criação está protegida.
        post.confere_a_chave = True  # type: ignore[attr-defined]
        return extend_schema(parameters=[_PARAMETRO])(post)

    return proteger if metodo is None else proteger(metodo)


def apagar_vencidas(agora: datetime) -> int:
    """Apaga as chaves com mais de 48 horas. O log diz só quantas: o corpo pode ter dado pessoal."""
    apagadas, _ = ChaveDeIdempotencia.objects.filter(criada_em__lt=agora - VALIDADE).delete()
    logger.info("Chaves de idempotência apagadas: %d", apagadas)
    return apagadas
