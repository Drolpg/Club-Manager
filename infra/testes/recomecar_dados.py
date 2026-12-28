"""Põe ao menos uma linha em cada tabela, com dados de mentira. Só para infra/testes/recomecar.sh.

Roda dentro do contêiner da API: `python manage.py shell < recomecar_dados.py`. As tabelas sem caso próprio
são preenchidas sozinhas, a partir dos campos: uma tabela nova entra no teste sem ninguém lembrar dela.
"""

import uuid

from django.apps import apps
from django.contrib.sessions.backends.db import SessionStore
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import models
from django.utils import timezone

from acesso.models import Situacao
from acesso.services import usuarios

# Aparece em todo texto gravado: o teste procura estas palavras na saída do roteiro, e não pode achar.
PLANTADO = "Fulano Plantado"
ARQUIVOS = {
    "AtivoDeMarca",
    "Cotacao",
    "Entrada",
    "Envio",
    "Pagamento",
    "PedidoDeRelatorio",
    "PrestacaoDeContas",
}
AGORA = timezone.now()


def arquivo(pasta):
    return default_storage.save(f"{pasta}/{uuid.uuid4()}.pdf", ContentFile(b"%PDF-plantado"))


def valor(campo):
    if campo.is_relation:
        return primeiro(campo.related_model)
    if campo.choices:
        return "" if campo.blank else campo.choices[0][0]
    if isinstance(campo, models.UUIDField):
        return uuid.uuid4()
    if isinstance(campo, models.DateTimeField):
        return AGORA
    if isinstance(campo, models.DateField):
        return AGORA.date()
    if isinstance(campo, models.BooleanField):
        return False
    if isinstance(campo, models.JSONField):
        return {"texto": PLANTADO}
    if isinstance(campo, models.CharField | models.TextField):
        return PLANTADO[: campo.max_length or 200]
    return 10


def criar(modelo, **dados):
    """Direto na tabela, sem os serviços: o que importa aqui é haver linha, e não o caso de uso."""
    if modelo.__name__ in ARQUIVOS:
        nome = next(c.name for c in modelo._meta.local_fields if c.name in CAMPOS_DE_ARQUIVO)
        dados.setdefault(nome, arquivo(modelo.__name__.lower()))
    for campo in modelo._meta.local_fields:
        if campo.name in dados or campo.null or (campo.has_default() and campo.default != ""):
            continue
        if not campo.auto_created:
            dados[campo.name] = valor(campo)
    return modelo.objects.bulk_create([modelo(**dados)])[0]


def primeiro(modelo):
    return modelo.objects.first() or criar(modelo, **CASOS.get(modelo.__name__, dict)())


def modelo(nome):
    return next(m for m in apps.get_models() if m.__name__ == nome)


CAMPOS_DE_ARQUIVO = {"chave", "comprovante_chave", "arquivo_chave"}
CASOS = {
    "Estorno": lambda: {"alvo_tipo": "COBRANCA", "cobranca": primeiro(modelo("Cobranca"))},
    "EstiloDoClube": lambda: {"base": "claro", "cor": "#112233", "vaga": 1},
    "Documento": lambda: {"tipo": "ATA", "data_da_reuniao": AGORA.date()},
    # A retirada é inteira ou nenhuma: a plantada não foi retirada.
    "VersaoDoAplicativo": lambda: {"motivo_da_retirada": ""},
    "TrocaDeEmail": lambda: {"email_novo": f"plantado.novo@{DOMINIO}", "email_anterior": ""},
}

DOMINIO = "exemplo.invalid"
admin = usuarios.criar_admin(
    nome=PLANTADO,
    nome_de_usuario="plantado.admin",
    email=f"plantado.admin@{DOMINIO}",
    telefone="11999990000",
    senha="correta-bateria-grampo",
)
diretora = usuarios.criar_usuario(
    nome=PLANTADO,
    nome_de_usuario="plantado.diretora",
    email=f"plantado.diretora@{DOMINIO}",
    telefone="11988887777",
    senha="correta-bateria-grampo",
    situacao=Situacao.ATIVO,
)
diretora.google_sub = "google-plantado"
diretora.save(update_fields=["google_sub"])

Setor, Classificacao = modelo("Setor"), modelo("Classificacao")
classificacao = criar(Classificacao, usuario_id=diretora.id)
classificacao.setores.add(primeiro(Setor))

documentos = [criar(modelo("Documento"), **CASOS["Documento"]()) for _ in range(2)]
for documento in documentos:
    criar(modelo("VersaoDeDocumento"), documento=documento, numero=1, chave=arquivo("documentos"))

Auditoria = modelo("RegistroDeAuditoria")
for tipo, item in (
    ("chave_pix", uuid.uuid4()),
    ("cobranca", uuid.uuid4()),
    ("saida", uuid.uuid4()),
    ("documento", documentos[0].id),
    ("documento", documentos[1].id),
):
    criar(Auditoria, acao="PLANTADA", item_tipo=tipo, item_id=item, justificativa=PLANTADO, dados={})

sessao = SessionStore()
sessao["texto"] = PLANTADO
sessao.create()

grupo = primeiro(modelo("Group"))
grupo.permissions.add(modelo("Permission").objects.first())

for cada in apps.get_models():
    primeiro(cada)

print(f"MARCADO={documentos[0].id}")
print(f"OUTRO={documentos[1].id}")
