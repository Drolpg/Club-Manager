"""A assinatura do APK vale para o arquivo inteiro e é da chave esperada (RN-048)."""

import struct
from collections.abc import Callable

import pytest

from aplicativo.domain.assinatura import AssinaturaInvalida, conferir
from aplicativo.tests import apk

ESPERADA = apk.chave().impressao


def _conferir(dados: bytes) -> None:
    conferir(dados, impressao=ESPERADA)


@pytest.mark.parametrize("com_v3", [True, False])
def test_aceita_o_que_a_chave_do_clube_assinou(com_v3: bool) -> None:
    dados = apk.apk(com_v3=com_v3)

    partes = conferir(dados, impressao=ESPERADA)

    assert dados[partes.diretorio : partes.diretorio + 4] == b"PK\x01\x02"
    assert dados[partes.fim : partes.fim + 4] == b"PK\x05\x06"
    assert dados[partes.bloco + 8 :].startswith(struct.pack("<Q", 4 + len(_valor_v2(dados))))


def _valor_v2(dados: bytes) -> bytes:
    posicao = dados.index(struct.pack("<I", apk.V2))
    tamanho = struct.unpack_from("<Q", dados, posicao - 8)[0]
    return dados[posicao + 4 : posicao - 8 + 8 + tamanho]


def test_arquivo_maior_que_um_pedaco_de_1_mb() -> None:
    grande = apk.zipar([("AndroidManifest.xml", apk.manifesto(), 0), ("grande", b"x" * 2_500_000, 0)])

    _conferir(apk.apk(base=grande))


def test_um_byte_mudado_em_qualquer_parte_recusa() -> None:
    dados = apk.apk()
    diretorio = apk.inicio_do_diretorio(dados)

    for posicao in (0, 60, diretorio + 20, len(dados) - 12):
        mudado = bytearray(dados)
        mudado[posicao] ^= 1
        with pytest.raises(AssinaturaInvalida):
            _conferir(bytes(mudado))


def _outra_chave() -> bytes:
    return apk.apk(apk.chave("outra"))


def _sem_assinatura() -> bytes:
    return apk.sem_assinatura()


def _so_v3() -> bytes:
    dados = apk.sem_assinatura()
    return apk.encaixar(dados, apk.bloco([(apk.V3, apk.valor(apk.assinante(dados, apk.chave(), v3=True)))]))


def _v3_de_outra_chave() -> bytes:
    """A assinatura v2 é do clube, mas o Android 9 em diante olharia primeiro a v3."""
    dados = apk.sem_assinatura()
    v2 = apk.valor(apk.assinante(dados, apk.chave()))
    v3 = apk.valor(apk.assinante(dados, apk.chave("outra"), v3=True))
    return apk.encaixar(dados, apk.bloco([(apk.V2, v2), (apk.V3, v3)]))


def _dois_assinantes() -> bytes:
    dados = apk.sem_assinatura()
    duas = apk.valor(apk.assinante(dados, apk.chave()), apk.assinante(dados, apk.chave("outra")))
    return apk.encaixar(dados, apk.bloco([(apk.V2, duas)]))


def _v2_repetida() -> bytes:
    dados = apk.sem_assinatura()
    v2 = apk.valor(apk.assinante(dados, apk.chave()))
    return apk.encaixar(dados, apk.bloco([(apk.V2, v2), (apk.V2, v2)]))


def _dois_blocos() -> bytes:
    return apk.encaixar(apk.apk(), apk.bloco([(apk.ENCHIMENTO, b"\0" * 8)]))


def _bloco_do_clube_depois_de_outro() -> bytes:
    """Dois blocos inteiros, cada um com a sua assinatura do mesmo conteúdo."""
    return apk.encaixar(apk.apk(apk.chave("outra")), apk.bloco([(apk.V2, _valor_v2(apk.apk()))]))


def _bytes_no_fim() -> bytes:
    return apk.apk() + b"a mais"


def _comentario_no_fim() -> bytes:
    dados = apk.apk()
    return dados[:-2] + struct.pack("<H", 6) + b"a mais"


def _bytes_antes_do_bloco() -> bytes:
    dados = apk.apk()
    bloco = apk.inicio_do_diretorio(apk.sem_assinatura())
    diretorio = apk.inicio_do_diretorio(dados) + 6
    return dados[:bloco] + b"a mais" + dados[bloco:-6] + struct.pack("<I", diretorio) + dados[-2:]


def _bytes_entre_o_bloco_e_o_diretorio() -> bytes:
    dados = apk.apk()
    diretorio = apk.inicio_do_diretorio(dados)
    novo = struct.pack("<I", diretorio + 6)
    return dados[:diretorio] + b"a mais" + dados[diretorio:-6] + novo + dados[-2:]


def _bytes_entre_o_diretorio_e_o_fim() -> bytes:
    dados = apk.apk()
    return dados[:-22] + b"a mais" + dados[-22:]


def _bytes_antes_de_tudo() -> bytes:
    dados = apk.apk()
    return b"a mais" + dados[:-6] + struct.pack("<I", apk.inicio_do_diretorio(dados) + 6) + dados[-2:]


def _bloco_de_tipo_desconhecido() -> bytes:
    dados = apk.sem_assinatura()
    v2 = apk.valor(apk.assinante(dados, apk.chave()))
    return apk.encaixar(dados, apk.bloco([(apk.V2, v2), (apk.V31, b"rotacao de chave")]))


def _enchimento_com_conteudo() -> bytes:
    dados = apk.sem_assinatura()
    v2 = apk.valor(apk.assinante(dados, apk.chave()))
    return apk.encaixar(dados, apk.bloco([(apk.V2, v2), (apk.ENCHIMENTO, b"escondido")]))


def _algoritmo_fraco() -> bytes:
    dados = apk.sem_assinatura()
    outro = apk.valor(apk.assinante(dados, apk.chave(), algoritmo=0x0301))
    return apk.encaixar(dados, apk.bloco([(apk.V2, outro)]))


def _certificado_do_clube_na_assinatura_de_outro() -> bytes:
    """O certificado é público: qualquer um o copia para dentro de outro arquivo."""
    falsa = apk.Chave(apk.chave("outra").privada, apk.chave().certificado)
    return apk.apk(falsa)


def _chave_publica_do_clube_com_assinatura_de_outro() -> bytes:
    dados = _certificado_do_clube_na_assinatura_de_outro()
    return dados.replace(apk.chave("outra").publica, apk.chave().publica)


@pytest.mark.parametrize(
    "montar",
    [
        _outra_chave,
        _sem_assinatura,
        _so_v3,
        _v3_de_outra_chave,
        _dois_assinantes,
        _v2_repetida,
        _dois_blocos,
        _bloco_do_clube_depois_de_outro,
        _bytes_no_fim,
        _comentario_no_fim,
        _bytes_antes_do_bloco,
        _bytes_entre_o_bloco_e_o_diretorio,
        _bytes_entre_o_diretorio_e_o_fim,
        _bytes_antes_de_tudo,
        _bloco_de_tipo_desconhecido,
        _enchimento_com_conteudo,
        _algoritmo_fraco,
        _certificado_do_clube_na_assinatura_de_outro,
        _chave_publica_do_clube_com_assinatura_de_outro,
    ],
)
def test_recusa(montar: Callable[[], bytes]) -> None:
    with pytest.raises(AssinaturaInvalida):
        _conferir(montar())


def test_arquivo_cortado_em_qualquer_ponto_ou_que_nao_e_zip_recusa_sem_outro_erro() -> None:
    dados = apk.apk()
    ruins = [b"", b"PK", b"%PDF-1.4 " * 50, *(dados[:corte] for corte in range(0, len(dados), 97))]

    for ruim in ruins:
        with pytest.raises(AssinaturaInvalida):
            _conferir(ruim)


def test_bloco_com_qualquer_byte_estragado_nunca_derruba_a_conferencia() -> None:
    """O bloco não é coberto pela assinatura: cada tamanho dele pode ter sido escrito por outra pessoa."""
    dados = apk.apk(com_v3=False)
    inicio = apk.inicio_do_diretorio(apk.sem_assinatura())
    fim = apk.inicio_do_diretorio(dados)

    for posicao in range(inicio, fim, 3):
        mudado = bytearray(dados)
        mudado[posicao] ^= 0xFF
        try:
            _conferir(bytes(mudado))
        except AssinaturaInvalida:
            continue
        # Só os dados do gerador podem mudar: ninguém os lê.
        assert b"dados do gerador" in dados[posicao - 16 : posicao + 16]
