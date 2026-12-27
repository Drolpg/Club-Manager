"""Estilos do clube: o que o banco garante sozinho, a migração de ida e volta e os serviços."""

import uuid
from collections.abc import Callable
from typing import Any

import pytest
from django.core.exceptions import ValidationError
from django.db import IntegrityError, connection, transaction
from django.db.migrations.executor import MigrationExecutor
from django.db.utils import DatabaseError

from auditoria import public as auditoria
from kernel.errors import BusinessError
from marca import public as marca_public
from marca.models import EstiloDoClube
from marca.services import configuracao, estilos
from tests import apoio

_GATILHO = "estilo_do_clube_sem_exclusao"


def _gravar(**campos: Any) -> EstiloDoClube:
    autor = uuid.uuid7()
    padrao = {"nome": "Centenário", "base": "escuro", "cor": "#6D28D9", "vaga": 1}
    return EstiloDoClube.objects.create(
        **{**padrao, "criado_por_id": autor, "atualizado_por_id": autor, **campos}
    )


def _existe(consulta: str, nome: str) -> bool:
    with connection.cursor() as cursor:
        cursor.execute(consulta, [nome])
        return cursor.fetchone() is not None


def _tabela_e_gatilho() -> tuple[bool, bool, bool]:
    return (
        "marca_estilodoclube" in connection.introspection.table_names(),
        _existe("SELECT 1 FROM pg_trigger WHERE tgname = %s", _GATILHO),
        _existe("SELECT 1 FROM pg_proc WHERE proname = %s", _GATILHO),
    )


@pytest.mark.django_db
class TestBanco:
    def test_guarda_dois_ativos_e_varios_desativados(self) -> None:
        _gravar(nome="Um", vaga=1)
        _gravar(nome="Dois", vaga=2)
        for _ in range(3):
            _gravar(nome="Guardado", vaga=None)

        assert EstiloDoClube.objects.filter(vaga__isnull=False).count() == 2
        assert EstiloDoClube.objects.count() == 5

    @pytest.mark.parametrize(
        ("campos", "restricao"),
        [
            ({"nome": "Outro", "vaga": 1}, "marca_estilo_vaga_unica"),
            ({"nome": "Outro", "vaga": 0}, "marca_estilo_vaga_valida"),
            ({"nome": "Outro", "vaga": 3}, "marca_estilo_vaga_valida"),
            ({"nome": "CENTENÁRIO", "vaga": 2}, "marca_estilo_nome_ativo_unico"),
            ({"base": "neutro", "vaga": None}, "marca_estilo_base_valida"),
            ({"cor": "#6d28d9", "vaga": None}, "marca_estilo_cor_valida"),
            ({"cor": "red", "vaga": None}, "marca_estilo_cor_valida"),
            ({"cor": "#12345", "vaga": None}, "marca_estilo_cor_valida"),
        ],
    )
    def test_recusa_o_que_o_servico_nao_deixaria_passar(self, campos: dict[str, Any], restricao: str) -> None:
        _gravar()

        with pytest.raises(IntegrityError, match=restricao), transaction.atomic():
            _gravar(**campos)

        assert EstiloDoClube.objects.count() == 1

    def test_o_nome_de_um_desativado_pode_ser_usado_por_um_ativo(self) -> None:
        _gravar(vaga=None)
        _gravar(vaga=1)

        assert EstiloDoClube.objects.count() == 2

    def test_nao_se_apaga_pelo_modelo_pela_consulta_nem_pelo_banco(self) -> None:
        estilo = _gravar()

        with pytest.raises(ValidationError):
            estilo.delete()
        with pytest.raises(DatabaseError, match="nao pode ser apagado"), transaction.atomic():
            EstiloDoClube.objects.filter(id=estilo.id).delete()
        with (
            connection.cursor() as cursor,
            pytest.raises(DatabaseError, match="nao pode ser apagado"),
            transaction.atomic(),
        ):
            cursor.execute("DELETE FROM marca_estilodoclube WHERE id = %s", [str(estilo.id)])

        assert EstiloDoClube.objects.filter(id=estilo.id).exists()


@pytest.mark.django_db(transaction=True)
def test_a_migracao_vai_e_volta_com_estilos_gravados() -> None:
    _gravar()
    assert _tabela_e_gatilho() == (True, True, True)

    try:
        MigrationExecutor(connection).migrate([("marca", "0001_configuracao_e_ativos_de_marca")])
        assert _tabela_e_gatilho() == (False, False, False)
        assert "marca_configuracaodemarca" in connection.introspection.table_names()
    finally:
        executor = MigrationExecutor(connection)
        executor.migrate(executor.loader.graph.leaf_nodes())

    assert _tabela_e_gatilho() == (True, True, True)
    assert EstiloDoClube.objects.count() == 0
    _gravar()


def _fotografia() -> tuple[list[dict[str, Any]], int]:
    linhas: list[dict[str, Any]] = [dict(linha) for linha in EstiloDoClube.objects.order_by("id").values()]
    return linhas, sum(len(auditoria.historico_do_item("marca.estilo", linha["id"])) for linha in linhas)


def _criar(
    ator: apoio.Usuario, nome: str = "Centenário", *, base: str = "escuro", cor: str = "#6D28D9"
) -> EstiloDoClube:
    return estilos.criar_estilo(ator_id=ator.id, nome=nome, base=base, cor=cor)


def _recusa(acao: Callable[[], object], codigo: str, status: int) -> BusinessError:
    """Confere a recusa e que ela não gravou nem auditou nada."""
    antes = _fotografia()
    with pytest.raises(BusinessError) as recusa:
        acao()
    assert (recusa.value.code, recusa.value.status) == (codigo, status)
    assert _fotografia() == antes
    return recusa.value


@pytest.mark.django_db
class TestCriar:
    def test_guarda_normalizado_ocupa_a_primeira_vaga_e_audita(self, admin: apoio.Usuario) -> None:
        estilo = _criar(admin, "  Outubro   Rosa ", base="claro", cor=" #db2777 ")

        estilo.refresh_from_db()
        assert (estilo.nome, estilo.base, estilo.cor) == ("Outubro Rosa", "claro", "#DB2777")
        assert (estilo.vaga, estilo.ativo) == (1, True)
        assert estilo.criado_por_id == estilo.atualizado_por_id == admin.id
        [registro] = auditoria.historico_do_item("marca.estilo", estilo.id)
        assert (registro.acao, registro.ator_id) == ("ESTILO_CRIADO", admin.id)
        assert registro.dados == {"nome": "Outubro Rosa", "base": "claro", "cor": "#DB2777"}

    def test_o_terceiro_e_recusado(self, admin: apoio.Usuario) -> None:
        assert [_criar(admin, nome).vaga for nome in ("Um", "Dois")] == [1, 2]

        recusa = _recusa(lambda: _criar(admin, "Três"), "LIMITE_DE_ESTILOS_ATIVOS", 409)

        assert recusa.message == "Já há dois estilos em uso. Desative um para criar ou reativar outro."

    def test_o_nome_de_outro_ativo_e_recusado_sem_diferenciar_maiusculas(self, admin: apoio.Usuario) -> None:
        _criar(admin)

        recusa = _recusa(lambda: _criar(admin, " CENTENÁRIO "), "NOME_DE_ESTILO_EM_USO", 409)

        assert recusa.message == "Já existe um estilo em uso com este nome. Escolha outro."

    def test_o_nome_de_um_desativado_fica_livre(self, admin: apoio.Usuario) -> None:
        estilos.desativar_estilo(ator_id=admin.id, estilo_id=_criar(admin).id)

        assert _criar(admin).ativo

    def test_diz_todos_os_campos_invalidos_de_uma_vez(self, admin: apoio.Usuario) -> None:
        recusa = _recusa(lambda: _criar(admin, "Claro", base="neutro", cor="red"), "VALIDATION_ERROR", 400)

        assert recusa.details["nome"] == ["Este é o nome de um tema do sistema. Escolha outro."]
        assert set(recusa.details) == {"nome", "base", "cor"}

    @pytest.mark.parametrize("cor", ["#C8102E", "#FFFFFF"])
    def test_cor_parecida_com_situacao_nao_impede_criar(self, admin: apoio.Usuario, cor: str) -> None:
        assert _criar(admin, cor=cor).cor == cor


def _editar(ator: apoio.Usuario, estilo: EstiloDoClube, nome: str, **campos: str) -> EstiloDoClube:
    dados = {"base": "escuro", "cor": "#6D28D9", **campos}
    return estilos.editar_estilo(
        ator_id=ator.id, estilo_id=estilo.id, nome=nome, base=dados["base"], cor=dados["cor"]
    )


@pytest.mark.django_db
class TestEditar:
    def test_muda_os_tres_campos_e_audita_o_antes_e_o_depois(self, admin: apoio.Usuario) -> None:
        estilo = _criar(admin)
        editor = apoio.criar_diretor("edita.marca")
        apoio.dar_cargo(editor)
        apoio.conceder(editor, "marca.gerenciar")

        _editar(editor, estilo, "Copa", base="claro", cor="#0369a1")

        estilo.refresh_from_db()
        assert (estilo.nome, estilo.base, estilo.cor, estilo.vaga) == ("Copa", "claro", "#0369A1", 1)
        assert (estilo.criado_por_id, estilo.atualizado_por_id) == (admin.id, editor.id)
        registro = auditoria.historico_do_item("marca.estilo", estilo.id)[-1]
        assert (registro.acao, registro.ator_id) == ("ESTILO_ALTERADO", editor.id)
        assert registro.dados == {
            "nome": "Copa",
            "base": "claro",
            "cor": "#0369A1",
            "nome_anterior": "Centenário",
            "base_anterior": "escuro",
            "cor_anterior": "#6D28D9",
        }

    def test_salvar_sem_mudar_nada_nao_grava_nem_audita(self, admin: apoio.Usuario) -> None:
        estilo = _criar(admin)
        antes = _fotografia()

        _editar(admin, estilo, " Centenário ", cor="#6d28d9")

        assert _fotografia() == antes

    def test_pode_mudar_so_as_maiusculas_do_proprio_nome(self, admin: apoio.Usuario) -> None:
        assert _editar(admin, _criar(admin), "CENTENÁRIO").nome == "CENTENÁRIO"

    def test_o_nome_de_outro_ativo_so_e_recusado_para_quem_esta_ativo(self, admin: apoio.Usuario) -> None:
        _criar(admin, "Copa")
        estilo = _criar(admin)

        _recusa(lambda: _editar(admin, estilo, "copa"), "NOME_DE_ESTILO_EM_USO", 409)

        estilos.desativar_estilo(ator_id=admin.id, estilo_id=estilo.id)
        editado = _editar(admin, estilo, "copa")
        assert (editado.nome, editado.ativo) == ("copa", False)

    def test_campo_invalido_e_recusado(self, admin: apoio.Usuario) -> None:
        estilo = _criar(admin)

        recusa = _recusa(lambda: _editar(admin, estilo, ""), "VALIDATION_ERROR", 400)

        assert set(recusa.details) == {"nome"}


@pytest.mark.django_db
class TestDesativarEReativar:
    def test_volta_com_os_mesmos_dados_e_audita_so_o_nome(self, admin: apoio.Usuario) -> None:
        estilo = _criar(admin)

        assert not estilos.desativar_estilo(ator_id=admin.id, estilo_id=estilo.id).ativo
        reativado = estilos.reativar_estilo(ator_id=admin.id, estilo_id=estilo.id)

        assert (reativado.nome, reativado.base, reativado.cor) == ("Centenário", "escuro", "#6D28D9")
        assert reativado.vaga == 1
        registros = auditoria.historico_do_item("marca.estilo", estilo.id)[1:]
        assert [(r.acao, r.dados) for r in registros] == [
            ("ESTILO_DESATIVADO", {"nome": "Centenário"}),
            ("ESTILO_REATIVADO", {"nome": "Centenário"}),
        ]

    def test_repetir_deixa_igual_sem_auditar(self, admin: apoio.Usuario) -> None:
        estilo = _criar(admin)
        ativo = _fotografia()
        estilos.reativar_estilo(ator_id=admin.id, estilo_id=estilo.id)
        assert _fotografia() == ativo

        estilos.desativar_estilo(ator_id=admin.id, estilo_id=estilo.id)
        desativado = _fotografia()
        estilos.desativar_estilo(ator_id=admin.id, estilo_id=estilo.id)
        assert _fotografia() == desativado

    def test_a_vaga_liberada_e_ocupada_e_a_do_outro_nao_muda(self, admin: apoio.Usuario) -> None:
        primeiro, segundo = _criar(admin, "Um"), _criar(admin, "Dois")
        estilos.desativar_estilo(ator_id=admin.id, estilo_id=primeiro.id)

        assert _criar(admin, "Três").vaga == 1
        segundo.refresh_from_db()
        assert segundo.vaga == 2

    def test_reativar_sem_vaga_e_recusado(self, admin: apoio.Usuario) -> None:
        guardado = _criar(admin, "Um")
        estilos.desativar_estilo(ator_id=admin.id, estilo_id=guardado.id)
        _criar(admin, "Dois")
        _criar(admin, "Três")

        _recusa(
            lambda: estilos.reativar_estilo(ator_id=admin.id, estilo_id=guardado.id),
            "LIMITE_DE_ESTILOS_ATIVOS",
            409,
        )

    def test_reativar_com_o_nome_em_uso_so_passa_depois_de_trocar_o_nome(self, admin: apoio.Usuario) -> None:
        guardado = _criar(admin)
        estilos.desativar_estilo(ator_id=admin.id, estilo_id=guardado.id)
        _criar(admin, "centenário")

        _recusa(
            lambda: estilos.reativar_estilo(ator_id=admin.id, estilo_id=guardado.id),
            "NOME_DE_ESTILO_EM_USO",
            409,
        )
        _editar(admin, guardado, "Antigo")
        assert estilos.reativar_estilo(ator_id=admin.id, estilo_id=guardado.id).ativo


def _comandos(estilo_id: uuid.UUID, ator_id: uuid.UUID) -> list[Callable[[], object]]:
    """Criar, editar, desativar e reativar, nesta ordem."""
    nome, base, cor = "Outro", "claro", "#0369A1"
    return [
        lambda: estilos.criar_estilo(ator_id=ator_id, nome=nome, base=base, cor=cor),
        lambda: estilos.editar_estilo(ator_id=ator_id, estilo_id=estilo_id, nome=nome, base=base, cor=cor),
        lambda: estilos.desativar_estilo(ator_id=ator_id, estilo_id=estilo_id),
        lambda: estilos.reativar_estilo(ator_id=ator_id, estilo_id=estilo_id),
    ]


@pytest.mark.django_db
class TestPermissaoEAlvo:
    def test_sem_a_permissao_nada_e_gravado_nem_auditado(self, admin: apoio.Usuario) -> None:
        estilo = _criar(admin)
        diretor = apoio.criar_diretor("sem.marca")
        apoio.dar_cargo(diretor)

        for comando in _comandos(estilo.id, diretor.id):
            _recusa(comando, "PERMISSION_DENIED", 403)

    def test_quem_recebeu_a_permissao_faz_tudo(self) -> None:
        diretor = apoio.criar_diretor("com.marca")
        apoio.dar_cargo(diretor)
        apoio.conceder(diretor, "marca.gerenciar")
        estilo = _criar(diretor)

        for comando in _comandos(estilo.id, diretor.id)[1:]:
            comando()

        estilo.refresh_from_db()
        assert (estilo.nome, estilo.ativo) == ("Outro", True)

    def test_estilo_que_nao_existe_e_404(self, admin: apoio.Usuario) -> None:
        for comando in _comandos(uuid.uuid7(), admin.id)[1:]:
            _recusa(comando, "NOT_FOUND", 404)


@pytest.mark.django_db
class TestRestoDaMarca:
    def test_o_historico_da_marca_mostra_o_estilo(self, admin: apoio.Usuario) -> None:
        estilo = _criar(admin)

        [registro] = configuracao.historico_da_marca(ator_id=admin.id)

        assert (registro.item_tipo, registro.item_id) == ("marca.estilo", estilo.id)

    def test_criar_estilo_nao_muda_a_marca_nem_o_pdf(self, admin: apoio.Usuario) -> None:
        """Sem marca configurada, a trava cria a linha neutra, que se lê igual a não ter linha."""
        antes = marca_public.configuracao_vigente(), marca_public.marca_para_pdf()

        _criar(admin)

        assert (marca_public.configuracao_vigente(), marca_public.marca_para_pdf()) == antes
        assert set(antes[0].temas) == {"claro", "escuro", "neutro"}

    def test_restaurar_o_padrao_nao_mexe_nos_estilos(self, admin: apoio.Usuario) -> None:
        estilos.desativar_estilo(ator_id=admin.id, estilo_id=_criar(admin, "Um").id)
        _criar(admin, "Dois")
        antes = _fotografia()

        configuracao.restaurar_padrao(ator_id=admin.id)

        assert _fotografia() == antes


@pytest.mark.django_db
class TestSegundaBarreira:
    """Uma escrita que escape da trava bate nas restrições do banco, e a recusa é a mesma, não um erro 500."""

    @pytest.mark.parametrize(
        ("vaga", "nome", "codigo"),
        [(1, "Outro", "LIMITE_DE_ESTILOS_ATIVOS"), (2, "Centenário", "NOME_DE_ESTILO_EM_USO")],
    )
    def test_a_violacao_vira_erro_de_negocio(
        self, admin: apoio.Usuario, monkeypatch: pytest.MonkeyPatch, vaga: int, nome: str, codigo: str
    ) -> None:
        _criar(admin)
        monkeypatch.setattr(estilos, "_vaga_livre", lambda: vaga)
        monkeypatch.setattr(estilos, "_exigir_nome_livre", lambda *args: None)

        _recusa(lambda: _criar(admin, nome), codigo, 409)

    def test_outra_violacao_nao_e_escondida(
        self, admin: apoio.Usuario, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(estilos, "_vaga_livre", lambda: 3)

        with pytest.raises(IntegrityError, match="marca_estilo_vaga_valida"):
            _criar(admin)
