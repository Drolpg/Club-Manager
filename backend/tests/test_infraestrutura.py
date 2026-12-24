"""Regras de segurança e de custo da infraestrutura, conferidas nos arquivos, sem acesso à AWS."""

import re
from pathlib import Path
from typing import Any

import pytest
import yaml

RAIZ = Path(__file__).resolve().parents[2]


class _Leitor(yaml.SafeLoader):
    """Aceita as marcas do CloudFormation (`!Ref`, `!Sub`…) e do compose (`!reset`, `!override`)."""


def _marca(leitor: _Leitor, sufixo: str, no: yaml.Node) -> Any:
    valor: Any
    if isinstance(no, yaml.ScalarNode):
        valor = leitor.construct_scalar(no)
    elif isinstance(no, yaml.SequenceNode):
        valor = leitor.construct_sequence(no, deep=True)
    elif isinstance(no, yaml.MappingNode):
        valor = leitor.construct_mapping(no, deep=True)
    return valor if sufixo in ("reset", "override") else {sufixo: valor}


_Leitor.add_multi_constructor("!", _marca)


def _ler(caminho: str) -> Any:
    # O leitor herda do SafeLoader: não cria objetos.
    return yaml.load((RAIZ / caminho).read_text(encoding="utf-8"), Loader=_Leitor)  # noqa: S506


@pytest.fixture(scope="module")
def recursos() -> dict[str, Any]:
    modelo: dict[str, Any] = _ler("infra/servidor.yaml")["Resources"]
    return modelo


def _permissoes(recursos: dict[str, Any]) -> list[dict[str, Any]]:
    return [
        declaracao
        for recurso in recursos.values()
        if recurso["Type"] == "AWS::IAM::Role"
        for politica in recurso["Properties"]["Policies"]
        for declaracao in politica["PolicyDocument"]["Statement"]
    ]


def _lista(valor: Any) -> list[Any]:
    return valor if isinstance(valor, list) else [valor]


def test_so_as_acoes_que_nao_aceitam_recurso_valem_para_tudo(recursos: dict[str, Any]) -> None:
    abertas = {
        acao
        for declaracao in _permissoes(recursos)
        if "*" in _lista(declaracao["Resource"])
        for acao in _lista(declaracao["Action"])
    }

    assert abertas == {
        "ssmmessages:CreateControlChannel",
        "ssmmessages:CreateDataChannel",
        "ssmmessages:OpenControlChannel",
        "ssmmessages:OpenDataChannel",
        "ssm:GetCommandInvocation",
    }


def test_nenhuma_acao_usa_curinga_nem_politica_pronta(recursos: dict[str, Any]) -> None:
    acoes = [acao for declaracao in _permissoes(recursos) for acao in _lista(declaracao["Action"])]

    assert acoes
    assert [acao for acao in acoes if "*" in acao] == []
    assert not any("ManagedPolicyArns" in recurso.get("Properties", {}) for recurso in recursos.values())


def test_ci_so_pede_a_publicacao_e_le_o_resultado(recursos: dict[str, Any]) -> None:
    papel = recursos["PapelDoCi"]["Properties"]
    acoes = [
        declaracao["Action"]
        for politica in papel["Policies"]
        for declaracao in politica["PolicyDocument"]["Statement"]
    ]
    condicao = papel["AssumeRolePolicyDocument"]["Statement"][0]["Condition"]

    assert acoes == ["ssm:SendCommand", "ssm:GetCommandInvocation"]
    assert set(condicao) == {"StringEquals"}
    assert set(condicao["StringEquals"]) == {
        "token.actions.githubusercontent.com:aud",
        "token.actions.githubusercontent.com:sub",
    }


def test_documento_de_publicacao_so_aceita_um_sha(recursos: dict[str, Any]) -> None:
    parametros = recursos["DocumentoDePublicacao"]["Properties"]["Content"]["parameters"]

    assert set(parametros) == {"Sha"}
    assert parametros["Sha"]["allowedPattern"] == "^[0-9a-f]{40}$"


def test_so_as_portas_do_site_ficam_abertas(recursos: dict[str, Any]) -> None:
    entradas = recursos["Rede"]["Properties"]["SecurityGroupIngress"]

    assert sorted((entrada["FromPort"], entrada["ToPort"]) for entrada in entradas) == [(80, 80), (443, 443)]


def test_servidor_nao_cobra_cpu_e_protege_as_credenciais(recursos: dict[str, Any]) -> None:
    servidor = recursos["Servidor"]["Properties"]

    assert servidor["CreditSpecification"] == {"CPUCredits": "standard"}
    assert servidor["MetadataOptions"]["HttpTokens"] == "required"
    assert servidor["MetadataOptions"]["HttpPutResponseHopLimit"] == 1
    assert servidor["BlockDeviceMappings"][0]["Ebs"]["Encrypted"] is True


def test_copias_sao_privadas_cifradas_e_ficam_quando_a_pilha_sai(recursos: dict[str, Any]) -> None:
    copias = recursos["Copias"]

    assert copias["DeletionPolicy"] == "Retain"
    assert all(copias["Properties"]["PublicAccessBlockConfiguration"].values())
    assert "BucketEncryption" in copias["Properties"]


def test_todo_alerta_avisa_por_email() -> None:
    limites = {}
    for nome, alerta in _ler("infra/alertas.yaml")["Resources"].items():
        avisos = alerta["Properties"]["NotificationsWithSubscribers"]
        assert all(aviso["Subscribers"][0]["SubscriptionType"] == "EMAIL" for aviso in avisos)
        limites[nome] = [aviso["Notification"]["Threshold"] for aviso in avisos]

    assert limites == {
        "ConsumoDoMes": [5, 8, 10],
        "DinheiroDoBolso": [0.1],
        "ConsumoDoAno": [50, 80, 100],
        "Teste": [1000],
    }


def test_compose_de_producao_cabe_em_2_gb_e_volta_sozinho() -> None:
    servicos = _ler("compose.prod.yaml")["services"]
    base = _ler("compose.yaml")["services"]

    assert set(servicos) == set(base)
    assert all(servico["restart"] == "unless-stopped" for servico in servicos.values())
    assert all(servico["logging"]["options"]["max-file"] == "3" for servico in servicos.values())
    assert sum(int(servico["mem_limit"].removesuffix("m")) for servico in servicos.values()) <= 1536
    assert servicos["web"]["ports"] == ["80:8080", "443:8443"]
    assert [nome for nome, servico in servicos.items() if "ports" in servico] == ["web"]


def test_postgres_de_producao_nao_grava_o_dado_do_erro() -> None:
    producao = _ler("compose.prod.yaml")["services"]["db"]["command"]
    base = _ler("compose.yaml")["services"]["db"]["command"]

    assert set(base) <= set(producao)
    assert "log_error_verbosity=terse" in producao
    assert "log_min_error_statement=panic" in producao
    assert "log_statement=none" in producao


def test_deploy_so_comeca_a_mao_e_so_publica_pelo_ambiente() -> None:
    fluxo = _ler(".github/workflows/deploy.yml")
    # O YAML 1.1 lê a chave `on` como verdadeiro.
    gatilhos = fluxo[True]
    trabalhos = fluxo["jobs"]

    assert set(gatilhos) == {"workflow_dispatch"}
    assert fluxo["permissions"] == {}
    assert trabalhos["publicar"]["environment"] == "producao"
    assert trabalhos["publicar"]["permissions"] == {"id-token": "write"}
    assert [nome for nome, t in trabalhos.items() if "id-token" in t.get("permissions", {})] == ["publicar"]


def test_acao_de_fora_no_deploy_e_fixada_por_sha() -> None:
    texto = (RAIZ / ".github/workflows/deploy.yml").read_text(encoding="utf-8")
    usadas = re.findall(r"uses:\s*(\S+)", texto)

    assert [acao for acao in usadas if not re.match(r"\./|[^@]+@[0-9a-f]{40}$", acao)] == []


def test_infraestrutura_nao_traz_conta_ip_nem_email() -> None:
    padroes = {
        "conta": r"(?<![0-9a-f])\d{12}(?![0-9a-f])",
        "ip": r"\b(?!0\.0\.0\.0|127\.0\.0\.1)\d{1,3}(?:\.\d{1,3}){3}\b",
        "email": r"[\w.+-]+@[\w-]+\.[a-z]{2,}",
        "chave": r"AKIA[0-9A-Z]{16}",
    }
    arquivos = [
        arquivo
        for arquivo in (RAIZ / "infra").rglob("*")
        if arquivo.is_file() and "local" not in arquivo.relative_to(RAIZ / "infra").parts
    ]
    achados = [
        f"{arquivo.name}: {nome}"
        for arquivo in [*arquivos, RAIZ / "compose.prod.yaml", RAIZ / ".github/workflows/deploy.yml"]
        for nome, padrao in padroes.items()
        if re.search(padrao, arquivo.read_text(encoding="utf-8"))
    ]

    assert achados == []
