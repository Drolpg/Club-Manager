"""Cadastro de chaves Pix do clube: o admin mantém, só uma é a padrão e nenhuma se repete (RN-031)."""

import uuid

from django.db import IntegrityError, transaction

from auditoria import public as auditoria
from financeiro.erros import em_uso_por_recorrencias, erro
from financeiro.models import RESTRICAO_CHAVE_PIX_ATIVA, RESTRICAO_CHAVE_PIX_PADRAO, ChavePix
from financeiro.services.autorizacao import exigir_admin, exigir_leitura_gestao

ITEM_AUDITORIA = "chave_pix"
_REPETIDA_DESATIVADA = (
    "Esta chave Pix já está cadastrada, mas desativada. Reative-a na lista em vez de cadastrar outra."
)


def _auditar(
    ator_id: uuid.UUID, chave: ChavePix, acao: str, campos_alterados: list[str] | None = None
) -> None:
    dados: dict[str, object] = {"tipo": chave.tipo, "padrao": chave.padrao, "ativa": chave.ativa}
    if campos_alterados is not None:
        # Só os nomes: a chave pode ser telefone, e-mail ou documento, e não vai nem mascarada (RNF-13).
        dados["campos_alterados"] = campos_alterados
    auditoria.registrar(
        ator_id=ator_id,
        acao=acao,
        item_tipo=ITEM_AUDITORIA,
        item_id=chave.id,
        dados=dados,
    )


def _buscar_bloqueada(chave_id: uuid.UUID) -> ChavePix:
    chave = ChavePix.objects.select_for_update().filter(pk=chave_id).first()
    if chave is None:
        raise erro("NOT_FOUND")
    return chave


def _recusar_repetida(chave: ChavePix, *, so_ativas: bool = False) -> None:
    """Compara o valor já normalizado, sem olhar o tipo. A mensagem não repete a chave (RNF-13)."""
    iguais = ChavePix.objects.filter(chave=chave.chave).exclude(pk=chave.pk)
    if iguais.filter(ativa=True).exists():
        raise erro("CHAVE_PIX_JA_CADASTRADA")
    if not so_ativas and iguais.exists():
        raise erro("CHAVE_PIX_JA_CADASTRADA", mensagem=_REPETIDA_DESATIVADA)


def _restricao_violada(exc: IntegrityError) -> str | None:
    return getattr(getattr(exc.__cause__, "diag", None), "constraint_name", None)


def _salvar(chave: ChavePix) -> None:
    """Salva a chave; o que mudou ao mesmo tempo é barrado pelos índices únicos, e o cliente recebe 409."""
    try:
        with transaction.atomic():
            chave.save()
    except IntegrityError as exc:
        restricao = _restricao_violada(exc)
        if restricao == RESTRICAO_CHAVE_PIX_ATIVA:
            raise erro("CHAVE_PIX_JA_CADASTRADA") from exc
        if restricao == RESTRICAO_CHAVE_PIX_PADRAO:
            # A mesma chave, cadastrada duas vezes como padrão, viola os dois índices, e o banco só diz um.
            _recusar_repetida(chave, so_ativas=True)
            raise erro("CHAVE_PIX_PADRAO_ALTERADA") from exc
        raise


def _desmarcar_padrao_atual(ator_id: uuid.UUID, *, exceto_id: uuid.UUID | None = None) -> None:
    qs = ChavePix.objects.select_for_update().filter(padrao=True)
    if exceto_id is not None:
        qs = qs.exclude(pk=exceto_id)
    atual = qs.first()
    if atual is not None:
        atual.desmarcar_padrao()
        atual.save(update_fields=["padrao"])
        _auditar(ator_id, atual, "CHAVE_PIX_DEIXOU_DE_SER_PADRAO")


def listar(ator_id: uuid.UUID, *, incluir_inativas: bool = False) -> list[ChavePix]:
    if incluir_inativas:
        exigir_admin(ator_id)
    else:
        exigir_leitura_gestao(ator_id)
    qs = ChavePix.objects.all()
    if not incluir_inativas:
        qs = qs.filter(ativa=True)
    return list(qs)


@transaction.atomic
def cadastrar(
    *,
    ator_id: uuid.UUID,
    tipo: str,
    chave: str,
    nome_recebedor: str,
    cidade: str,
    padrao: bool,
) -> ChavePix:
    exigir_admin(ator_id)
    if padrao:
        _desmarcar_padrao_atual(ator_id)
    registro = ChavePix.criar(
        tipo=tipo,
        chave=chave,
        nome_recebedor=nome_recebedor,
        cidade=cidade,
        padrao=padrao,
    )
    # Depois da trava da padrão: quem esperou por ela já vê a chave que o outro confirmou.
    _recusar_repetida(registro)
    _salvar(registro)
    _auditar(ator_id, registro, "CHAVE_PIX_CADASTRADA")
    return registro


@transaction.atomic
def editar(
    *,
    ator_id: uuid.UUID,
    chave_id: uuid.UUID,
    tipo: str,
    chave: str,
    nome_recebedor: str,
    cidade: str,
) -> ChavePix:
    exigir_admin(ator_id)
    registro = _buscar_bloqueada(chave_id)
    alterados = registro.editar(tipo=tipo, chave=chave, nome_recebedor=nome_recebedor, cidade=cidade)
    if "chave" in alterados:
        _recusar_repetida(registro)
    _salvar(registro)
    _auditar(ator_id, registro, "CHAVE_PIX_EDITADA", alterados)
    return registro


@transaction.atomic
def marcar_padrao(*, ator_id: uuid.UUID, chave_id: uuid.UUID) -> ChavePix:
    exigir_admin(ator_id)
    registro = _buscar_bloqueada(chave_id)
    if not registro.ativa:
        raise erro("CHAVE_PIX_INATIVA")
    _desmarcar_padrao_atual(ator_id, exceto_id=registro.id)
    registro.marcar_como_padrao()
    _salvar(registro)
    _auditar(ator_id, registro, "CHAVE_PIX_DEFINIDA_PADRAO")
    return registro


@transaction.atomic
def desativar(*, ator_id: uuid.UUID, chave_id: uuid.UUID) -> ChavePix:
    exigir_admin(ator_id)
    registro = _buscar_bloqueada(chave_id)
    registro.desativar()
    # Com a chave travada: quem cria ou edita uma recorrência trava a mesma linha antes de usá-la.
    em_uso = registro.recorrencias.filter(ativa=True).count()
    if em_uso:
        raise em_uso_por_recorrencias("CHAVE_PIX_EM_USO", em_uso)
    registro.save(update_fields=["ativa", "padrao"])
    _auditar(ator_id, registro, "CHAVE_PIX_DESATIVADA")
    return registro


@transaction.atomic
def reativar(*, ator_id: uuid.UUID, chave_id: uuid.UUID) -> ChavePix:
    exigir_admin(ator_id)
    registro = _buscar_bloqueada(chave_id)
    registro.reativar()
    _recusar_repetida(registro, so_ativas=True)
    _salvar(registro)
    _auditar(ator_id, registro, "CHAVE_PIX_REATIVADA")
    return registro


def historico(*, ator_id: uuid.UUID, chave_id: uuid.UUID) -> list[auditoria.Registro]:
    exigir_admin(ator_id)
    if not ChavePix.objects.filter(pk=chave_id).exists():
        raise erro("NOT_FOUND")
    return auditoria.historico_do_item(ITEM_AUDITORIA, chave_id)
