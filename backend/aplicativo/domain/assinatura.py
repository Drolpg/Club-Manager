"""Confere a assinatura v2 (e a v3, se houver) de um APK, na forma que o Android confere (ADR-035).

https://source.android.com/docs/security/apksigning/v2

O bloco de assinatura fica entre os arquivos e o diretório do ZIP. A assinatura cobre o resto do arquivo,
então nada é descompactado nem lido do conteúdo antes de ela valer. O bloco em si não é coberto: por isso só
passam os tipos conhecidos, e tudo o que se lê dele é conferido contra a chave do clube.
"""

import hashlib
import struct
from collections.abc import Iterator
from dataclasses import dataclass
from itertools import chain
from mmap import mmap

from cryptography import x509
from cryptography.exceptions import InvalidSignature, UnsupportedAlgorithm
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa

type Arquivo = bytes | mmap

_MAGICO = b"APK Sig Block 42"
_V2 = 0x7109871A
_V3 = 0xF05368C0
_ENCHIMENTO = 0x42726577
# A lista de dependências que o gerador do Android anexa, cifrada para a loja. Ninguém a lê aqui.
_DEPENDENCIAS = 0x504B4453
_CONHECIDOS = frozenset({_V2, _V3, _ENCHIMENTO, _DEPENDENCIAS})
# RSASSA-PKCS1-v1_5 com SHA-256: o que o gerador usa com a chave RSA de 2048 bits do clube.
_RSA_SHA256 = 0x0103

_PEDACO = 1024 * 1024
_BLOCO_MAXIMO = 8 * _PEDACO
_TAMANHO_DO_FIM = 22


class AssinaturaInvalida(ValueError):
    """O arquivo não tem uma assinatura válida, feita com a chave esperada, sobre o conteúdo inteiro."""


@dataclass(frozen=True)
class Partes:
    """Onde começam o bloco de assinatura, o diretório do ZIP e o registro do fim."""

    bloco: int
    diretorio: int
    fim: int


def conferir(dados: Arquivo, *, impressao: str) -> Partes:
    """Levanta `AssinaturaInvalida` ou devolve as partes. `impressao` é o SHA-256 do certificado, em hexa."""
    try:
        partes, pares = _separar(dados)
        if _V2 not in pares:
            raise AssinaturaInvalida("sem assinatura v2")
        resumo = _resumo(dados, partes)
        # Do Android 9 em diante, a v3 é lida antes: ela não pode dizer outra coisa.
        for versao in (_V2, _V3):
            if versao in pares:
                _conferir_assinante(pares[versao], versao=versao, resumo=resumo, impressao=impressao)
    except (struct.error, UnsupportedAlgorithm) as erro:
        raise AssinaturaInvalida("bloco de assinatura ilegível") from erro
    return partes


def _separar(dados: Arquivo) -> tuple[Partes, dict[int, bytes]]:
    fim = len(dados) - _TAMANHO_DO_FIM
    # Sem comentário no fim: um ZIP comum aceitaria ali bytes que ninguém confere.
    if fim < 0 or dados[fim : fim + 4] != b"PK\x05\x06" or dados[fim + 20 : fim + 22] != b"\0\0":
        raise AssinaturaInvalida("fim do ZIP")
    tamanho, diretorio = struct.unpack_from("<II", dados, fim + 12)
    if diretorio + tamanho != fim or diretorio < 32:
        raise AssinaturaInvalida("diretório do ZIP")
    if dados[diretorio - 16 : diretorio] != _MAGICO:
        raise AssinaturaInvalida("sem bloco de assinatura")
    (do_bloco,) = struct.unpack_from("<Q", dados, diretorio - 24)
    bloco = diretorio - do_bloco - 8
    if not 24 <= do_bloco <= _BLOCO_MAXIMO or bloco < 0:
        raise AssinaturaInvalida("tamanho do bloco")
    if struct.unpack_from("<Q", dados, bloco)[0] != do_bloco:
        raise AssinaturaInvalida("os dois tamanhos do bloco diferem")
    return Partes(bloco, diretorio, fim), _pares(dados[bloco + 8 : diretorio - 24])


def _pares(corpo: bytes) -> dict[int, bytes]:
    pares: dict[int, bytes] = {}
    posicao = 0
    while posicao < len(corpo):
        tamanho, tipo = struct.unpack_from("<QI", corpo, posicao)
        fim = posicao + 8 + tamanho
        if tamanho < 4 or fim > len(corpo) or tipo in pares or tipo not in _CONHECIDOS:
            raise AssinaturaInvalida("conteúdo do bloco")
        pares[tipo] = corpo[posicao + 12 : fim]
        posicao = fim
    if any(pares.get(_ENCHIMENTO, b"")):
        raise AssinaturaInvalida("enchimento com conteúdo")
    return pares


def _resumo(dados: Arquivo, partes: Partes) -> bytes:
    """O SHA-256 dos pedaços de 1 MB, sem o bloco e com o fim do ZIP como era antes de o bloco entrar."""
    fim = bytearray(dados[partes.fim :])
    struct.pack_into("<I", fim, 16, partes.bloco)
    resumos = [
        hashlib.sha256(b"\xa5" + struct.pack("<I", len(pedaco)) + pedaco).digest()
        for pedaco in chain(
            _pedacos(dados, 0, partes.bloco),
            _pedacos(dados, partes.diretorio, partes.fim),
            [bytes(fim)],
        )
    ]
    return hashlib.sha256(b"\x5a" + struct.pack("<I", len(resumos)) + b"".join(resumos)).digest()


def _pedacos(dados: Arquivo, inicio: int, fim: int) -> Iterator[bytes]:
    for posicao in range(inicio, fim, _PEDACO):
        yield dados[posicao : min(posicao + _PEDACO, fim)]


class _Leitor:
    """Lê, em ordem, campos que começam pelo próprio tamanho. Passar do fim recusa o arquivo."""

    def __init__(self, dados: bytes) -> None:
        self._dados = dados
        self._posicao = 0

    @property
    def acabou(self) -> bool:
        return self._posicao == len(self._dados)

    def numero(self) -> int:
        (valor,) = struct.unpack_from("<I", self._dados, self._posicao)
        self._posicao += 4
        return int(valor)

    def campo(self) -> bytes:
        tamanho = self.numero()
        fim = self._posicao + tamanho
        if fim > len(self._dados):
            raise AssinaturaInvalida("tamanho de campo")
        valor = self._dados[self._posicao : fim]
        self._posicao = fim
        return valor

    def unico(self) -> bytes:
        """O único item de uma lista: um só assinante, um só certificado, um só algoritmo."""
        lista = _Leitor(self.campo())
        item = lista.campo()
        if not lista.acabou:
            raise AssinaturaInvalida("esperava um item só")
        return item


def _do_algoritmo(item: bytes) -> bytes:
    leitor = _Leitor(item)
    if leitor.numero() != _RSA_SHA256:
        raise AssinaturaInvalida("algoritmo de assinatura")
    return leitor.campo()


def _conferir_assinante(valor: bytes, *, versao: int, resumo: bytes, impressao: str) -> None:
    leitor = _Leitor(_Leitor(valor).unico())
    assinados = leitor.campo()
    if versao == _V3:
        # A menor e a maior versão do Android a que ela vale. Repetidas dentro da parte assinada.
        leitor.numero()
        leitor.numero()
    assinatura = _do_algoritmo(leitor.unico())
    publica = leitor.campo()

    dentro = _Leitor(assinados)
    resumo_assinado = _do_algoritmo(dentro.unico())
    certificado = dentro.unico()

    if hashlib.sha256(certificado).hexdigest() != impressao:
        raise AssinaturaInvalida("certificado de outra chave")
    # A partir daqui o certificado é o do clube, byte por byte: a chave que vale é a dele, e não a do bloco.
    chave = x509.load_der_x509_certificate(certificado).public_key()
    do_certificado = chave.public_bytes(
        serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    if not isinstance(chave, rsa.RSAPublicKey) or publica != do_certificado:
        raise AssinaturaInvalida("chave pública")
    try:
        chave.verify(assinatura, assinados, padding.PKCS1v15(), hashes.SHA256())
    except InvalidSignature as erro:
        raise AssinaturaInvalida("assinatura") from erro
    if resumo_assinado != resumo:
        raise AssinaturaInvalida("conteúdo mudado depois de assinado")
