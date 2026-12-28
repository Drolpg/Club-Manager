"""Configuração do Django. Tudo que varia por ambiente vem de variável de ambiente."""

import json
import os
from pathlib import Path
from typing import Any
from urllib.parse import ParseResult, parse_qs, unquote, urlparse

from celery.schedules import crontab
from django.core.exceptions import ImproperlyConfigured
from redis.backoff import NoBackoff
from redis.retry import Retry

from aplicativo.domain import impressao

BASE_DIR = Path(__file__).resolve().parent.parent


def _env_bool(name: str, default: bool = False) -> bool:
    return os.environ.get(name, "1" if default else "0").strip().lower() in ("1", "true", "yes")


def _env_list(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.environ.get(name, default).split(",") if item.strip()]


def _database_from_url(url: str) -> dict[str, object]:
    parsed = urlparse(url)
    if parsed.scheme not in ("postgres", "postgresql"):
        raise ImproperlyConfigured("DATABASE_URL precisa ser postgres://usuario:senha@host:porta/banco")
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": parsed.path.lstrip("/"),
        "USER": unquote(parsed.username or ""),
        "PASSWORD": unquote(parsed.password or ""),
        "HOST": parsed.hostname or "",
        "PORT": str(parsed.port or 5432),
        "CONN_MAX_AGE": 60,
        "CONN_HEALTH_CHECKS": True,
    }


DEBUG = _env_bool("DJANGO_DEBUG")

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "")
if not SECRET_KEY:
    raise ImproperlyConfigured("Defina DJANGO_SECRET_KEY. Não existe chave padrão.")

ALLOWED_HOSTS = _env_list("DJANGO_ALLOWED_HOSTS")

# Endereço público do site, usado nos links de convite e nos e-mails.
SITE_URL = os.environ.get("SITE_URL", "").rstrip("/")
if not SITE_URL:
    raise ImproperlyConfigured("Defina SITE_URL com o endereço público do site.")

if "DATABASE_URL" not in os.environ:
    raise ImproperlyConfigured("Defina DATABASE_URL.")
DATABASES = {"default": _database_from_url(os.environ["DATABASE_URL"])}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Um módulo por bounded context (docs/sdd/02-plan.md).
INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "django.contrib.auth",
    "django.contrib.sessions",
    "django.contrib.staticfiles",
    # Registra o `unaccent` nas consultas, para a busca das listas (kernel.busca).
    "django.contrib.postgres",
    "rest_framework",
    "drf_spectacular",
    "drf_spectacular_sidecar",
    "kernel",
    "auditoria",
    "acesso",
    "permissoes",
    "notificacoes",
    "marca",
    "aplicativo",
    "aprovacoes",
    "comunicacao",
    "financeiro",
    "eventos",
    "relatorios",
]

MIDDLEWARE = [
    "kernel.logging.RequestIdMiddleware",
    "kernel.cache.SemCacheNaApi",
    "kernel.anexos.DescartarAnexosSemDono",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    # Antes da sessão: tira os cookies das requisições a `acesso/app/` (ADR-023, regra 13 da funcional).
    "acesso.http.middleware.CookiesForaDasRotasDoApp",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {"context_processors": ["django.template.context_processors.request"]},
    }
]

LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Sao_Paulo"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_ROOT = Path(os.environ.get("MEDIA_ROOT", str(BASE_DIR / "media")))
STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
        "OPTIONS": {"location": MEDIA_ROOT},
    },
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

# Publicação do aplicativo (ADR-035). Os arquivos ficam fora de `media`, que vai inteira para a cópia diária.
APLICATIVO_ROOT = Path(os.environ.get("APLICATIVO_ROOT", str(BASE_DIR / "versoes-do-aplicativo")))
# O SHA-256 do certificado que assina o APK. Vazio deixa a publicação desligada; nenhuma rota o muda.
try:
    IMPRESSAO_DO_APLICATIVO = impressao.normalizar(os.environ.get("IMPRESSAO_DO_APLICATIVO", ""))
except ValueError as erro:
    raise ImproperlyConfigured(f"IMPRESSAO_DO_APLICATIVO: {erro}") from erro

# Identidade e sessão (ADR-008).
AUTH_USER_MODEL = "acesso.Usuario"
PASSWORD_HASHERS = ["django.contrib.auth.hashers.Argon2PasswordHasher"]
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
        "OPTIONS": {"user_attributes": ("nome_de_usuario", "email", "nome")},
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 10},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
# Sessão no banco: 7 dias sem uso, renovados a cada requisição.
SESSION_ENGINE = "django.contrib.sessions.backends.db"
SESSION_COOKIE_AGE = 7 * 24 * 60 * 60
SESSION_SAVE_EVERY_REQUEST = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_FAILURE_VIEW = "kernel.errors.csrf_failure"
# Login com o Google: sem o ID de cliente, as rotas do Google recusam tudo e o site esconde o botão.
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")
GOOGLE_VERIFIER = "acesso.google.VerificadorGoogleReal"
# Link de recuperação de senha: 1 hora.
PASSWORD_RESET_TIMEOUT = 60 * 60

# Contadores de tentativas (kernel.rate_limit) ficam no Redis que já serve de fila.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": os.environ.get("REDIS_URL", "redis://localhost:6379/0"),
        # Em segundos, como na fila: quem está entrando espera a resposta. A nova tentativa, imediata, cobre a
        # conexão aberta que caiu com o Redis no ar.
        "OPTIONS": {
            "socket_connect_timeout": 0.5,
            "socket_timeout": 2,
            "retry": Retry(NoBackoff(), 1),
        },
    }
}

# Segurança de transporte: ligada sempre que não for depuração local.
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG

REST_FRAMEWORK = {
    # Token da sessão do aplicativo (ADR-023) e sessão do site no servidor (ADR-008). O token vem primeiro:
    # com `Authorization: Bearer`, só ele decide. A permissão padrão nega tudo: cada rota aberta declara isso
    # explicitamente.
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "acesso.http.autenticacao.AutenticacaoPorToken",
        "kernel.http.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "EXCEPTION_HANDLER": "kernel.errors.exception_handler",
    "COERCE_DECIMAL_TO_STRING": True,
    # A API só fala JSON; o cliente de teste do DRF segue o mesmo padrão.
    "TEST_REQUEST_DEFAULT_FORMAT": "json",
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Club Manager API",
    "DESCRIPTION": "API única do Club Manager, usada pelo site e, depois, pelo aplicativo.",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    # Os arquivos da página de documentação vêm da própria imagem, não de uma CDN.
    "SWAGGER_UI_DIST": "SIDECAR",
    "SWAGGER_UI_FAVICON_HREF": "SIDECAR",
    "SCHEMA_PATH_PREFIX": "/api/v1",
    # Contrato versionado em backend/openapi.yaml (ADR-025): JSON Schema puro, e componentes de entrada
    # (`...Request`) separados dos de saída, para o app gerar tipos sem confundir os dois.
    "OAS_VERSION": "3.1.0",
    "COMPONENT_SPLIT_REQUEST": True,
    # Nomes de enum que colidiam entre componentes (o gerador desempataria com um número).
    "ENUM_NAME_OVERRIDES": {
        "TipoDeChavePixEnum": "financeiro.domain.pix.TipoChavePix",
        # A plataforma da sessão do aplicativo e a do aparelho de push têm escolhas diferentes.
        "PlataformaEnum": "acesso.models.Plataforma",
        "PlataformaDoAparelhoDePushEnum": "notificacoes.models.Plataforma",
    },
    # O primeiro é o padrão do drf-spectacular; o segundo declara o envelope e as respostas de erro.
    "POSTPROCESSING_HOOKS": [
        "drf_spectacular.hooks.postprocess_schema_enums",
        "kernel.contrato.declarar_erros",
    ],
}

# Fila e agendador (ADR-006).
CELERY_BROKER_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
CELERY_RESULT_BACKEND = None
CELERY_TASK_IGNORE_RESULT = True
CELERY_TIMEZONE = TIME_ZONE
CELERY_TASK_ACKS_LATE = True
CELERY_WORKER_PREFETCH_MULTIPLIER = 1
CELERY_WORKER_MAX_TASKS_PER_CHILD = 200
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
# Agendar com o Redis fora falha rápido: a operação já foi gravada, e quem pediu está esperando a resposta. A
# nova tentativa, imediata, cobre a conexão aberta que caiu com o Redis no ar (ele reiniciou, por exemplo).
CELERY_TASK_PUBLISH_RETRY_POLICY = {
    "max_retries": 1,
    "interval_start": 0,
    "interval_step": 0,
    "interval_max": 0,
}
# Em segundos. Sem eles, conectar ou publicar num Redis que não responde espera sem prazo.
CELERY_BROKER_TRANSPORT_OPTIONS = {"socket_connect_timeout": 0.5, "socket_timeout": 2}
# O worker é um só. Sem prioridade, a pessoa que pediu para trocar a senha esperava atrás do aviso a toda a
# diretoria. No Redis, o número menor sai antes; a tarefa que não está aqui, como a do link, vale zero.
CELERY_TASK_ROUTES = {
    "relatorios.gerar_relatorio": {"priority": 3},
    "notificacoes.enviar_email": {"priority": 6},
    "notificacoes.enviar_push": {"priority": 6},
}


def _starttls_da_url(parsed: ParseResult) -> bool:
    """`?tls=0` desliga a criptografia, só para o servidor de e-mail de desenvolvimento (Mailpit).

    Só vale em `smtp://`, e é a única opção aceita na consulta: um erro de digitação não pode virar um
    servidor sem criptografia por engano.
    """
    if not parsed.query:
        return True
    if parsed.scheme != "smtp" or parse_qs(parsed.query, keep_blank_values=True) != {"tls": ["0"]}:
        raise ImproperlyConfigured("EMAIL_URL só aceita ?tls=0 na consulta, e só em smtp://")
    return False


def _mailer_from_url(url: str) -> dict[str, object]:
    """`smtp://usuario:senha@host:porta` (STARTTLS) ou `smtps://…` (TLS direto)."""
    parsed = urlparse(url)
    if parsed.scheme not in ("smtp", "smtps"):
        raise ImproperlyConfigured("EMAIL_URL precisa ser smtp://usuario:senha@host:porta ou smtps://…")
    starttls = _starttls_da_url(parsed)
    return {
        "BACKEND": "django.core.mail.backends.smtp.EmailBackend",
        "OPTIONS": {
            "host": parsed.hostname or "",
            "port": parsed.port or (465 if parsed.scheme == "smtps" else 587),
            "username": unquote(parsed.username or ""),
            "password": unquote(parsed.password or ""),
            "use_ssl": parsed.scheme == "smtps",
            "use_tls": parsed.scheme == "smtp" and starttls,
            "timeout": 10,
        },
    }


# E-mail: SMTP genérico por variável de ambiente (AD-012). Sem EMAIL_URL, os e-mails saem no log.
MAILERS = {
    "default": _mailer_from_url(os.environ["EMAIL_URL"])
    if os.environ.get("EMAIL_URL")
    else {"BACKEND": "django.core.mail.backends.console.EmailBackend"}
}
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "Club Manager <nao-responda@localhost>")


def _conta_de_servico_do_fcm(conteudo: str) -> dict[str, Any] | None:
    """O JSON da conta de serviço do FCM, numa linha (ADR-024). Vazio: o push não está configurado.

    Conteúdo que não é uma conta de serviço completa para a subida, sem repetir nada dele na mensagem.
    """
    if not conteudo.strip():
        return None
    erro = ImproperlyConfigured(
        "FCM_CONTA_DE_SERVICO precisa ser o JSON da conta de serviço numa linha, com type, project_id, "
        "client_email e private_key"
    )
    try:
        conta = json.loads(conteudo)
    except ValueError:
        raise erro from None
    if not isinstance(conta, dict) or conta.get("type") != "service_account":
        raise erro
    if not all(conta.get(campo) for campo in ("project_id", "client_email", "private_key")):
        raise erro
    return conta


# Push pelo FCM (ADR-024). Sem a conta de serviço, o push fica dispensado e nada mais muda.
FCM_CONTA_DE_SERVICO = _conta_de_servico_do_fcm(os.environ.get("FCM_CONTA_DE_SERVICO", ""))
PROVEDOR_DE_PUSH = "notificacoes.fcm.ProvedorFcm" if FCM_CONTA_DE_SERVICO else None

CELERY_BEAT_SCHEDULE = {
    # De hora em hora: o corpo guardado pode ter dado pessoal e vence em 48 horas (ADR-030).
    "kernel.apagar_chaves_vencidas": {
        "task": "kernel.apagar_chaves_vencidas",
        "schedule": 60 * 60,
    },
    # A cada 15 minutos: retoma o e-mail e o push que a fila perdeu (ADR-006, ADR-024).
    "notificacoes.varrer_envios_pendentes": {
        "task": "notificacoes.varrer_envios_pendentes",
        "schedule": 15 * 60,
    },
    "acesso.descartar_cadastros_vencidos": {
        "task": "acesso.descartar_cadastros_vencidos",
        "schedule": 60 * 60,
    },
    # De hora em hora: vence os pedidos, repõe o aviso ao endereço antigo e apaga o que não é mais preciso.
    "acesso.arrumar_trocas_de_email": {
        "task": "acesso.arrumar_trocas_de_email",
        "schedule": 60 * 60,
    },
    # De madrugada, antes da rotina das 03h: encerra as sessões do aplicativo vencidas (técnica do A1).
    "acesso.encerrar_sessoes_vencidas": {
        "task": "acesso.encerrar_sessoes_vencidas",
        "schedule": crontab(minute=45, hour=2),
    },
    # Uma vez por dia, de manhã (adendo 1 da spec do motor, A10).
    "aprovacoes.lembrar_solicitacoes_paradas": {
        "task": "aprovacoes.lembrar_solicitacoes_paradas",
        "schedule": crontab(minute=0, hour=8),
    },
    # Três vezes de manhã: a passada que a fila perdeu não volta, e o aviso "vence hoje" só vale no dia.
    # Nenhum passo se repete.
    "financeiro.processar_rotina_diaria": {
        "task": "financeiro.processar_rotina_diaria",
        "schedule": crontab(minute=15, hour="6,9,12"),
    },
    # Depois da rotina do financeiro: cancelar pela data e os avisos de realização (spec técnica do M8).
    "eventos.processar_rotina_diaria": {
        "task": "eventos.processar_rotina_diaria",
        "schedule": crontab(minute=30, hour=6),
    },
    # De hora em hora: o pedido preso ocupa o limite de quem pediu (adendo 4 da spec de relatórios).
    "relatorios.encerrar_pedidos_presos": {
        "task": "relatorios.encerrar_pedidos_presos",
        "schedule": crontab(minute=20),
    },
    # De madrugada, fora das rotinas das 06h: expira os arquivos de relatório (D8 da spec de relatórios).
    "relatorios.processar_rotina_diaria": {
        "task": "relatorios.processar_rotina_diaria",
        "schedule": crontab(minute=0, hour=3),
    },
}

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"json": {"()": "kernel.logging.JsonFormatter"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "json"}},
    "root": {"handlers": ["console"], "level": os.environ.get("LOG_LEVEL", "INFO")},
}
