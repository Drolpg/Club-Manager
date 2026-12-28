"""Publicar uma versão: o que o servidor aceita, o que guarda e o que recusa (RF-196 e RF-197)."""

import hashlib
import logging
import tempfile
from pathlib import Path
from typing import Any

import pytest
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import TemporaryUploadedFile
from django.db import IntegrityError, transaction

from aplicativo.models import VersaoDoAplicativo
from aplicativo.services import versoes
from aplicativo.tests import apk
from aplicativo.tests.apoio import arquivo, envio, no_disco, publicar
from auditoria import public as auditoria
from kernel.errors import BusinessError
from tests import apoio

pytestmark = pytest.mark.django_db


def _recusa(admin: apoio.Usuario, dados: bytes, novidades: str = "Melhorias.") -> BusinessError:
    with pytest.raises(BusinessError) as erro:
        versoes.publicar(ator_id=admin.id, arquivo=envio(dados), novidades=novidades)
    return erro.value


def test_publica_com_a_versao_e_o_codigo_lidos_do_arquivo(admin: apoio.Usuario, pasta: Path) -> None:
    dados = arquivo(codigo=4, versao="1.3.0")

    publicada = versoes.publicar(ator_id=admin.id, arquivo=envio(dados), novidades="Avisos novos.")

    assert (publicada.codigo, publicada.versao) == (4, "1.3.0")
    assert publicada.tamanho == len(dados)
    assert publicada.sha256 == hashlib.sha256(dados).hexdigest()
    assert publicada.publicada_por_id == admin.id
    assert no_disco(pasta) == [f"{publicada.id}.apk"]
    assert (pasta / f"{publicada.id}.apk").read_bytes() == dados
    assert versoes.atual() == publicada


def test_a_publicacao_fica_na_auditoria(admin: apoio.Usuario) -> None:
    publicada = publicar(admin.id)

    [registro] = auditoria.historico_do_item("aplicativo.versao", publicada.id)

    assert (registro.acao, registro.ator_id) == ("APLICATIVO_PUBLICADO", admin.id)
    assert registro.dados == {
        "versao": "1.2.0",
        "codigo": 3,
        "tamanho": publicada.tamanho,
        "sha256": publicada.sha256,
    }


def test_publica_o_envio_grande_que_o_django_guarda_num_arquivo_temporario(
    admin: apoio.Usuario, pasta: Path
) -> None:
    dados = arquivo()
    temporario = TemporaryUploadedFile("app.apk", "application/octet-stream", len(dados), None)
    temporario.write(dados)
    temporario.seek(0)

    publicada = versoes.publicar(ator_id=admin.id, arquivo=temporario, novidades="Melhorias.")

    assert (pasta / f"{publicada.id}.apk").read_bytes() == dados


def test_o_arquivo_guardado_pode_ser_lido_pelo_proxy(admin: apoio.Usuario, pasta: Path) -> None:
    """O temporário nasce fechado para os outros usuários; o proxy é outro contêiner."""
    dados = arquivo()
    temporario = TemporaryUploadedFile("app.apk", "application/octet-stream", len(dados), None)
    temporario.write(dados)
    temporario.seek(0)

    publicada = versoes.publicar(ator_id=admin.id, arquivo=temporario, novidades="Melhorias.")

    assert (pasta / f"{publicada.id}.apk").stat().st_mode & 0o444 == 0o444


@pytest.mark.parametrize(
    ("dados", "codigo"),
    [
        (b"isto nao e um APK", "ASSINATURA_DO_APLICATIVO_INVALIDA"),
        (b"", "VALIDATION_ERROR"),
        (apk.sem_assinatura(), "ASSINATURA_DO_APLICATIVO_INVALIDA"),
        (apk.apk(apk.chave("outra")), "ASSINATURA_DO_APLICATIVO_INVALIDA"),
        (
            apk.apk(base=apk.sem_assinatura(do_manifesto=apk.manifesto(pacote="app.outro"))),
            "APLICATIVO_INVALIDO",
        ),
        (apk.apk(base=apk.sem_assinatura(do_manifesto=b"texto")), "APLICATIVO_INVALIDO"),
        (
            apk.apk(base=apk.sem_assinatura(endereco="https://ensaio.exemplo")),
            "APLICATIVO_DE_OUTRO_ENDERECO",
        ),
    ],
)
def test_recusa_sem_guardar_arquivo_nem_registro(
    admin: apoio.Usuario, pasta: Path, dados: bytes, codigo: str
) -> None:
    assert _recusa(admin, dados).code == codigo

    assert no_disco(pasta) == []
    assert not VersaoDoAplicativo.objects.exists()


def test_recusa_acima_do_teto_sem_abrir_o_arquivo(admin: apoio.Usuario, monkeypatch: Any) -> None:
    monkeypatch.setattr(versoes, "TAMANHO_MAXIMO", 1000)

    erro = _recusa(admin, arquivo())

    assert (erro.code, erro.status) == ("VALIDATION_ERROR", 400)
    assert erro.details == {"arquivo": ["O arquivo passa de 60 MB."]}


def test_a_recusa_pela_assinatura_deixa_um_alerta_so_com_o_codigo(
    admin: apoio.Usuario, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.WARNING, logger="aplicativo.services.versoes"):
        _recusa(admin, apk.apk(apk.chave("outra")), novidades="texto do administrador")

    [linha] = [r for r in caplog.records if r.name == "aplicativo.services.versoes"]
    assert linha.__dict__["erro"] == "ASSINATURA_DO_APLICATIVO_INVALIDA"
    assert linha.getMessage() == "Publicação do aplicativo recusada"


def test_sem_a_impressao_no_servidor_publicar_fica_desligado(admin: apoio.Usuario, settings: Any) -> None:
    antes = publicar(admin.id)
    settings.IMPRESSAO_DO_APLICATIVO = ""

    assert _recusa(admin, arquivo(codigo=9)).code == "PUBLICACAO_DO_APLICATIVO_DESLIGADA"
    assert versoes.atual() == antes


@pytest.mark.parametrize("codigo", [2, 3])
def test_o_codigo_tem_de_ser_maior_que_o_de_toda_versao(
    admin: apoio.Usuario, pasta: Path, codigo: int
) -> None:
    publicada = publicar(admin.id, codigo=3)

    erro = _recusa(admin, arquivo(codigo=codigo, versao="9.9.9"))

    assert (erro.code, erro.status) == ("VERSAO_DO_APLICATIVO_ANTIGA", 409)
    assert "1.2.0, código 3" in erro.message
    assert no_disco(pasta) == [f"{publicada.id}.apk"]


def test_a_versao_retirada_tambem_conta(admin: apoio.Usuario) -> None:
    publicar(admin.id, codigo=3)
    retirada = publicar(admin.id, codigo=4, versao="1.3.0")
    versoes.retirar(ator_id=admin.id, versao_id=retirada.id, motivo="Fecha sozinho.")

    assert _recusa(admin, arquivo(codigo=4, versao="1.3.0")).code == "VERSAO_DO_APLICATIVO_ANTIGA"
    assert publicar(admin.id, codigo=5, versao="1.3.1") == versoes.atual()


def test_sem_o_arquivo_no_servidor_a_versao_nao_e_oferecida(admin: apoio.Usuario, pasta: Path) -> None:
    publicar(admin.id, codigo=2, versao="1.1.0")
    perdida = publicar(admin.id, codigo=3)

    (pasta / f"{perdida.id}.apk").unlink()

    # Nem a anterior: quem já instalou a 3 veria o convite para uma que o Android recusa.
    assert versoes.atual() is None


def test_o_mesmo_arquivo_volta_ao_lugar_sem_outro_registro(admin: apoio.Usuario, pasta: Path) -> None:
    dados = arquivo()
    original = versoes.publicar(ator_id=admin.id, arquivo=envio(dados), novidades="Melhorias.")
    (pasta / f"{original.id}.apk").unlink()

    de_novo = versoes.publicar(ator_id=admin.id, arquivo=envio(dados), novidades="Outro texto.")

    assert de_novo == original == versoes.atual()
    assert VersaoDoAplicativo.objects.get().novidades == "Melhorias."
    assert (pasta / f"{original.id}.apk").read_bytes() == dados
    acoes = [r.dados.get("reenvio") for r in auditoria.historico_do_item("aplicativo.versao", original.id)]
    assert acoes == [None, True]


def test_outro_arquivo_com_o_mesmo_codigo_nao_ocupa_o_lugar_do_perdido(
    admin: apoio.Usuario, pasta: Path
) -> None:
    original = publicar(admin.id)
    (pasta / f"{original.id}.apk").unlink()

    assert _recusa(admin, arquivo(versao="1.2.1")).code == "VERSAO_DO_APLICATIVO_ANTIGA"
    assert no_disco(pasta) == []


def test_o_arquivo_sai_se_o_registro_nao_puder_ser_gravado(
    admin: apoio.Usuario, pasta: Path, monkeypatch: Any
) -> None:
    def falhar(**_: Any) -> None:
        raise RuntimeError("banco fora do ar")

    monkeypatch.setattr(auditoria, "registrar", falhar)

    with pytest.raises(RuntimeError):
        publicar(admin.id)

    assert no_disco(pasta) == []
    assert not VersaoDoAplicativo.objects.exists()


def test_o_diretor_nao_publica_nem_chamando_o_servico(diretor: apoio.Usuario, pasta: Path) -> None:
    with pytest.raises(BusinessError) as erro:
        publicar(diretor.id)

    assert erro.value.code == "PERMISSION_DENIED"
    assert no_disco(pasta) == []


@pytest.mark.parametrize("novidades", ["", "   ", "a" * 1001])
def test_as_novidades_sao_obrigatorias_e_curtas(admin: apoio.Usuario, novidades: str) -> None:
    erro = _recusa(admin, arquivo(), novidades=novidades)

    assert erro.code == "VALIDATION_ERROR"
    assert list(erro.details) == ["novidades"]


def test_o_registro_nao_e_editado_nem_apagado(admin: apoio.Usuario) -> None:
    publicada = publicar(admin.id)

    publicada.versao = "9.9.9"
    with pytest.raises(ValidationError):
        publicada.save()
    with pytest.raises(ValidationError):
        publicada.delete()
    assert VersaoDoAplicativo.objects.get().versao == "1.2.0"


def test_o_banco_recusa_uma_retirada_pela_metade(admin: apoio.Usuario) -> None:
    publicar(admin.id)

    with pytest.raises(IntegrityError), transaction.atomic():
        VersaoDoAplicativo.objects.update(retirada_por_id=admin.id)


def test_nenhum_temporario_fica_para_tras(admin: apoio.Usuario, monkeypatch: Any, tmp_path: Path) -> None:
    pasta_temporaria = tmp_path / "tmp"
    pasta_temporaria.mkdir()
    monkeypatch.setattr(tempfile, "tempdir", str(pasta_temporaria))

    publicar(admin.id)

    assert list(pasta_temporaria.iterdir()) == []
