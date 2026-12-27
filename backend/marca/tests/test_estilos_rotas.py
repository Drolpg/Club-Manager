"""Rotas dos estilos do clube: quem pode, o que cada uma devolve e o que a leitura pública deixa sair."""

import uuid
from collections.abc import Callable, Iterator
from typing import Any

import pytest
from rest_framework.test import APIClient

from auditoria import public as auditoria
from kernel.errors import BusinessError
from marca.domain import estilos as dominio
from marca.domain.cores import derivar_temas
from marca.models import EstiloDoClube
from marca.services import estilos as servicos
from tests import apoio

pytestmark = pytest.mark.django_db

MARCA = "/api/v1/marca/"
ESTILOS = f"{MARCA}estilos/"
PREVIA = f"{ESTILOS}previa/"
CENTENARIO = {"nome": "Centenário", "base": "escuro", "cor": "#6D28D9"}
MARCA_DO_CLUBE = {
    "nome_do_clube": "Clube Exemplo",
    "cor_primaria": "#0A7D32",
    "cor_secundaria": "#7C2D12",
    "cor_acento": "#B45309",
    "tema_padrao": "claro",
}
CAMPOS_PUBLICOS = {"id", "nome", "base", "cor", "tokens", "marca_no_destaque"}
CAMPOS_DA_GESTAO = CAMPOS_PUBLICOS | {"ativo", "sinal_parecido"}


@pytest.fixture(autouse=True)
def _nada_memorizado() -> Iterator[None]:
    dominio.derivar_estilo.cache_clear()
    yield
    dominio.derivar_estilo.cache_clear()


def _criar(cliente: APIClient, **campos: str) -> dict[str, Any]:
    resposta = cliente.post(ESTILOS, {**CENTENARIO, **campos})
    assert resposta.status_code == 201, resposta.content
    criado: dict[str, Any] = resposta.json()
    return criado


def _comando(cliente: APIClient, estilo_id: str, comando: str, corpo: dict[str, str] | None = None) -> Any:
    return cliente.post(f"{ESTILOS}{estilo_id}/{comando}/", corpo or {})


def _chamadas(cliente: APIClient, estilo_id: str) -> list[Any]:
    """Todas as rotas de gestão, com entradas válidas."""
    return [
        cliente.get(ESTILOS),
        cliente.post(ESTILOS, {**CENTENARIO, "nome": "Outro"}),
        _comando(cliente, estilo_id, "editar", {**CENTENARIO, "nome": "Editado"}),
        _comando(cliente, estilo_id, "desativar"),
        _comando(cliente, estilo_id, "reativar"),
        cliente.get(PREVIA, {"base": "claro", "cor": "#0369A1"}),
    ]


def _recusada(resposta: Any, status: int, codigo: str) -> dict[str, Any]:
    assert resposta.status_code == status, resposta.content
    erro: dict[str, Any] = resposta.json()["error"]
    assert erro["code"] == codigo
    return erro


class TestQuemPode:
    @pytest.mark.parametrize(
        ("com_sessao", "status", "codigo"),
        [(False, 401, "NOT_AUTHENTICATED"), (True, 403, "PERMISSION_DENIED")],
    )
    def test_sem_a_permissao_nenhuma_rota_responde_e_nada_muda(
        self, client_admin: APIClient, com_sessao: bool, status: int, codigo: str
    ) -> None:
        estilo = _criar(client_admin)
        antes = list(EstiloDoClube.objects.values())
        diretor = apoio.criar_diretor("sem.marca")
        apoio.dar_cargo(diretor)
        cliente = apoio.cliente_de(diretor) if com_sessao else APIClient()

        for resposta in _chamadas(cliente, estilo["id"]):
            _recusada(resposta, status, codigo)

        assert list(EstiloDoClube.objects.values()) == antes
        assert len(auditoria.historico_do_item("marca.estilo", uuid.UUID(estilo["id"]))) == 1

    def test_quem_recebeu_a_permissao_usa_todas(self) -> None:
        diretor = apoio.criar_diretor("com.marca")
        apoio.dar_cargo(diretor)
        apoio.conceder(diretor, "marca.gerenciar")
        cliente = apoio.cliente_de(diretor)

        respostas = _chamadas(cliente, _criar(cliente)["id"])

        assert [resposta.status_code for resposta in respostas] == [200, 201, 200, 200, 200, 200]

    def test_o_servico_recusa_a_lista_e_a_previa_sem_passar_pela_rota(self, diretor: apoio.Usuario) -> None:
        consultas: list[Callable[[], object]] = [
            lambda: servicos.listar_estilos(ator_id=diretor.id),
            lambda: servicos.previa_do_estilo(ator_id=diretor.id, base="claro", cor="#0369A1"),
        ]
        for consulta in consultas:
            with pytest.raises(BusinessError) as recusa:
                consulta()
            assert recusa.value.code == "PERMISSION_DENIED"

    def test_a_escrita_pela_sessao_do_site_exige_o_csrf(self, admin: apoio.Usuario) -> None:
        cliente = APIClient(enforce_csrf_checks=True)
        cliente.force_login(admin)

        _recusada(cliente.post(ESTILOS, CENTENARIO), 403, "CSRF_FAILED")

        assert not EstiloDoClube.objects.exists()


class TestGestao:
    def test_criar_devolve_o_item_normalizado_com_os_tokens_da_base(self, client_admin: APIClient) -> None:
        assert client_admin.put(MARCA, MARCA_DO_CLUBE).status_code == 200

        criado = _criar(client_admin, nome="  Outubro   Rosa ", base="claro", cor=" #db2777 ")

        temas = derivar_temas("#DB2777", MARCA_DO_CLUBE["cor_secundaria"], "#DB2777").temas
        assert set(criado) == CAMPOS_DA_GESTAO
        assert (criado["nome"], criado["base"], criado["cor"]) == ("Outubro Rosa", "claro", "#DB2777")
        assert criado["tokens"] == temas["claro"]
        assert criado["marca_no_destaque"] == temas["escuro"]["--marca-texto-destaque"]
        assert (criado["ativo"], criado["sinal_parecido"]) == (True, "ERRO")

    def test_o_ciclo_de_editar_desativar_e_reativar(self, client_admin: APIClient) -> None:
        estilo_id = _criar(client_admin)["id"]

        editado = _comando(
            client_admin, estilo_id, "editar", {"nome": "Copa", "base": "claro", "cor": "#FFFFFF"}
        )
        desativado = _comando(client_admin, estilo_id, "desativar")
        reativado = _comando(client_admin, estilo_id, "reativar")

        corpos = [resposta.json() for resposta in (editado, desativado, reativado)]
        assert [set(corpo) for corpo in corpos] == [CAMPOS_DA_GESTAO] * 3
        assert [corpo["ativo"] for corpo in corpos] == [True, False, True]
        assert {(c["id"], c["nome"], c["base"], c["cor"]) for c in corpos} == {
            (estilo_id, "Copa", "claro", "#FFFFFF")
        }
        assert corpos[0]["sinal_parecido"] is None

    def test_a_lista_traz_todos_com_os_ativos_primeiro_na_ordem_das_vagas(
        self, client_admin: APIClient
    ) -> None:
        for nome in ("Um", "Dois"):
            _comando(client_admin, _criar(client_admin, nome=nome)["id"], "desativar")
        for nome in ("Três", "Quatro"):
            _criar(client_admin, nome=nome)

        itens = client_admin.get(ESTILOS).json()

        assert [(item["nome"], item["ativo"]) for item in itens] == [
            ("Três", True),
            ("Quatro", True),
            ("Dois", False),
            ("Um", False),
        ]
        assert all(set(item) == CAMPOS_DA_GESTAO for item in itens)

    def test_os_conflitos_tem_codigos_separados(self, client_admin: APIClient) -> None:
        primeiro = _criar(client_admin)

        _recusada(
            client_admin.post(ESTILOS, {**CENTENARIO, "nome": "centenário"}), 409, "NOME_DE_ESTILO_EM_USO"
        )
        _comando(client_admin, primeiro["id"], "desativar")
        _criar(client_admin)
        _criar(client_admin, nome="Copa")

        _recusada(client_admin.post(ESTILOS, {**CENTENARIO, "nome": "X"}), 409, "LIMITE_DE_ESTILOS_ATIVOS")
        _recusada(_comando(client_admin, primeiro["id"], "reativar"), 409, "LIMITE_DE_ESTILOS_ATIVOS")

    @pytest.mark.parametrize(
        ("campo", "valor"),
        [
            ("nome", ""),
            ("nome", "x" * 25),
            ("nome", "!!!"),
            ("nome", "Escuro"),
            ("nome", "Copa\u200b"),
            ("nome", "\u3164"),
            # O espaço de controle na ponta é recusado, e não aparado em silêncio.
            ("nome", "Copa\n"),
            ("base", "neutro"),
            ("cor", "red"),
            ("cor", "#12345;}"),
        ],
    )
    def test_o_campo_invalido_e_dito_ao_criar_e_ao_editar(
        self, client_admin: APIClient, campo: str, valor: str
    ) -> None:
        estilo_id = _criar(client_admin)["id"]
        corpo = {**CENTENARIO, "nome": "Outro", campo: valor}

        for resposta in (
            client_admin.post(ESTILOS, corpo),
            _comando(client_admin, estilo_id, "editar", corpo),
        ):
            assert set(_recusada(resposta, 400, "VALIDATION_ERROR")["details"]) == {campo}

        assert EstiloDoClube.objects.count() == 1

    def test_os_tres_campos_sao_exigidos(self, client_admin: APIClient) -> None:
        erro = _recusada(client_admin.post(ESTILOS, {}), 400, "VALIDATION_ERROR")

        assert set(erro["details"]) == {"nome", "base", "cor"}

    def test_estilo_que_nao_existe_e_404(self, client_admin: APIClient) -> None:
        for comando in ("editar", "desativar", "reativar"):
            _recusada(_comando(client_admin, str(uuid.uuid7()), comando, CENTENARIO), 404, "NOT_FOUND")


class TestPrevia:
    @pytest.mark.parametrize("base", ["claro", "escuro"])
    @pytest.mark.parametrize("cor", ["#6D28D9", "#FDE047", "#0F172A", "#C8102E"])
    def test_e_igual_ao_salvo_e_nao_grava_nada(self, client_admin: APIClient, base: str, cor: str) -> None:
        assert client_admin.put(MARCA, MARCA_DO_CLUBE).status_code == 200

        previa = client_admin.get(PREVIA, {"base": base, "cor": cor.lower()}).json()

        assert not EstiloDoClube.objects.exists()
        salvo = _criar(client_admin, base=base, cor=cor)
        assert set(previa) == {"tokens", "marca_no_destaque", "cor_ajustada", "sinal_parecido"}
        for campo in ("tokens", "marca_no_destaque", "sinal_parecido"):
            assert previa[campo] == salvo[campo]

    def test_diz_o_tom_usado_nos_textos_so_quando_ele_muda(self, client_admin: APIClient) -> None:
        amarelo = client_admin.get(PREVIA, {"base": "claro", "cor": "#FDE047"}).json()
        azul = client_admin.get(PREVIA, {"base": "claro", "cor": "#1D4ED8"}).json()

        assert amarelo["cor_ajustada"] == amarelo["tokens"]["--marca-texto-destaque"] != "#FDE047"
        assert azul["cor_ajustada"] is None

    def test_base_e_cor_invalidas_sao_recusadas_com_o_campo(self, client_admin: APIClient) -> None:
        invalida = _recusada(
            client_admin.get(PREVIA, {"base": "neutro", "cor": "red"}), 400, "VALIDATION_ERROR"
        )
        ausente = _recusada(client_admin.get(PREVIA), 400, "VALIDATION_ERROR")

        assert set(invalida["details"]) == set(ausente["details"]) == {"base", "cor"}


class TestLeituraPublica:
    def test_so_saem_os_ativos_e_so_os_campos_previstos(
        self, client: APIClient, client_admin: APIClient
    ) -> None:
        sem_estilos = client.get(MARCA).json()
        _comando(client_admin, _criar(client_admin, nome="Segredo de 2027")["id"], "desativar")
        ativos = [_criar(client_admin, nome=nome) for nome in ("Centenário", "Copa")]

        resposta = client.get(MARCA)

        dados = resposta.json()
        assert sem_estilos.pop("estilos") == []
        estilos = dados.pop("estilos")
        # O resto da marca é o de antes: nenhum outro campo novo, e os estilos não entram nos temas.
        assert dados == sem_estilos
        assert estilos == [{campo: item[campo] for campo in CAMPOS_PUBLICOS} for item in ativos]
        assert "Segredo" not in resposta.content.decode()
        for estilo in EstiloDoClube.objects.all():
            assert str(estilo.criado_por_id) not in resposta.content.decode()

    def test_o_nome_com_marcacao_sai_como_texto_em_json(
        self, client: APIClient, client_admin: APIClient
    ) -> None:
        _criar(client_admin, nome="<b>Copa</b>")

        resposta = client.get(MARCA)

        assert resposta["Content-Type"].startswith("application/json")
        assert resposta.json()["estilos"][0]["nome"] == "<b>Copa</b>"

    def test_salvar_e_restaurar_a_marca_devolvem_os_estilos_com_a_secundaria_nova(
        self, client: APIClient, client_admin: APIClient
    ) -> None:
        _criar(client_admin)

        salva = client_admin.put(MARCA, MARCA_DO_CLUBE).json()
        assert salva["estilos"] == client.get(MARCA).json()["estilos"]
        esperados = derivar_temas(CENTENARIO["cor"], MARCA_DO_CLUBE["cor_secundaria"], CENTENARIO["cor"])
        assert salva["estilos"][0]["tokens"] == esperados.temas["escuro"]

        restaurada = client_admin.post(f"{MARCA}restaurar/", {}).json()
        assert restaurada["estilos"] == client.get(MARCA).json()["estilos"]
        assert [estilo["nome"] for estilo in restaurada["estilos"]] == ["Centenário"]
        assert restaurada["estilos"][0]["tokens"] != salva["estilos"][0]["tokens"]


class TestCalculoMemorizado:
    def test_a_segunda_leitura_nao_deriva_os_estilos_de_novo(
        self, client: APIClient, client_admin: APIClient, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _criar(client_admin)
        _criar(client_admin, nome="Copa", base="claro", cor="#0369A1")
        dominio.derivar_estilo.cache_clear()
        derivadas: list[str] = []

        def contar(primaria: str, secundaria: str, acento: str) -> Any:
            derivadas.append(primaria)
            return derivar_temas(primaria, secundaria, acento)

        monkeypatch.setattr(dominio, "derivar_temas", contar)

        primeira = client.get(MARCA).json()
        assert sorted(derivadas) == ["#0369A1", "#6D28D9"]
        assert client.get(MARCA).json() == primeira
        assert len(derivadas) == 2

    def test_mudar_a_secundaria_do_clube_deriva_de_novo(self) -> None:
        base = dominio.BaseDoEstilo.CLARO
        antes = dominio.derivar_estilo("#6D28D9", "#334155", base)

        depois = dominio.derivar_estilo("#6D28D9", "#7C2D12", base)

        assert antes.tokens["--marca-secundaria"] != depois.tokens["--marca-secundaria"]

    def test_quem_recebe_o_valor_memorizado_nao_o_altera(self) -> None:
        aparencia = dominio.derivar_estilo("#6D28D9", "#334155", dominio.BaseDoEstilo.ESCURO)

        with pytest.raises(TypeError):
            aparencia.tokens["--fundo"] = "#000000"  # type: ignore[index]
        with pytest.raises(AttributeError):
            aparencia.marca_no_destaque = "#000000"  # type: ignore[misc]


class TestEnvioRepetido:
    def test_a_mesma_chave_gera_um_so_estilo(self, client_admin: APIClient) -> None:
        cabecalho = {"Idempotency-Key": str(uuid.uuid4())}

        respostas = [client_admin.post(ESTILOS, CENTENARIO, headers=cabecalho) for _ in range(2)]

        assert [resposta.status_code for resposta in respostas] == [201, 201]
        assert respostas[0].json() == respostas[1].json()
        assert EstiloDoClube.objects.count() == 1

    def test_a_mesma_chave_com_outro_conteudo_e_recusada(self, client_admin: APIClient) -> None:
        cabecalho = {"Idempotency-Key": str(uuid.uuid4())}
        client_admin.post(ESTILOS, CENTENARIO, headers=cabecalho)

        outra = client_admin.post(ESTILOS, {**CENTENARIO, "nome": "Outro"}, headers=cabecalho)

        _recusada(outra, 409, "CHAVE_DE_IDEMPOTENCIA_REUTILIZADA")
        assert EstiloDoClube.objects.count() == 1

    def test_repetir_os_outros_comandos_deixa_o_mesmo_estado(self, client_admin: APIClient) -> None:
        estilo_id = _criar(client_admin)["id"]

        for comando in ("editar", "desativar", "reativar"):
            corpo = {**CENTENARIO, "nome": "Copa"}
            primeira = _comando(client_admin, estilo_id, comando, corpo)
            registros = len(auditoria.historico_do_item("marca.estilo", uuid.UUID(estilo_id)))
            segunda = _comando(client_admin, estilo_id, comando, corpo)

            assert primeira.status_code == segunda.status_code == 200
            assert primeira.json() == segunda.json()
            assert len(auditoria.historico_do_item("marca.estilo", uuid.UUID(estilo_id))) == registros
