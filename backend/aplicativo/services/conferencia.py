"""Confere um APK na ordem que importa: primeiro a assinatura, e só então o conteúdo (ADR-035)."""

from aplicativo.domain.assinatura import Arquivo, AssinaturaInvalida, conferir
from aplicativo.domain.leitura import ApkIlegivel, Identidade, ler_identidade, tem_o_endereco
from aplicativo.erros import erro

PACOTE = "app.clubmanager"


def conferir_apk(dados: Arquivo, *, impressao: str, endereco: str) -> Identidade:
    """O pacote, a versão e o código do APK assinado pelo clube para este endereço, ou o erro de negócio."""
    try:
        partes = conferir(dados, impressao=impressao)
    except AssinaturaInvalida as recusa:
        raise erro("ASSINATURA_DO_APLICATIVO_INVALIDA") from recusa
    try:
        identidade = ler_identidade(dados, partes)
        do_endereco = tem_o_endereco(dados, partes, endereco)
    except ApkIlegivel as recusa:
        raise erro("APLICATIVO_INVALIDO") from recusa
    if identidade.pacote != PACOTE:
        raise erro("APLICATIVO_INVALIDO")
    if not do_endereco:
        raise erro("APLICATIVO_DE_OUTRO_ENDERECO")
    return identidade
