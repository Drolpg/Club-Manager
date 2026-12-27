"""Auditoria, evento de integração e consulta pública da sessão do aplicativo (CA-29, CA-31, CA-33)."""

import ast
import json
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

import acesso.public
from acesso.domain import sessao_do_aplicativo as regras
from acesso.models import ModoDeEntrada, MotivoDoEncerramento, Plataforma, SessaoDoAplicativo, Usuario
from acesso.services import sessao_do_aplicativo as servico
from auditoria import public as auditoria
from kernel import events

pytestmark = pytest.mark.django_db

AGORA = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)


def _abrir(usuario: Usuario, agora: datetime = AGORA) -> tuple[SessaoDoAplicativo, str]:
    return servico.abrir(
        usuario=usuario,
        instalacao_id=uuid.uuid4(),
        plataforma=Plataforma.IOS,
        modelo="iPhone 15",
        modo=ModoDeEntrada.GOOGLE,
        agora=agora,
    )


def _registros(usuario: Usuario, acao: str) -> list[auditoria.Registro]:
    return [r for r in auditoria.historico_do_item("usuario", usuario.id) if r.acao == acao]


@pytest.fixture
def publicados(tratadores_de_eventos: None) -> list[acesso.public.SessaoDoAplicativoEncerrada]:
    lista: list[acesso.public.SessaoDoAplicativoEncerrada] = []
    events.subscribe(acesso.public.SessaoDoAplicativoEncerrada, lista.append)
    return lista


def test_ca29_a_abertura_e_auditada_sem_o_token_nem_o_hash(diretor: Usuario) -> None:
    sessao, token = _abrir(diretor)

    [registro] = _registros(diretor, "SESSAO_DO_APLICATIVO_ABERTA")

    assert registro.ator_id == diretor.id
    assert registro.dados == {"sessao_id": str(sessao.id), "plataforma": "IOS", "modo": "GOOGLE"}
    texto = json.dumps(registro.dados) + registro.justificativa
    assert token not in texto
    assert sessao.token_hash not in texto
    assert "iPhone" not in texto


def test_ca29_cada_encerramento_e_auditado_com_quem_agiu_e_o_motivo(diretor: Usuario, admin: Usuario) -> None:
    sessao, token = _abrir(diretor)

    servico.encerrar_do_usuario(ator=admin, usuario_id=diretor.id, sessao_id=sessao.id, agora=AGORA)

    [registro] = _registros(diretor, "SESSAO_DO_APLICATIVO_ENCERRADA")
    assert registro.ator_id == admin.id
    assert registro.dados == {"sessao_id": str(sessao.id), "motivo": "ENCERRADA_PELO_ADMIN"}
    assert token not in json.dumps(registro.dados)
    assert sessao.token_hash not in json.dumps(registro.dados)


def test_ca31_o_evento_sai_uma_vez_por_sessao_com_os_ids(
    diretor: Usuario, publicados: list[acesso.public.SessaoDoAplicativoEncerrada]
) -> None:
    sessao, _ = _abrir(diretor)

    servico.sair(ator=diretor, sessao_id=sessao.id, agora=AGORA)

    assert publicados == [
        acesso.public.SessaoDoAplicativoEncerrada(sessao_id=sessao.id, usuario_id=diretor.id)
    ]


def test_ca31_em_lote_cada_sessao_tem_um_registro_e_um_evento(
    diretor: Usuario, publicados: list[acesso.public.SessaoDoAplicativoEncerrada]
) -> None:
    sessoes = [_abrir(diretor, AGORA + timedelta(minutes=i))[0] for i in range(3)]

    encerradas = servico.encerrar_todas_as_minhas(ator=diretor, agora=AGORA + timedelta(hours=1))

    assert encerradas == 3
    assert sorted(e.sessao_id for e in publicados) == sorted(s.id for s in sessoes)
    assert len(_registros(diretor, "SESSAO_DO_APLICATIVO_ENCERRADA")) == 3


def test_encerrar_de_novo_nao_gera_registro_nem_evento(
    diretor: Usuario, publicados: list[acesso.public.SessaoDoAplicativoEncerrada]
) -> None:
    sessao, _ = _abrir(diretor)
    servico.encerrar_minha(ator=diretor, sessao_id=sessao.id, agora=AGORA)

    servico.encerrar_minha(ator=diretor, sessao_id=sessao.id, agora=AGORA + timedelta(hours=1))
    servico.encerrar_todas_as_minhas(ator=diretor, agora=AGORA + timedelta(hours=2))

    assert len(publicados) == 1
    assert len(_registros(diretor, "SESSAO_DO_APLICATIVO_ENCERRADA")) == 1


def test_ca31_um_tratador_que_falha_desfaz_o_encerramento(
    diretor: Usuario, tratadores_de_eventos: None
) -> None:
    sessao, _ = _abrir(diretor)

    def quebra(evento: acesso.public.SessaoDoAplicativoEncerrada) -> None:
        raise RuntimeError("tratador com erro")

    events.subscribe(acesso.public.SessaoDoAplicativoEncerrada, quebra)

    with pytest.raises(RuntimeError):
        servico.sair(ator=diretor, sessao_id=sessao.id, agora=AGORA)

    assert SessaoDoAplicativo.objects.get(pk=sessao.pk).encerrada_em is None
    assert _registros(diretor, "SESSAO_DO_APLICATIVO_ENCERRADA") == []


def test_ca33_a_consulta_publica_diz_se_a_sessao_vale(diretor: Usuario) -> None:
    sessao, _ = _abrir(diretor)
    vale = acesso.public.sessao_do_aplicativo_vale

    assert vale(sessao.id, agora=AGORA)
    assert vale(sessao.id, agora=AGORA + regras.PRAZO_SEM_USO)
    assert not vale(sessao.id, agora=AGORA + regras.PRAZO_SEM_USO + timedelta(seconds=1))
    assert not vale(uuid.uuid4(), agora=AGORA)


def test_ca33_sessao_encerrada_ou_de_usuario_inativo_nao_vale(diretor: Usuario, admin: Usuario) -> None:
    encerrada, _ = _abrir(diretor)
    servico.sair(ator=diretor, sessao_id=encerrada.id, agora=AGORA)
    outra, _ = _abrir(admin)
    Usuario.objects.filter(pk=admin.pk).update(situacao="INATIVO")

    assert not acesso.public.sessao_do_aplicativo_vale(encerrada.id, agora=AGORA)
    assert not acesso.public.sessao_do_aplicativo_vale(outra.id, agora=AGORA)


def test_ca33_a_api_publica_expoe_o_evento_e_a_consulta() -> None:
    assert "SessaoDoAplicativoEncerrada" in acesso.public.__all__
    assert "sessao_do_aplicativo_vale" in acesso.public.__all__


def test_a_api_publica_nao_importa_o_servico_da_sessao_do_aplicativo() -> None:
    # Sem ciclo: o serviço importa a `public` para publicar o evento, e não o contrário.
    arvore = ast.parse(Path(acesso.public.__file__).read_text(encoding="utf-8"))
    importados = {
        f"{no.module}.{nome.name}" if isinstance(no, ast.ImportFrom) else nome.name
        for no in ast.walk(arvore)
        if isinstance(no, ast.Import | ast.ImportFrom)
        for nome in no.names
    }

    assert not any("sessao_do_aplicativo" in i and "services" in i for i in importados)


def test_motivos_de_encerramento_sao_os_da_especificacao() -> None:
    assert {m.value for m in MotivoDoEncerramento} == {
        "SAIDA",
        "ENCERRADA_PELO_USUARIO",
        "ENCERRADA_PELO_ADMIN",
        "SENHA_REDEFINIDA",
        "USUARIO_DESATIVADO",
        "NOVO_LOGIN_NA_INSTALACAO",
        "LIMITE_DE_SESSOES",
        "PRAZO_SEM_USO",
        "EMAIL_ALTERADO",
    }
