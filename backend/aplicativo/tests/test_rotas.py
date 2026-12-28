"""As rotas: quem entra, o que recebe e o cabeçalho que manda o proxy entregar o arquivo (RF-196 a RF-201)."""

import uuid
from pathlib import Path
from typing import Any

import pytest
from rest_framework.test import APIClient

from aplicativo.models import VersaoDoAplicativo
from aplicativo.services import versoes
from aplicativo.tests.apoio import BASE, arquivo, envio, publicar
from tests import apoio

pytestmark = pytest.mark.django_db


def _enviar(client: APIClient, dados: bytes | None = None, **cabecalhos: Any) -> Any:
    corpo = {"arquivo": envio(dados or arquivo()), "novidades": "Melhorias."}
    return client.post(f"{BASE}versoes/", corpo, format="multipart", **cabecalhos)


def test_sem_sessao_nada_responde(client: APIClient, admin: apoio.Usuario) -> None:
    versao = publicar(admin.id)

    for resposta in (
        client.get(f"{BASE}versao-atual/"),
        client.get(f"{BASE}versoes/"),
        client.get(f"{BASE}versoes/{versao.id}/arquivo/"),
        client.post(f"{BASE}versoes/{versao.id}/retirar/", {"motivo": "Teste."}),
        _enviar(client),
    ):
        assert resposta.status_code == 401
        assert "X-Accel-Redirect" not in resposta


def test_so_o_admin_publica_lista_e_retira(
    client_diretor: APIClient, diretor: apoio.Usuario, admin: apoio.Usuario
) -> None:
    versao = publicar(admin.id)
    apoio.dar_cargo(diretor)
    apoio.conceder(diretor, "marca.gerenciar")

    for resposta in (
        client_diretor.get(f"{BASE}versoes/"),
        client_diretor.post(f"{BASE}versoes/{versao.id}/retirar/", {"motivo": "Teste."}),
        _enviar(client_diretor, arquivo(codigo=9)),
    ):
        assert resposta.status_code == 403
    assert VersaoDoAplicativo.objects.count() == 1


def test_o_acesso_total_nao_basta_para_publicar(
    client_admin: APIClient, client_diretor: APIClient, diretor: apoio.Usuario
) -> None:
    dado = client_admin.post(f"/api/v1/permissoes/usuarios/{diretor.id}/acesso-total/")
    assert dado.status_code < 300, dado.content

    assert _enviar(client_diretor).status_code == 403
    assert client_diretor.get(f"{BASE}versoes/").status_code == 403


def test_publica_e_oferece(client_admin: APIClient, client_diretor: APIClient) -> None:
    resposta = _enviar(client_admin, arquivo(codigo=4, versao="1.3.0"))

    assert resposta.status_code == 201, resposta.content
    publicada = resposta.json()
    assert (publicada["codigo"], publicada["versao"], publicada["atual"]) == (4, "1.3.0", True)
    assert publicada["publicada_por"] == "Ana Admin"
    lida = client_diretor.get(f"{BASE}versao-atual/?codigo=3").json()
    assert lida["atualizar"] is True
    assert lida["versao"] == {
        "id": publicada["id"],
        "versao": "1.3.0",
        "codigo": 4,
        "novidades": "Melhorias.",
        "tamanho": publicada["tamanho"],
        "publicada_em": publicada["publicada_em"],
        "arquivo_url": f"{BASE}versoes/{publicada['id']}/arquivo/",
    }


@pytest.mark.parametrize(
    ("consulta", "atualizar"),
    [("", False), ("?codigo=2", True), ("?codigo=3", False), ("?codigo=4", False), ("?codigo=0", True)],
)
def test_quem_decide_se_ha_versao_nova_e_a_api(
    client_diretor: APIClient, admin: apoio.Usuario, consulta: str, atualizar: bool
) -> None:
    publicar(admin.id, codigo=3)

    assert client_diretor.get(f"{BASE}versao-atual/{consulta}").json()["atualizar"] is atualizar


def test_sem_versao_publicada(client_diretor: APIClient) -> None:
    resposta = client_diretor.get(f"{BASE}versao-atual/?codigo=1")

    assert resposta.json() == {"versao": None, "atualizar": False}


@pytest.mark.parametrize("codigo", ["x", "-1", "99999999999999999999", "1.5"])
def test_codigo_que_nao_e_numero_e_recusado(client_diretor: APIClient, codigo: str) -> None:
    resposta = client_diretor.get(f"{BASE}versao-atual/", {"codigo": codigo})

    assert resposta.status_code == 400


def test_baixar_manda_o_proxy_entregar(
    client_diretor: APIClient, admin: apoio.Usuario, django_assert_max_num_queries: Any
) -> None:
    versao = publicar(admin.id)

    with django_assert_max_num_queries(6):
        resposta = client_diretor.get(f"{BASE}versoes/{versao.id}/arquivo/")

    assert (resposta.status_code, resposta.content) == (200, b"")
    assert resposta["X-Accel-Redirect"] == f"/{versao.id}.apk"
    assert resposta["Content-Type"] == "application/vnd.android.package-archive"
    assert resposta["Content-Disposition"] == 'attachment; filename="club-manager-1.2.0.apk"'
    assert resposta["Cache-Control"] == "private, no-store"
    assert resposta["X-Content-Type-Options"] == "nosniff"


def test_so_a_versao_atual_e_baixada(client_diretor: APIClient, admin: apoio.Usuario, pasta: Path) -> None:
    antiga = publicar(admin.id, codigo=3)
    atual = publicar(admin.id, codigo=4, versao="1.3.0")

    for versao_id in (antiga.id, uuid.uuid4()):
        resposta = client_diretor.get(f"{BASE}versoes/{versao_id}/arquivo/")
        assert resposta.status_code == 404
        assert "X-Accel-Redirect" not in resposta
    (pasta / f"{atual.id}.apk").unlink()
    assert client_diretor.get(f"{BASE}versoes/{atual.id}/arquivo/").status_code == 404


def test_a_lista_do_admin_vai_da_mais_nova_para_a_mais_antiga(
    client_admin: APIClient, admin: apoio.Usuario, pasta: Path
) -> None:
    primeira = publicar(admin.id, codigo=1, versao="1.0.0")
    segunda = publicar(admin.id, codigo=2, versao="1.1.0")
    versoes.retirar(ator_id=admin.id, versao_id=segunda.id, motivo="Fecha sozinho.")
    (pasta / f"{segunda.id}.apk").unlink()

    corpo = client_admin.get(f"{BASE}versoes/").json()

    assert corpo["tem_mais"] is False
    nova, velha = corpo["itens"]
    assert (nova["id"], nova["atual"], nova["arquivo_no_servidor"]) == (str(segunda.id), False, False)
    assert (nova["retirada_por"], nova["motivo_da_retirada"]) == ("Ana Admin", "Fecha sozinho.")
    assert (velha["id"], velha["atual"], velha["arquivo_no_servidor"]) == (str(primeira.id), True, True)
    assert (velha["retirada_por"], velha["retirada_em"], velha["motivo_da_retirada"]) == (None, None, "")


def test_a_lista_vem_de_vinte_em_vinte(client_admin: APIClient, admin: apoio.Usuario) -> None:
    VersaoDoAplicativo.objects.bulk_create(
        VersaoDoAplicativo(
            codigo=codigo,
            versao=f"1.{codigo}",
            novidades="x",
            tamanho=1,
            sha256="0" * 64,
            publicada_por_id=admin.id,
        )
        for codigo in range(1, 23)
    )

    primeira = client_admin.get(f"{BASE}versoes/").json()
    segunda = client_admin.get(f"{BASE}versoes/", {"antes": primeira["itens"][-1]["codigo"]}).json()

    assert [item["codigo"] for item in primeira["itens"]] == list(range(22, 2, -1))
    assert primeira["tem_mais"] is True
    assert [item["codigo"] for item in segunda["itens"]] == [2, 1]
    assert segunda["tem_mais"] is False
    assert len(client_admin.get(f"{BASE}versoes/", {"limite": 5}).json()["itens"]) == 5


def test_retira_pela_rota(client_admin: APIClient, admin: apoio.Usuario) -> None:
    versao = publicar(admin.id)
    rota = f"{BASE}versoes/{versao.id}/retirar/"

    assert client_admin.post(rota, {}).status_code == 400
    resposta = client_admin.post(rota, {"motivo": "Fecha sozinho."})
    assert resposta.status_code == 200, resposta.content
    assert resposta.json()["motivo_da_retirada"] == "Fecha sozinho."
    assert client_admin.post(rota, {"motivo": "De novo."}).status_code == 409


def test_repetir_o_envio_com_a_mesma_chave_devolve_a_mesma_versao(client_admin: APIClient) -> None:
    chave = {"HTTP_IDEMPOTENCY_KEY": str(uuid.uuid4())}
    dados = arquivo()

    primeira, segunda = (_enviar(client_admin, dados, **chave) for _ in range(2))

    assert (primeira.status_code, segunda.status_code) == (201, 201)
    assert primeira.json() == segunda.json()
    assert VersaoDoAplicativo.objects.count() == 1


def test_a_recusa_da_assinatura_chega_ao_admin(client_admin: APIClient) -> None:
    resposta = _enviar(client_admin, b"isto nao e um APK")

    assert resposta.status_code == 422
    assert resposta.json()["error"]["code"] == "ASSINATURA_DO_APLICATIVO_INVALIDA"


def test_nao_ha_rota_que_mostre_ou_mude_a_impressao(client_admin: APIClient) -> None:
    for metodo in ("put", "patch", "delete"):
        assert getattr(client_admin, metodo)(f"{BASE}versoes/", {}).status_code == 405
    assert "impressao" not in client_admin.get(f"{BASE}versoes/").content.decode()
