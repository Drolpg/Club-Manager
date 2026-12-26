"""Cria os dados sintéticos do ponta a ponta do app (RNF-19, ADR-028). Só para desenvolvimento e CI.

Fica fora da imagem. Uso, com a API do compose em pé, a partir da raiz do repositório:

    docker compose exec -T -e SEMENTE_E2E=1 -e E2E_SENHA_ADMIN -e E2E_SENHA_APROVADOR \\
        -e E2E_SENHA_DIRETOR -e E2E_SENHA_ALVO api python - < backend/scripts/semente_e2e.py

Recusa antes de qualquer escrita sem `SEMENTE_E2E=1`, sem uma das senhas ou com algum usuário no banco.
Usa os serviços dos módulos, com as mesmas regras e a mesma auditoria da API, numa transação só.
"""

import os
import sys
import uuid
from collections.abc import Mapping
from datetime import timedelta

import django
from django.apps import apps

FLAG = "SEMENTE_E2E"
# Conta → variável de ambiente com a senha dela. Não há senha padrão.
CONTAS = {
    "a10e.admin": "E2E_SENHA_ADMIN",
    "a10e.aprovador": "E2E_SENHA_APROVADOR",
    "a10e.diretor": "E2E_SENHA_DIRETOR",
    "a10e.alvo": "E2E_SENHA_ALVO",
}
DIAS_ATE_O_VENCIMENTO = 30


class Recusa(Exception):
    """A semente não roda neste ambiente; nada foi gravado."""


def _senhas(ambiente: Mapping[str, str]) -> dict[str, str]:
    if ambiente.get(FLAG) != "1":
        raise Recusa(f"Defina {FLAG}=1 para criar os dados de teste.")
    faltando = [variavel for variavel in CONTAS.values() if not ambiente.get(variavel)]
    if faltando:
        raise Recusa(f"Faltam as senhas: {', '.join(faltando)}.")
    return {conta: ambiente[variavel] for conta, variavel in CONTAS.items()}


def _criar_contas(senhas: Mapping[str, str]) -> dict[str, uuid.UUID]:
    from acesso.models import Situacao
    from acesso.services import cadastro, usuarios

    ids: dict[str, uuid.UUID] = {}
    for posicao, (conta, senha) in enumerate(senhas.items(), start=1):
        nome = f"Teste {conta.removeprefix('a10e.').title()}"
        email = f"{conta}@exemplo.com"
        telefone = f"1190000000{posicao}"
        if conta == "a10e.admin":
            usuario = usuarios.criar_admin(
                nome=nome, nome_de_usuario=conta, email=email, telefone=telefone, senha=senha
            )
        else:
            usuario = usuarios.criar_usuario(
                nome=nome,
                nome_de_usuario=conta,
                email=email,
                telefone=telefone,
                senha=senha,
                situacao=Situacao.ATIVO,
            )
            cadastro.concluir_cadastro(usuario)
        ids[conta] = usuario.id
    return ids


def _criar_dados(ids: Mapping[str, uuid.UUID]) -> None:
    from django.utils import timezone

    from financeiro.domain.autorizacao import PERM_GASTOS_APROVAR
    from financeiro.domain.pix import TipoChavePix
    from financeiro.services import categorias, chaves_pix, cobrancas, gastos
    from kernel.dinheiro import Dinheiro
    from permissoes.models import AlvoDaConcessao, Cargo, Setor
    from permissoes.services import cargos_e_setores, classificacao, concessoes

    admin, aprovador, diretor = ids["a10e.admin"], ids["a10e.aprovador"], ids["a10e.diretor"]

    cargo = cargos_e_setores.criar(Cargo, ator_id=admin, nome="Diretor de teste")
    setor = cargos_e_setores.criar(Setor, ator_id=admin, nome="Setor de teste")
    for conta in ("a10e.aprovador", "a10e.diretor", "a10e.alvo"):
        classificacao.classificar(admin, ids[conta], cargo.id, [setor.id])
    concessoes.conceder(admin, PERM_GASTOS_APROVAR, AlvoDaConcessao.USUARIO, aprovador)

    entrada = categorias.criar(ator_id=admin, nome="Mensalidade de teste", natureza="ENTRADA")
    saida = categorias.criar(ator_id=admin, nome="Material de teste", natureza="SAIDA")
    chaves_pix.cadastrar(
        ator_id=admin,
        tipo=TipoChavePix.ALEATORIA,
        chave=str(uuid.uuid4()),
        nome_recebedor="Clube de Teste",
        cidade="Sao Paulo",
        padrao=True,
    )
    cobrancas.criar_avulsa(
        ator_id=admin,
        devedor_id=diretor,
        categoria_id=entrada.id,
        descricao="Cobrança de teste",
        valor=Dinheiro("50.00"),
        vencimento=timezone.localdate() + timedelta(days=DIAS_ATE_O_VENCIMENTO),
    )
    # O envio gera a notificação de quem pode decidir.
    gastos.abrir_solicitacao(
        diretor,
        descricao="Solicitação de teste",
        categoria_id=saida.id,
        setor_id=setor.id,
        itens=[{"descricao": "Bolas de treino", "valor": "120.00"}],
    )


def semear(ambiente: Mapping[str, str]) -> None:
    senhas = _senhas(ambiente)

    # Os módulos só podem ser importados com o Django iniciado; nos testes ele já está.
    if not apps.ready:
        os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
        django.setup()

    from django.db import transaction

    from acesso.models import Usuario

    with transaction.atomic():
        if Usuario.objects.exists():
            raise Recusa("O banco já tem usuário. A semente só roda num banco sem nenhum.")
        _criar_dados(_criar_contas(senhas))


def main(ambiente: Mapping[str, str]) -> int:
    try:
        semear(ambiente)
    except Recusa as recusa:
        print(recusa, file=sys.stderr)
        return 1
    except Exception as erro:
        from kernel.errors import BusinessError

        if not isinstance(erro, BusinessError):
            raise
        # Só o código e os nomes dos campos: a mensagem não repete o que foi enviado.
        campos = ", ".join(erro.details or {})
        print(f"A semente falhou e nada foi gravado: {erro.code} {campos}".strip(), file=sys.stderr)
        return 1
    print(f"Dados de teste criados. Contas: {', '.join(CONTAS)}.")
    return 0


if __name__ == "__main__":
    sys.exit(main(os.environ))
