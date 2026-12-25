"""Os anos que a API aceita numa consulta por data (RNF-01).

Perto dos extremos do calendário, somar um dia ou trocar o fuso passa do que o Python e o banco representam.
"""

ANO_MINIMO = 2000
ANO_MAXIMO = 2100


def ano_aceito(ano: int) -> bool:
    return ANO_MINIMO <= ano <= ANO_MAXIMO
