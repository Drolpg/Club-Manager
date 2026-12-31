from datetime import datetime
from typing import Any

from django.utils import timezone
from drf_spectacular.utils import extend_schema_serializer
from rest_framework import serializers

from acesso import portas
from acesso.domain import autorizacao as dominio_autorizacao
from acesso.domain import cadastro as dominio_cadastro
from acesso.models import Convite, Plataforma, SessaoDoAplicativo, Situacao, Usuario
from kernel.busca import campo_de_busca


@extend_schema_serializer(component_name="AcessoAcoesGerais")
class AcoesGeraisSerializer(serializers.Serializer[Any]):
    acoes = serializers.ListField(child=serializers.CharField())


class LoginSerializer(serializers.Serializer[Any]):
    identificador = serializers.CharField(max_length=254)
    senha = serializers.CharField(max_length=128, trim_whitespace=False)


class UsuarioSerializer(serializers.Serializer[Any]):
    """O que a API mostra de um usuário. Os campos são declarados um a um; o modelo nunca sai como está."""

    id = serializers.UUIDField()
    nome = serializers.CharField()
    nome_de_usuario = serializers.CharField()
    email = serializers.EmailField()
    admin = serializers.BooleanField()
    situacao = serializers.CharField()
    tem_cargo = serializers.SerializerMethodField()

    def get_tem_cargo(self, usuario: Usuario) -> bool:
        # Quem tem cargo é `permissoes` quem diz, pela porta. A lista passa o conjunto pronto em `com_cargo`,
        # para consultar uma vez só; um usuário sozinho (a sessão) consulta a porta para ele.
        com_cargo = self.context.get("com_cargo")
        if com_cargo is None:
            com_cargo = portas.usuarios_com_cargo([usuario.id])
        return usuario.id in com_cargo


class UsuarioDoAdminSerializer(UsuarioSerializer):
    """Usuário como o admin o vê na lista e nas ações: traz papel, cargo e ações (RF-169, ADR-026)."""

    papel = serializers.SerializerMethodField()
    com_cargo = serializers.SerializerMethodField()
    anonimizado = serializers.SerializerMethodField()
    acoes = serializers.SerializerMethodField()
    verificar_ate = serializers.SerializerMethodField(
        help_text="Até quando o cadastro vale; nulo para quem não aguarda verificação."
    )

    def get_verificar_ate(self, usuario: Usuario) -> datetime | None:
        if usuario.situacao != Situacao.AGUARDANDO_VERIFICACAO:
            return None
        return dominio_cadastro.verificar_ate(usuario.criado_em)

    def get_anonimizado(self, usuario: Usuario) -> bool:
        return usuario.anonimizado_em is not None

    def get_papel(self, usuario: Usuario) -> str:
        return dominio_autorizacao.papel_do_usuario(usuario.admin)

    def get_com_cargo(self, usuario: Usuario) -> bool:
        return self.get_tem_cargo(usuario)

    def get_acoes(self, usuario: Usuario) -> list[str]:
        ator = self.context.get("ator")
        if not isinstance(ator, Usuario):
            return []
        return list(
            dominio_autorizacao.acoes_do_usuario(
                situacao=usuario.situacao,
                alvo_admin=usuario.admin,
                e_o_proprio=usuario.id == ator.id,
                ator_ativo=ator.is_active,
                ator_admin=ator.admin,
                anonimizado=usuario.anonimizado_em is not None,
                cadastro_vencido=dominio_cadastro.cadastro_vencido(
                    agora=timezone.now(), criado_em=usuario.criado_em
                ),
            )
        )


class ConsultaDeUsuariosSerializer(serializers.Serializer[Any]):
    situacao = serializers.ChoiceField(choices=Situacao.choices, required=False)
    busca = campo_de_busca()


class _SoOsCamposSerializer(serializers.Serializer[Any]):
    """Recusa qualquer chave que não seja um dos campos."""

    def to_internal_value(self, data: Any) -> dict[str, Any]:
        estranhas = sorted(set(data) - set(self.fields)) if hasattr(data, "keys") else []
        if estranhas:
            raise serializers.ValidationError({chave: ["Campo não aceito."] for chave in estranhas})
        return super().to_internal_value(data)  # type: ignore[no-any-return]


class TelefoneSerializer(_SoOsCamposSerializer):
    """Só `telefone`: qualquer outra chave é recusada, para ninguém mudar nome ou e-mail por esta rota."""

    telefone = serializers.CharField(allow_blank=True, trim_whitespace=False, max_length=100)


class NomeDoUsuarioSerializer(_SoOsCamposSerializer):
    """Só o nome: o nome de usuário e o e-mail não mudam por esta rota."""

    nome = serializers.CharField(max_length=120)


class AnonimizacaoSerializer(_SoOsCamposSerializer):
    """A data do pedido e a confirmação. Sem campo de texto livre, para ninguém escrever o nome da pessoa."""

    pedido_em = serializers.DateField(help_text="Quando a pessoa pediu. Até hoje.")
    nome_de_usuario = serializers.CharField(
        max_length=30, help_text="O nome de usuário da conta, digitado para confirmar."
    )
    senha = serializers.CharField(
        max_length=128, trim_whitespace=False, help_text="A senha de quem está anonimizando."
    )


class PedidoDeTrocaDeEmailSerializer(_SoOsCamposSerializer):
    """Só o endereço novo. O formato é conferido no serviço, que vale também para o comando do servidor."""

    email = serializers.CharField(max_length=254)


class LinkDaTrocaDeEmailSerializer(_SoOsCamposSerializer):
    """O token do link recebido no endereço novo."""

    token = serializers.CharField(max_length=200)


class ConfirmacaoDaTrocaDeEmailSerializer(LinkDaTrocaDeEmailSerializer):
    """O token e a senha da conta, que só o pedido feito no servidor dispensa."""

    senha = serializers.CharField(
        max_length=128, trim_whitespace=False, required=False, allow_blank=True, default=""
    )


class TrocaDeEmailEmAbertoSerializer(serializers.Serializer[Any]):
    """O que a tela mostra a quem tem o link, antes da senha: nada sobre a conta."""

    exige_senha = serializers.BooleanField()
    email_novo = serializers.EmailField(help_text="O endereço que a conta vai passar a usar.")


@extend_schema_serializer(component_name="AcessoAtor")
class _AtorSerializer(serializers.Serializer[Any]):
    id = serializers.UUIDField()
    nome = serializers.CharField()


@extend_schema_serializer(component_name="AcessoHistorico")
class HistoricoSerializer(serializers.Serializer[Any]):
    """Uma ação do histórico de um item. `ator` é nulo para ações do sistema."""

    acao = serializers.CharField()
    ator = _AtorSerializer(allow_null=True)
    justificativa = serializers.CharField(allow_blank=True)
    criado_em = serializers.DateTimeField()


class SessaoSerializer(serializers.Serializer[Any]):
    usuario = UsuarioSerializer(allow_null=True)


class TokenSerializer(serializers.Serializer[Any]):
    token = serializers.CharField(max_length=200)


class _QuemGerouSerializer(serializers.Serializer[Usuario]):
    id = serializers.UUIDField()
    nome = serializers.CharField()


class ConviteSerializer(serializers.Serializer[Any]):
    """Um convite, sem o link: o token só existe na resposta de gerar ou regenerar."""

    id = serializers.UUIDField()
    situacao = serializers.SerializerMethodField()
    gerado_por = _QuemGerouSerializer()
    gerado_em = serializers.DateTimeField()
    expira_em = serializers.DateTimeField()
    usado_em = serializers.DateTimeField(allow_null=True)
    revogado_em = serializers.DateTimeField(allow_null=True)
    acoes = serializers.SerializerMethodField()

    def _agora(self) -> datetime:
        agora = self.context.get("agora")
        return agora if isinstance(agora, datetime) else timezone.now()

    def get_situacao(self, convite: Convite) -> str:
        return convite.situacao(self._agora()).value

    def get_acoes(self, convite: Convite) -> list[str]:
        return list(dominio_autorizacao.acoes_do_convite(convite.situacao(self._agora())))


class ConviteGeradoSerializer(ConviteSerializer):
    link = serializers.CharField(help_text="Mostrado uma única vez. Envie ao convidado por fora.")


class CadastroSerializer(serializers.Serializer[Any]):
    """Dados do cadastro pelo convite. Campos fora desta lista são ignorados; o sistema não pede CPF."""

    token = serializers.CharField(max_length=200)
    nome = serializers.CharField(max_length=120)
    nome_de_usuario = serializers.CharField(max_length=30)
    telefone = serializers.CharField(max_length=30, allow_blank=True, default="")
    email = serializers.CharField(max_length=254)
    senha = serializers.CharField(max_length=128, trim_whitespace=False)


class SituacaoSerializer(serializers.Serializer[Any]):
    situacao = serializers.CharField()


class IdentificadorSerializer(serializers.Serializer[Any]):
    identificador = serializers.CharField(max_length=254)


class EmailSerializer(serializers.Serializer[Any]):
    email = serializers.CharField(max_length=254)


class RedefinirSenhaSerializer(serializers.Serializer[Any]):
    token = serializers.CharField(max_length=300)
    senha = serializers.CharField(max_length=128, trim_whitespace=False)


class CredencialGoogleSerializer(serializers.Serializer[Any]):
    credencial = serializers.CharField(max_length=4096)


class CadastroGoogleSerializer(serializers.Serializer[Any]):
    """Cadastro pelo convite com o Google. O e-mail não é pedido: é sempre o que o Google confirmou."""

    token = serializers.CharField(max_length=200)
    credencial = serializers.CharField(max_length=4096)
    nome = serializers.CharField(max_length=120)
    nome_de_usuario = serializers.CharField(max_length=30)
    telefone = serializers.CharField(max_length=30, allow_blank=True, default="")
    senha = serializers.CharField(max_length=128, trim_whitespace=False)


class ConfiguracaoSerializer(serializers.Serializer[Any]):
    google_client_id = serializers.CharField(allow_null=True)


# Sessão do aplicativo (ADR-023).


class AparelhoSerializer(serializers.Serializer[Any]):
    """O aparelho do app: o ID de instalação, a plataforma e o modelo (nunca o nome dado pelo dono)."""

    instalacao_id = serializers.UUIDField()
    plataforma = serializers.ChoiceField(choices=Plataforma.choices)
    modelo = serializers.CharField(max_length=80)

    def validate_modelo(self, modelo: str) -> str:
        if any(not caractere.isprintable() for caractere in modelo):
            raise serializers.ValidationError("Informe o modelo sem caracteres de controle.")
        return modelo


class LoginDoAppSerializer(LoginSerializer):
    aparelho = AparelhoSerializer()


class CredencialGoogleDoAppSerializer(CredencialGoogleSerializer):
    aparelho = AparelhoSerializer()


class CadastroGoogleDoAppSerializer(CadastroGoogleSerializer):
    aparelho = AparelhoSerializer()


class SessaoDoAplicativoSerializer(serializers.Serializer[Any]):
    """Uma sessão do aplicativo como o dono e o admin a veem: nunca o token, o hash nem a instalação."""

    id = serializers.UUIDField()
    plataforma = serializers.CharField()
    modelo = serializers.CharField()
    criada_em = serializers.DateTimeField()
    ultimo_uso_em = serializers.DateTimeField()
    atual = serializers.SerializerMethodField()

    def get_atual(self, sessao: SessaoDoAplicativo) -> bool:
        return bool(sessao.id == self.context.get("atual_id"))


class LoginDoAppRespostaSerializer(serializers.Serializer[Any]):
    token_de_acesso = serializers.CharField(
        help_text="Mostrado uma única vez. O app o guarda no armazenamento seguro."
    )
    sessao = SessaoDoAplicativoSerializer()
    usuario = UsuarioSerializer()


class SessaoAtualDoAppSerializer(serializers.Serializer[Any]):
    usuario = UsuarioSerializer()
    sessao = SessaoDoAplicativoSerializer()


class EncerradasSerializer(serializers.Serializer[Any]):
    encerradas = serializers.IntegerField()
