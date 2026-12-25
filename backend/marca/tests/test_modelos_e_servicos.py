"""Testes de integração de modelos, migração, serviços e `marca.public` (CP2)."""

import uuid
from io import BytesIO
from unittest import mock

import pytest
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.db import IntegrityError, connection, transaction
from django.db.migrations.executor import MigrationExecutor
from django.db.utils import DatabaseError
from PIL import Image

from auditoria import public as auditoria
from kernel.errors import BusinessError
from marca import public as marca_public
from marca.domain.ativos import TipoDeAtivo
from marca.domain.cores import (
    COR_ACENTO_PADRAO,
    COR_PRIMARIA_PADRAO,
    COR_SECUNDARIA_PADRAO,
    NOME_PADRAO,
    TEMA_PADRAO,
)
from marca.models import AtivoDeMarca, ConfiguracaoDeMarca
from marca.services import ativos as servico_ativos
from marca.services import configuracao as servico_configuracao
from permissoes import public as permissoes
from tests import apoio


def _gerar_imagem_bytes(formato: str, largura: int = 32, altura: int = 32) -> bytes:
    buf = BytesIO()
    img = Image.new("RGBA", (largura, altura), (29, 78, 216, 255))
    img.save(buf, format=formato)
    return buf.getvalue()


def _arquivo_upload(
    conteudo: bytes, nome: str = "escudo.png", content_type: str = "image/png"
) -> SimpleUploadedFile:
    return SimpleUploadedFile(nome, conteudo, content_type=content_type)


@pytest.mark.django_db
def test_ca02_permissao_marca_gerenciar_registrada_sem_concessao_a_setores(
    admin: apoio.Usuario,
) -> None:
    assert permissoes.nome_da_permissao("marca.gerenciar") == "Gerenciar marca"
    diretor = apoio.criar_diretor("dir.sem.marca")
    apoio.dar_cargo(diretor)
    assert "marca.gerenciar" not in permissoes.permissoes_de(diretor.id)
    assert permissoes.pode(admin.id, "marca.gerenciar")


@pytest.mark.django_db
def test_ca01_configuracao_vigente_retorna_padrao_neutro_sem_gravar_no_banco() -> None:
    assert ConfiguracaoDeMarca.objects.count() == 0

    vigente = marca_public.configuracao_vigente()

    assert ConfiguracaoDeMarca.objects.count() == 0
    assert vigente.nome_do_clube == NOME_PADRAO
    assert vigente.cor_primaria == COR_PRIMARIA_PADRAO
    assert vigente.cor_secundaria == COR_SECUNDARIA_PADRAO
    assert vigente.cor_acento == COR_ACENTO_PADRAO
    assert vigente.tema_padrao == TEMA_PADRAO
    assert vigente.escudo_ativo_id is None
    assert vigente.simbolo_secundario_ativo_id is None
    assert all(v is None for v in vigente.icones_ativos_ids.values())
    assert set(vigente.temas.keys()) == {"claro", "escuro", "neutro"}


@pytest.mark.django_db
def test_ca05_ca06_upload_valida_pillow_dimensoes_extensao_e_bloqueia_svg(
    admin: apoio.Usuario,
) -> None:
    png = _gerar_imagem_bytes("PNG", 64, 64)
    ativo = servico_ativos.validar_e_salvar_ativo(
        _arquivo_upload(png, "escudo.png", "image/png"),
        tipo=TipoDeAtivo.ESCUDO,
        ator_id=admin.id,
    )
    assert ativo.chave.startswith("marca/")
    assert ativo.chave.endswith(".png")
    assert ativo.mime == "image/png"
    assert ativo.largura == 64
    assert ativo.altura == 64

    webp = _gerar_imagem_bytes("WEBP", 48, 48)
    ativo_webp = servico_ativos.validar_e_salvar_ativo(
        _arquivo_upload(webp, "icone.webp", "image/webp"),
        tipo=TipoDeAtivo.ICONE_INICIO,
        ator_id=admin.id,
    )
    assert ativo_webp.mime == "image/webp"
    assert ativo_webp.chave.endswith(".webp")

    svg = b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"
    with pytest.raises(BusinessError) as erro_svg:
        servico_ativos.validar_e_salvar_ativo(
            _arquivo_upload(svg, "escudo.svg", "image/svg+xml"),
            tipo=TipoDeAtivo.ESCUDO,
            ator_id=admin.id,
        )
    assert erro_svg.value.code == "VALIDATION_ERROR"
    assert erro_svg.value.status == 400

    png_grande = _gerar_imagem_bytes("PNG", 513, 100)
    with pytest.raises(BusinessError) as erro_dim:
        servico_ativos.validar_e_salvar_ativo(
            _arquivo_upload(png_grande, "icone.png", "image/png"),
            tipo=TipoDeAtivo.ICONE_EVENTOS,
            ator_id=admin.id,
        )
    assert erro_dim.value.code == "VALIDATION_ERROR"

    corrompido = b"\x89PNG\r\n\x1a\n" + b"\x00" * 30
    with pytest.raises(BusinessError) as erro_corrompido:
        servico_ativos.validar_e_salvar_ativo(
            _arquivo_upload(corrompido, "quebrado.png", "image/png"),
            tipo=TipoDeAtivo.ESCUDO,
            ator_id=admin.id,
        )
    assert erro_corrompido.value.code == "VALIDATION_ERROR"


@pytest.mark.django_db
def test_ca07_ca08_imutabilidade_de_ativo_e_singleton_de_configuracao(admin: apoio.Usuario) -> None:
    ativo = servico_ativos.validar_e_salvar_ativo(
        _arquivo_upload(_gerar_imagem_bytes("PNG")),
        tipo=TipoDeAtivo.ESCUDO,
        ator_id=admin.id,
    )

    ativo.nome_original = "alterado.png"
    with pytest.raises(ValidationError):
        ativo.save()
    with pytest.raises(ValidationError):
        ativo.delete()

    with connection.cursor() as cursor:
        with pytest.raises(DatabaseError), transaction.atomic():
            cursor.execute(
                "UPDATE marca_ativodemarca SET nome_original = 'x' WHERE id = %s",
                [str(ativo.id)],
            )
        with pytest.raises(DatabaseError), transaction.atomic():
            cursor.execute("DELETE FROM marca_ativodemarca WHERE id = %s", [str(ativo.id)])

    servico_configuracao.atualizar_configuracao(
        ator_id=admin.id,
        nome_do_clube="Clube A",
        cor_primaria="#1D4ED8",
        cor_secundaria="#334155",
        cor_acento="#0369A1",
        tema_padrao="claro",
    )
    config = ConfiguracaoDeMarca.objects.get()
    with pytest.raises(ValidationError):
        config.delete()

    with pytest.raises(IntegrityError), transaction.atomic():
        ConfiguracaoDeMarca.objects.create(singleton=False, nome_do_clube="Outro")

    with connection.cursor() as cursor, pytest.raises(DatabaseError), transaction.atomic():
        cursor.execute("DELETE FROM marca_configuracaodemarca WHERE id = %s", [str(config.id)])


@pytest.mark.django_db(transaction=True)
def test_ca08_migracao_de_marca_eh_reversivel() -> None:
    executor = MigrationExecutor(connection)
    executor.migrate([("marca", None)])
    with connection.cursor() as cursor:
        cursor.execute("SELECT count(*) FROM pg_trigger WHERE tgname LIKE 'marca_%%'")
        assert cursor.fetchone() == (0,)

    try:
        call_command("migrate", "marca", verbosity=0)
    finally:
        call_command("migrate", verbosity=0)

    with connection.cursor() as cursor:
        cursor.execute("SELECT count(*) FROM pg_trigger WHERE tgname LIKE 'marca_%%'")
        row = cursor.fetchone()
        assert row is not None
        assert row[0] == 2


@pytest.mark.django_db
def test_ca09_ca10_ca15_atualizar_substituir_restaurar_e_auditar(admin: apoio.Usuario) -> None:
    escudo1 = servico_ativos.validar_e_salvar_ativo(
        _arquivo_upload(_gerar_imagem_bytes("PNG", 40, 40), "e1.png"),
        tipo=TipoDeAtivo.ESCUDO,
        ator_id=admin.id,
    )
    escudo2 = servico_ativos.validar_e_salvar_ativo(
        _arquivo_upload(_gerar_imagem_bytes("WEBP", 40, 40), "e2.webp", "image/webp"),
        tipo=TipoDeAtivo.ESCUDO,
        ator_id=admin.id,
    )

    atualizada = servico_configuracao.atualizar_configuracao(
        ator_id=admin.id,
        nome_do_clube="Atlético Teste",
        cor_primaria="#C8102E",
        cor_secundaria="#111827",
        cor_acento="#15803D",
        tema_padrao="escuro",
        escudo_id=escudo1.id,
    )
    assert atualizada.nome_do_clube == "Atlético Teste"
    assert atualizada.escudo_ativo_id == escudo1.id

    servico_configuracao.atualizar_configuracao(
        ator_id=admin.id,
        nome_do_clube="Atlético Teste",
        cor_primaria="#C8102E",
        cor_secundaria="#111827",
        cor_acento="#15803D",
        tema_padrao="escuro",
        escudo_id=escudo2.id,
    )
    assert AtivoDeMarca.objects.filter(id=escudo1.id).exists()
    with pytest.raises(BusinessError) as erro_desvinculado:
        servico_ativos.carregar_ativo_para_entrega(escudo1.id)
    assert erro_desvinculado.value.status == 404

    _, bytes_escudo2 = servico_ativos.carregar_ativo_para_entrega(escudo2.id)
    assert len(bytes_escudo2) > 0

    restaurada = servico_configuracao.restaurar_padrao(ator_id=admin.id, justificativa="Voltar ao neutro")
    assert restaurada.nome_do_clube == NOME_PADRAO
    assert restaurada.escudo_ativo_id is None
    assert AtivoDeMarca.objects.filter(id=escudo2.id).exists()

    config = ConfiguracaoDeMarca.objects.get()
    acoes = [r.acao for r in auditoria.historico_do_item("marca.configuracao", config.id)]
    assert acoes == ["MARCA_ATUALIZADA", "MARCA_ATUALIZADA", "MARCA_RESTAURADA"]

    historico = servico_configuracao.historico_da_marca(ator_id=admin.id)
    assert len(historico) == 5
    assert historico[0].acao == "MARCA_RESTAURADA"


@pytest.mark.django_db
def test_ca14_servico_bloqueia_usuario_sem_permissao_e_permite_com_marca_gerenciar() -> None:
    diretor = apoio.criar_diretor("dir.sem.permissao")
    apoio.dar_cargo(diretor)

    with pytest.raises(BusinessError) as erro_upload:
        servico_ativos.validar_e_salvar_ativo(
            _arquivo_upload(_gerar_imagem_bytes("PNG")),
            tipo=TipoDeAtivo.ESCUDO,
            ator_id=diretor.id,
        )
    assert erro_upload.value.status == 403
    assert erro_upload.value.code == "PERMISSION_DENIED"

    with pytest.raises(BusinessError) as erro_atualizar:
        servico_configuracao.atualizar_configuracao(
            ator_id=diretor.id,
            nome_do_clube="Sem Permissão",
            cor_primaria="#1D4ED8",
            cor_secundaria="#334155",
            cor_acento="#0369A1",
            tema_padrao="claro",
        )
    assert erro_atualizar.value.status == 403

    apoio.conceder(diretor, "marca.gerenciar")
    atualizada = servico_configuracao.atualizar_configuracao(
        ator_id=diretor.id,
        nome_do_clube="Com Permissão",
        cor_primaria="#1D4ED8",
        cor_secundaria="#334155",
        cor_acento="#0369A1",
        tema_padrao="claro",
    )
    assert atualizada.nome_do_clube == "Com Permissão"


@pytest.mark.django_db
def test_ca18_marca_para_pdf_e_fallback_quando_arquivo_ausente(admin: apoio.Usuario) -> None:
    padrao = marca_public.marca_para_pdf()
    assert padrao.nome_do_clube == NOME_PADRAO
    assert padrao.cor_primaria == COR_PRIMARIA_PADRAO
    assert padrao.escudo_bytes is None

    escudo = servico_ativos.validar_e_salvar_ativo(
        _arquivo_upload(_gerar_imagem_bytes("PNG", 24, 24)),
        tipo=TipoDeAtivo.ESCUDO,
        ator_id=admin.id,
    )
    servico_configuracao.atualizar_configuracao(
        ator_id=admin.id,
        nome_do_clube="Clube PDF",
        cor_primaria="#B91C1C",
        cor_secundaria="#334155",
        cor_acento="#0369A1",
        tema_padrao="claro",
        escudo_id=escudo.id,
    )
    com_escudo = marca_public.marca_para_pdf()
    assert com_escudo.nome_do_clube == "Clube PDF"
    assert com_escudo.cor_primaria == "#B91C1C"
    assert com_escudo.escudo_bytes is not None
    assert com_escudo.escudo_mime == "image/png"

    # Se o arquivo desaparecer do storage, marca_para_pdf devolve escudo_bytes=None sem quebrar.
    from django.core.files.storage import default_storage

    default_storage.delete(escudo.chave)
    sem_arquivo = marca_public.marca_para_pdf()
    assert sem_arquivo.nome_do_clube == "Clube PDF"
    assert sem_arquivo.escudo_bytes is None
    assert sem_arquivo.escudo_mime is None

    # Slot de tipo errado é recusado com VALIDATION_ERROR.
    icone = servico_ativos.validar_e_salvar_ativo(
        _arquivo_upload(_gerar_imagem_bytes("PNG", 24, 24), "i.png"),
        tipo=TipoDeAtivo.ICONE_INICIO,
        ator_id=admin.id,
    )
    with pytest.raises(BusinessError) as erro_slot:
        servico_configuracao.atualizar_configuracao(
            ator_id=admin.id,
            nome_do_clube="Clube PDF",
            cor_primaria="#B91C1C",
            cor_secundaria="#334155",
            cor_acento="#0369A1",
            tema_padrao="claro",
            escudo_id=icone.id,
        )
    assert erro_slot.value.status == 400
    assert "escudo_id" in (erro_slot.value.details or {})

    with pytest.raises(BusinessError) as erro_inexistente:
        servico_configuracao.atualizar_configuracao(
            ator_id=admin.id,
            nome_do_clube="Clube PDF",
            cor_primaria="#B91C1C",
            cor_secundaria="#334155",
            cor_acento="#0369A1",
            tema_padrao="claro",
            escudo_id=uuid.uuid7(),
        )
    assert erro_inexistente.value.status == 400


def test_imagem_grande_demais_e_recusada_sem_mudar_os_avisos_do_processo(
    recwarn: pytest.WarningsRecorder,
) -> None:
    """A API atende vários pedidos ao mesmo tempo no mesmo processo, e o filtro de avisos é um só."""
    buffer = BytesIO()
    Image.new("1", (4200, 4000)).save(buffer, "PNG")

    with mock.patch("warnings.catch_warnings") as filtro, pytest.raises(BusinessError) as recusa:
        servico_ativos.validar_imagem_em_memoria(buffer.getvalue(), tipo=TipoDeAtivo.ESCUDO)

    assert "limites seguros" in str(recusa.value.details)
    filtro.assert_not_called()
    assert len(recwarn) == 1
