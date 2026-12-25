"""O link de acesso não espera atrás do aviso a toda a diretoria nem do relatório na fila (RF-010, RNF-10)."""

from typing import Any

from acesso import tasks as acesso
from config.celery import app
from notificacoes import tasks as notificacoes
from relatorios import tasks as relatorios


def _prioridade(tarefa: Any) -> int:
    rota: dict[str, Any] = app.amqp.router.route({}, tarefa.name)
    return int(rota.get("priority", 0))


def test_link_de_acesso_sai_antes_do_relatorio_e_dos_avisos() -> None:
    links = {
        _prioridade(acesso.enviar_email_de_verificacao),
        _prioridade(acesso.enviar_email_de_recuperacao),
    }
    avisos = {_prioridade(notificacoes.enviar_email), _prioridade(notificacoes.enviar_push)}

    assert links == {0}
    assert max(links) < _prioridade(relatorios.gerar_relatorio) < min(avisos)
