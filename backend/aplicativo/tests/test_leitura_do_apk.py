"""O que se lê de um APK já conferido: pacote, versão, código e o endereço embutido (RF-197, RN-048)."""

import struct
import zipfile
from collections.abc import Callable

import pytest

from aplicativo.domain.assinatura import Partes, conferir
from aplicativo.domain.leitura import ApkIlegivel, Identidade, ler_identidade, tem_o_endereco
from aplicativo.tests import apk


def _partes(dados: bytes) -> Partes:
    return conferir(dados, impressao=apk.chave().impressao)


def _ler(base: bytes) -> Identidade:
    dados = apk.apk(base=base)
    return ler_identidade(dados, _partes(dados))


@pytest.mark.parametrize("utf8", [True, False])
def test_le_o_pacote_a_versao_e_o_codigo_do_manifesto(utf8: bool) -> None:
    do_manifesto = apk.manifesto(codigo=41, versao="1.10.2", utf8=utf8)

    lida = _ler(apk.sem_assinatura(do_manifesto=do_manifesto))

    assert lida == Identidade(pacote="app.clubmanager", codigo=41, versao="1.10.2")


def _duas_entradas() -> bytes:
    """Dois manifestos: um leitor pegaria o primeiro, e outro, o último."""
    with pytest.warns(UserWarning, match="Duplicate name"):
        return apk.zipar(
            [
                ("AndroidManifest.xml", apk.manifesto(codigo=9), zipfile.ZIP_STORED),
                ("AndroidManifest.xml", apk.manifesto(codigo=3), zipfile.ZIP_STORED),
            ]
        )


def _outra_entrada_repetida() -> bytes:
    with pytest.warns(UserWarning, match="Duplicate name"):
        return apk.zipar(
            [("AndroidManifest.xml", apk.manifesto(), 0), ("classes.dex", b"a", 0), ("classes.dex", b"b", 0)]
        )


def _nome_diferente_no_arquivo_e_no_diretorio() -> bytes:
    base = apk.zipar([("AndroidManifest.xml", apk.manifesto(), 0)])
    return base.replace(b"AndroidManifest.xml", b"OutroManifesto_.xml", 1)


def _tamanho_diferente_no_arquivo_e_no_diretorio() -> bytes:
    base = bytearray(apk.zipar([("AndroidManifest.xml", apk.manifesto(), 0)]))
    struct.pack_into("<I", base, 18, 8)
    return bytes(base)


def _posicao_fora_dos_arquivos() -> bytes:
    base = bytearray(apk.zipar([("AndroidManifest.xml", apk.manifesto(), 0)]))
    struct.pack_into("<I", base, apk.inicio_do_diretorio(bytes(base)) + 42, 0x7FFFFFF0)
    return bytes(base)


def _contagem_errada() -> bytes:
    base = bytearray(apk.sem_assinatura())
    struct.pack_into("<HH", base, len(base) - 14, 2, 2)
    return bytes(base)


def _entrada_cifrada() -> bytes:
    base = bytearray(apk.zipar([("AndroidManifest.xml", apk.manifesto(), 0)]))
    base[apk.inicio_do_diretorio(bytes(base)) + 8] |= 1
    return bytes(base)


def _metodo_desconhecido() -> bytes:
    return apk.zipar([("AndroidManifest.xml", apk.manifesto(), zipfile.ZIP_BZIP2)])


def _manifesto_enorme() -> bytes:
    """Poucos quilobytes que virariam 3 MB na memória."""
    cheio = apk.manifesto() + b"\0" * 3_000_000
    return apk.zipar([("AndroidManifest.xml", cheio, zipfile.ZIP_DEFLATED)])


def _tamanho_mentiroso() -> bytes:
    """O diretório declara 100 bytes, e a descompressão daria muito mais."""
    cheio = apk.manifesto() + b"\0" * 3_000_000
    base = bytearray(apk.zipar([("AndroidManifest.xml", cheio, zipfile.ZIP_DEFLATED)]))
    struct.pack_into("<I", base, 22, 100)
    struct.pack_into("<I", base, apk.inicio_do_diretorio(bytes(base)) + 24, 100)
    return bytes(base)


def _compressao_estragada() -> bytes:
    base = bytearray(apk.zipar([("AndroidManifest.xml", apk.manifesto(), zipfile.ZIP_DEFLATED)]))
    base[30 + len("AndroidManifest.xml")] ^= 0xFF
    return bytes(base)


def _sem_manifesto() -> bytes:
    return apk.zipar([("classes.dex", b"a", 0)])


def _manifesto_que_e_texto() -> bytes:
    return apk.sem_assinatura(do_manifesto=b"<manifest package='app.clubmanager'/>")


def _outra_raiz() -> bytes:
    return apk.sem_assinatura(do_manifesto=apk.manifesto(raiz="outra"))


def _codigo_que_aponta_para_um_recurso() -> bytes:
    return apk.sem_assinatura(do_manifesto=apk.manifesto(codigo_por_referencia=True))


def _codigo_zero() -> bytes:
    return apk.sem_assinatura(do_manifesto=apk.manifesto(codigo=0))


def _versao_longa() -> bytes:
    return apk.sem_assinatura(do_manifesto=apk.manifesto(versao="1" * 31))


def _versao_que_quebraria_o_cabecalho() -> bytes:
    return apk.sem_assinatura(do_manifesto=apk.manifesto(versao='1.0"\r\nX: 1'))


@pytest.mark.parametrize(
    "montar",
    [
        _duas_entradas,
        _outra_entrada_repetida,
        _nome_diferente_no_arquivo_e_no_diretorio,
        _tamanho_diferente_no_arquivo_e_no_diretorio,
        _posicao_fora_dos_arquivos,
        _contagem_errada,
        _entrada_cifrada,
        _metodo_desconhecido,
        _manifesto_enorme,
        _tamanho_mentiroso,
        _compressao_estragada,
        _sem_manifesto,
        _manifesto_que_e_texto,
        _outra_raiz,
        _codigo_que_aponta_para_um_recurso,
        _codigo_zero,
        _versao_longa,
        _versao_que_quebraria_o_cabecalho,
    ],
)
def test_recusa_o_que_o_android_leria_de_outro_jeito(montar: Callable[[], bytes]) -> None:
    base = montar()

    with pytest.raises(ApkIlegivel):
        _ler(base)


def test_manifesto_cortado_ou_estragado_recusa_sem_outro_erro() -> None:
    inteiro = apk.manifesto()
    estragados = [inteiro[:corte] for corte in range(0, len(inteiro), 7)]
    for posicao in range(0, len(inteiro), 2):
        mudado = bytearray(inteiro)
        mudado[posicao] ^= 0xFF
        estragados.append(bytes(mudado))

    for estragado in estragados:
        base = apk.zipar([("AndroidManifest.xml", estragado, 0)])
        partes = Partes(apk.inicio_do_diretorio(base), apk.inicio_do_diretorio(base), len(base) - 22)
        try:
            lida = ler_identidade(base, partes)
        except ApkIlegivel:
            continue
        assert isinstance(lida.codigo, int)


@pytest.mark.parametrize("comprimido", [True, False])
def test_acha_o_endereco_no_codigo_do_app(comprimido: bool) -> None:
    dados = apk.apk(base=apk.sem_assinatura(comprimido=comprimido))

    assert tem_o_endereco(dados, _partes(dados), apk.ENDERECO)
    assert not tem_o_endereco(dados, _partes(dados), "https://outro.exemplo")


@pytest.mark.parametrize("comprimido", [True, False])
def test_acha_o_endereco_partido_entre_dois_pedacos_da_leitura(comprimido: bool) -> None:
    """A leitura é por pedaços: o texto pode começar num e acabar no outro."""
    endereco = apk.ENDERECO.encode()
    metodo = zipfile.ZIP_DEFLATED if comprimido else zipfile.ZIP_STORED
    for recuo in range(1, len(endereco)):
        codigo = b"\0" * (1024 * 1024 - recuo) + endereco + b"\0" * 10
        base = apk.zipar([("AndroidManifest.xml", apk.manifesto(), 0), (apk.CODIGO, codigo, metodo)])
        partes = Partes(apk.inicio_do_diretorio(base), apk.inicio_do_diretorio(base), len(base) - 22)
        assert tem_o_endereco(base, partes, apk.ENDERECO)


def test_sem_o_codigo_do_app_o_arquivo_e_ilegivel() -> None:
    dados = apk.apk(base=apk.zipar([("AndroidManifest.xml", apk.manifesto(), 0)]))

    with pytest.raises(ApkIlegivel):
        tem_o_endereco(dados, _partes(dados), apk.ENDERECO)


def test_codigo_do_app_grande_demais_nao_e_descompactado_inteiro() -> None:
    enorme = b"\0" * (61 * 1024 * 1024)
    base = apk.zipar([(apk.CODIGO, enorme, zipfile.ZIP_DEFLATED)])
    partes = Partes(apk.inicio_do_diretorio(base), apk.inicio_do_diretorio(base), len(base) - 22)

    with pytest.raises(ApkIlegivel):
        tem_o_endereco(base, partes, apk.ENDERECO)
