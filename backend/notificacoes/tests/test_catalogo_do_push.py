"""O texto do push de cada tipo é o do catálogo aprovado: fixo, curto e sem dado pessoal (RN-030).

O catálogo é escrito aqui por extenso. Um tipo novo do sistema sem texto do push, ou com texto diferente,
faz este teste falhar; é assim que nenhum tipo chega à tela de bloqueio sem passar pelo catálogo.
"""

import re

from notificacoes import tipos

CATALOGO: dict[str, tuple[str, str]] = {
    "acesso.cadastro_concluido": (
        "Cadastro para classificar",
        "Um novo cadastro aguarda a sua classificação.",
    ),
    "acesso.papel_de_admin_alterado": ("Papel de administrador", "Seu papel de administrador mudou."),
    "permissoes.classificacao_alterada": ("Classificação alterada", "Seu cargo ou seus setores mudaram."),
    "permissoes.concessao_individual_alterada": ("Permissões alteradas", "Suas permissões mudaram."),
    "aprovacoes.para_decidir": ("Solicitação para decidir", "Uma solicitação espera a sua decisão."),
    "aprovacoes.decidida": ("Solicitação decidida", "Uma solicitação sua foi decidida."),
    "aprovacoes.contestada": (
        "Solicitação contestada",
        "Uma solicitação sua foi contestada: corrija e reenvie.",
    ),
    "aprovacoes.aprovador_indicado": (
        "Indicação para decidir",
        "Você recebeu a indicação para decidir uma solicitação.",
    ),
    "aprovacoes.indicacao_feita": (
        "Aprovador indicado",
        "Um solicitante indicou outra pessoa para decidir o próprio pedido.",
    ),
    "aprovacoes.aprovacao_propria": (
        "Decisão do próprio pedido",
        "Uma solicitação foi decidida por quem a enviou.",
    ),
    "aprovacoes.lembrete": ("Solicitação esperando", "Uma solicitação espera a sua decisão há 3 dias."),
    "aprovacoes.parada": ("Solicitação parada", "Uma solicitação está há 7 dias sem decisão."),
    "aprovacoes.saiu_da_fila": (
        "Solicitação retirada",
        "Uma solicitação que você podia decidir saiu da fila.",
    ),
    "comunicacao.comunicado_publicado": ("Publicação nova", "Há uma publicação nova no feed."),
    "comunicacao.comentario_novo": ("Comentário novo", "Há um comentário novo numa publicação sua."),
    "eventos.montar_orcamento": ("Orçamento de evento", "Um evento espera o orçamento."),
    "eventos.publicado": ("Evento no calendário", "Um evento entrou no calendário."),
    "eventos.despublicado": (
        "Evento fora do calendário",
        "Um evento em que você disse que vai saiu do calendário.",
    ),
    "eventos.realizacao_pendente": (
        "Confirmar evento",
        "A data de um evento chegou: confirme se ele aconteceu.",
    ),
    "eventos.realizado": ("Evento realizado", "Um evento seu foi confirmado como realizado."),
    "eventos.cancelado": ("Evento cancelado", "Um evento foi cancelado."),
    "eventos.cancelado_pela_data": (
        "Evento cancelado",
        "Um evento seu foi cancelado porque a data passou sem aprovação.",
    ),
    "financeiro.cobranca_criada": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.cobranca_lembrete_tres_dias": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.cobranca_vencimento_hoje": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.pagamento_registrado": (
        "Pagamento para validar",
        "Um pagamento registrado espera validação.",
    ),
    "financeiro.pagamento_validado": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.pagamento_rejeitado": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.cobranca_atrasada_devedor": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.cobranca_atrasada_financeiro": (
        "Cobrança atrasada no clube",
        "Uma cobrança do clube ficou atrasada.",
    ),
    "financeiro.cobranca_questionada": (
        "Cobrança questionada",
        "Uma cobrança foi questionada e espera decisão.",
    ),
    "financeiro.questionamento_decidido": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.cobranca_isenta_ou_cancelada": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.devedor_convocado": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.convocacao_financeiro": (
        "Convocação gerada",
        "Uma cobrança atingiu o limite e gerou convocação.",
    ),
    "financeiro.divida_justificada": (
        "Justificativa registrada",
        "Uma justificativa de convocação espera decisão.",
    ),
    "financeiro.divida_decidida": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.entrada_registrada": ("Entrada para validar", "Uma entrada registrada espera validação."),
    "financeiro.entrada_decidida": ("Entrada decidida", "Uma entrada que você registrou foi decidida."),
    "financeiro.diretor_desativado_com_cobrancas": (
        "Cobranças de diretor desativado",
        "Um diretor com cobranças em aberto foi desativado.",
    ),
    "financeiro.diretor_desativado_com_saidas": (
        "Saídas de diretor desativado",
        "Um diretor com saídas em aberto foi desativado.",
    ),
    "financeiro.saida_aguardando_envio": (
        "Recurso para enviar",
        "Um gasto aprovado espera o envio do recurso.",
    ),
    "financeiro.envio_suspenso": (
        "Não envie o recurso",
        "Um gasto que esperava o envio foi cancelado ou voltou para análise.",
    ),
    "financeiro.recurso_enviado": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.prestacao_lembrete_cinco_dias": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.prestacao_vencida": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.prestacao_vencida_financeiro": (
        "Prestação em atraso",
        "Uma saída está com a prestação de contas em atraso.",
    ),
    "financeiro.prestacao_registrada": (
        "Prestação para conferir",
        "Uma prestação de contas espera conferência.",
    ),
    "financeiro.prestacao_devolvida": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.complemento_aprovado": (
        "Complemento para enviar",
        "Um complemento de saída aprovado espera envio.",
    ),
    "financeiro.saida_liquidada": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.registro_estornado": (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    ),
    "financeiro.orcamento_de_evento_cancelado": (
        "Evento cancelado com recurso",
        "Um evento foi cancelado depois do envio do recurso do orçamento.",
    ),
    "relatorios.pronto": ("Relatório pronto", "Um relatório que você pediu está pronto."),
    "relatorios.falhou": ("Relatório não gerado", "Um relatório que você pediu não pôde ser gerado."),
}

# Os tipos que revelam a situação financeira do próprio destinatário usam o texto neutro da área.
NEUTROS = frozenset(
    {
        "financeiro.cobranca_atrasada_devedor",
        "financeiro.cobranca_criada",
        "financeiro.cobranca_isenta_ou_cancelada",
        "financeiro.cobranca_lembrete_tres_dias",
        "financeiro.cobranca_vencimento_hoje",
        "financeiro.devedor_convocado",
        "financeiro.divida_decidida",
        "financeiro.pagamento_rejeitado",
        "financeiro.pagamento_validado",
        "financeiro.prestacao_devolvida",
        "financeiro.prestacao_lembrete_cinco_dias",
        "financeiro.prestacao_vencida",
        "financeiro.questionamento_decidido",
        "financeiro.recurso_enviado",
        "financeiro.registro_estornado",
        "financeiro.saida_liquidada",
    }
)
NEUTRO = ("Novidade no financeiro", "Há uma novidade para você no financeiro. Abra o app para ver.")
_DINHEIRO = re.compile(r"R\$|\d+[,.]\d{2}")


def _registrados() -> dict[str, tuple[str, str] | None]:
    return {
        tipo.codigo: (tipo.push.titulo, tipo.push.texto) if tipo.push else None for tipo in tipos.listar()
    }


def test_todo_tipo_do_sistema_tem_o_texto_do_catalogo() -> None:
    assert _registrados() == CATALOGO


def test_os_tipos_da_situacao_financeira_propria_usam_o_texto_neutro() -> None:
    assert {codigo for codigo, texto in CATALOGO.items() if texto == NEUTRO} == NEUTROS


def test_nenhum_texto_tem_valor_em_dinheiro_nem_marcador_de_formatacao() -> None:
    for codigo, (titulo, texto) in CATALOGO.items():
        for parte in (titulo, texto):
            assert not _DINHEIRO.search(parte), codigo
            assert "{" not in parte, codigo
            assert "}" not in parte, codigo
