"""Regras de segurança e de custo da infraestrutura, conferidas nos arquivos, sem acesso à AWS."""

import re
import runpy
from collections.abc import Iterator
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
import yaml
from django.urls import URLResolver, get_resolver
from rest_framework.permissions import AllowAny

from kernel.anexos import TAMANHO_MAXIMO_ANEXO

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
    assert set(condicao) == {"StringEquals", "StringLike"}
    assert set(condicao["StringEquals"]) == {
        "token.actions.githubusercontent.com:aud",
        "token.actions.githubusercontent.com:sub",
    }
    # O único curinga é o do número da versão.
    assert condicao["StringLike"] == {
        "token.actions.githubusercontent.com:ref": [
            {"Sub": "refs/heads/${BranchDePublicacao}"},
            "refs/tags/v*",
        ]
    }


def test_publica_da_main_e_mudar_a_branch_nao_toca_no_servidor(recursos: dict[str, Any]) -> None:
    parametro = _ler("infra/servidor.yaml")["Parameters"]["BranchDePublicacao"]
    usam = {nome for nome, recurso in recursos.items() if "BranchDePublicacao" in str(recurso)}

    assert parametro["Default"] == "main"
    # Sem "*" nem "?" no nome, que abririam a confiança do papel.
    assert parametro["AllowedPattern"] == "^[A-Za-z0-9_-]+$"
    assert usam == {"DocumentoDePublicacao", "PapelDoCi"}


def test_documento_de_publicacao_so_aceita_o_sha_e_os_resumos(recursos: dict[str, Any]) -> None:
    parametros = recursos["DocumentoDePublicacao"]["Properties"]["Content"]["parameters"]

    assert {nome: parametro["allowedPattern"] for nome, parametro in parametros.items()} == {
        "Sha": "^[0-9a-f]{40}$",
        "ResumoDaApi": "^(sha256:[0-9a-f]{64}|guardado)$",
        "ResumoDoSite": "^(sha256:[0-9a-f]{64}|guardado)$",
    }


def test_copia_que_falha_avisa_por_email(recursos: dict[str, Any]) -> None:
    preparo = recursos["Servidor"]["Properties"]["UserData"]["Fn::Base64"]["Sub"]

    assert "OnFailure=club-manager-aviso.service" in preparo
    assert "/etc/systemd/system/club-manager-aviso.service" in preparo
    assert (RAIZ / "infra/servidor/avisar.sh").is_file()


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
        "ConsumoDoMes": [8, 12, 20, 40],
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


def test_toda_imagem_de_producao_e_fixada_pelo_resumo() -> None:
    servicos = _ler("compose.prod.yaml")["services"]
    base = _ler("compose.yaml")["services"]
    proprias = {"api": "RESUMO_DA_API", "worker": "RESUMO_DA_API", "web": "RESUMO_DO_SITE"}

    assert set(servicos) == {"db", "redis", *proprias}
    for nome in ("db", "redis"):
        assert re.fullmatch(re.escape(base[nome]["image"]) + r"@sha256:[0-9a-f]{64}", servicos[nome]["image"])
    for nome, variavel in proprias.items():
        assert "@${" + variavel + ":?" in servicos[nome]["image"]


def test_proxy_limita_o_envio_sem_barrar_o_maior_anexo() -> None:
    proxy = (RAIZ / "frontend/Caddyfile").read_text(encoding="utf-8")
    da_api = proxy.split("handle /api/* {")[1].split("handle ")[0]
    limite = re.search(r"max_size (\d+)MB", da_api)

    assert limite
    # A sobra é a dos campos do formulário que vão junto do arquivo.
    assert TAMANHO_MAXIMO_ANEXO + 512 * 1024 <= int(limite[1]) * 10**6 <= 8 * 10**6


def _visoes(raiz: URLResolver, prefixo: str = "") -> Iterator[tuple[str, Any]]:
    for padrao in raiz.url_patterns:
        rota = prefixo + str(padrao.pattern)
        if isinstance(padrao, URLResolver):
            yield from _visoes(padrao, rota)
        elif hasattr(padrao.callback, "cls"):
            yield rota, padrao.callback.cls


def _aberta(classe: Any, metodo: str) -> bool:
    visao = classe()
    visao.request = SimpleNamespace(method=metodo.upper())
    return any(isinstance(permissao, AllowAny) for permissao in visao.get_permissions())


def test_envio_lento_de_quem_nao_entrou_espera_no_proxy() -> None:
    """O corpo só segue para a API depois de chegar inteiro ao proxy, e ele cabe todo na espera."""
    proxy = (RAIZ / "frontend/Caddyfile").read_text(encoding="utf-8")
    abertas = proxy.split("handle /api/v1/acesso/* {")[1].split("handle ")[0]
    limite = re.search(r"max_size (\d+)KB", abertas)
    espera = re.search(r"request_buffers (\d+)KB", abertas)

    assert limite
    assert espera
    assert int(limite[1]) <= int(espera[1]) <= 256


def test_toda_escrita_aberta_fica_nas_rotas_que_o_proxy_protege() -> None:
    """Uma rota nova, aberta e fora de `acesso/`, receberia o corpo lento direto na API."""
    abertas = {
        f"{metodo} {rota}"
        for rota, classe in _visoes(get_resolver())
        for metodo in ("post", "put", "patch", "delete")
        if hasattr(classe, metodo) and _aberta(classe, metodo)
    }

    assert abertas
    assert {rota for rota in abertas if "api/v1/acesso/" not in rota} == set()


def test_api_atende_varios_pedidos_por_processo() -> None:
    configuracao = runpy.run_path(str(RAIZ / "backend/gunicorn.conf.py"))

    assert configuracao["threads"] >= 4


def test_api_avisa_que_fecha_a_conexao_depois_de_cada_resposta() -> None:
    """Fechada sem aviso, ela seria reaproveitada pelo app e pelo proxy, e a escrita seguinte se perderia."""
    configuracao = runpy.run_path(str(RAIZ / "backend/gunicorn.conf.py"))

    assert configuracao["keepalive"] == 0


def test_postgres_de_producao_nao_grava_o_dado_do_erro() -> None:
    producao = _ler("compose.prod.yaml")["services"]["db"]["command"]
    base = _ler("compose.yaml")["services"]["db"]["command"]

    assert set(base) <= set(producao)
    assert "log_error_verbosity=terse" in producao
    assert "log_min_error_statement=panic" in producao
    assert "log_statement=none" in producao


def test_deploy_so_comeca_por_tag_ou_a_mao_e_so_publica_pelo_ambiente() -> None:
    fluxo = _ler(".github/workflows/deploy.yml")
    # O YAML 1.1 lê a chave `on` como verdadeiro.
    gatilhos = fluxo[True]
    trabalhos = fluxo["jobs"]

    assert set(gatilhos) == {"push", "workflow_dispatch"}
    # Só tag: com `branches`, um merge publicaria.
    assert gatilhos["push"] == {"tags": ["v[0-9]+.[0-9]+.[0-9]+"]}
    assert gatilhos["workflow_dispatch"]["inputs"]["sha"]["required"] is True
    assert fluxo["permissions"] == {}
    assert trabalhos["publicar"]["environment"] == "producao"
    assert trabalhos["publicar"]["permissions"] == {"id-token": "write"}
    assert [nome for nome, t in trabalhos.items() if "id-token" in t.get("permissions", {})] == ["publicar"]


def test_deploy_confere_o_ambiente_antes_de_guardar_imagem() -> None:
    trabalhos = _ler(".github/workflows/deploy.yml")["jobs"]
    conferencia = trabalhos["preparar"]["steps"][0]["run"]

    # Citar o ambiente neste job faria o GitHub criá-lo sem trava nenhuma.
    assert "environment" not in trabalhos["preparar"]
    assert "required_reviewers" in conferencia
    assert "deployment-branch-policies" in conferencia
    assert "preparar" in trabalhos["imagens"]["needs"]
    assert trabalhos["imagens"]["environment"] == "producao"
    assert "secrets.AWS_PAPEL" in trabalhos["imagens"]["steps"][0]["env"]["PRONTO"]
    assert [nome for nome, t in trabalhos.items() if "packages" in t.get("permissions", {})] == ["imagens"]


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
