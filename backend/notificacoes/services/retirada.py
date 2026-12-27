"""Retira o texto dos avisos que citam um nome trocado (RN-042).

É a única exceção à imutabilidade do aviso (NOT-R05), e por isso não passa pelo `save` do modelo, que continua
recusando qualquer mudança. O aviso fica na caixa, com a data, a leitura e o caminho do item.
"""

from acesso import public as acesso
from kernel.busca import contem
from notificacoes import tipos
from notificacoes.models import Notificacao

TEXTO_RETIRADO = (
    "Texto retirado porque um nome citado saiu ou foi corrigido. Abra o item para ver o que houve."
)
_TITULO_NEUTRO = "Aviso"


def _nome_do_tipo(codigo: str) -> str:
    """O título fixo do tipo, que nunca traz nome. Um aviso antigo pode ser de um tipo que não existe mais."""
    push = tipos.obter(codigo).push if tipos.conhecido(codigo) else None
    return push.titulo if push else _TITULO_NEUTRO


def retirar_textos_que_citam(nome: str) -> int:
    """Chame na transação de quem trocou o nome. Devolve quantos avisos perderam o texto.

    O texto sai inteiro: trocar só o nome erraria com homônimos. Pelo mesmo motivo, o aviso sobre outra pessoa
    com o mesmo nome também perde o texto, e o item dele continua completo. Os destaques saem junto, porque
    só repetem o que o texto dizia (RF-195).
    """
    nome = nome.strip()
    if not nome:
        return 0
    retirados = 0
    # O banco só reduz a lista; quem decide é `cita_nome`, que não acha "Ana" em "semana".
    candidatos = Notificacao.objects.filter(contem(nome, "titulo", "texto")).only(
        "id", "tipo", "titulo", "texto"
    )
    for aviso in candidatos.iterator():
        no_titulo = acesso.cita_nome(aviso.titulo, nome)
        if not no_titulo and not acesso.cita_nome(aviso.texto, nome):
            continue
        titulo = _nome_do_tipo(aviso.tipo) if no_titulo else aviso.titulo
        retirados += Notificacao.objects.filter(pk=aviso.pk).update(
            titulo=titulo, texto=TEXTO_RETIRADO, destaques=[]
        )
    return retirados
