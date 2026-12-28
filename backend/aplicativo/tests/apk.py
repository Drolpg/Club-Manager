"""Monta e assina APKs pequenos, para os testes não levarem ao repositório o aplicativo de ninguém.

O formato é o do Android: ZIP, manifesto binário (AXML) e bloco de assinatura v2 ou v3 entre os arquivos e o
diretório do ZIP. A chave é sorteada em cada execução.
"""

import datetime
import functools
import hashlib
import struct
import zipfile
from dataclasses import dataclass
from io import BytesIO

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.x509.oid import NameOID

V2 = 0x7109871A
V3 = 0xF05368C0
V31 = 0x1B93AD61
DEPENDENCIAS = 0x504B4453
ENCHIMENTO = 0x42726577
RSA_SHA256 = 0x0103

PACOTE = "app.clubmanager"
ENDERECO = "https://clube.exemplo"
CODIGO = "assets/index.android.bundle"
_MB = 1024 * 1024


@dataclass(frozen=True)
class Chave:
    privada: rsa.RSAPrivateKey
    certificado: bytes

    @property
    def publica(self) -> bytes:
        return self.privada.public_key().public_bytes(
            serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo
        )

    @property
    def impressao(self) -> str:
        return hashlib.sha256(self.certificado).hexdigest()


@functools.cache
def chave(nome: str = "clube") -> Chave:
    privada = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    quem = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, nome)])
    inicio = datetime.datetime(2026, 1, 1, tzinfo=datetime.UTC)
    certificado = (
        x509.CertificateBuilder()
        .subject_name(quem)
        .issuer_name(quem)
        .public_key(privada.public_key())
        .serial_number(1)
        .not_valid_before(inicio)
        .not_valid_after(inicio + datetime.timedelta(days=10_000))
        .sign(privada, hashes.SHA256())
    )
    return Chave(privada, certificado.public_bytes(serialization.Encoding.DER))


# --- Manifesto binário --------------------------------------------------------------------------------------

_ID_DO_CODIGO = 0x0101021B
_ID_DA_VERSAO = 0x0101021C
_TEXTO, _INTEIRO, _REFERENCIA = 0x03, 0x10, 0x01


def _pedaco(tipo: int, cabecalho: bytes, corpo: bytes) -> bytes:
    return struct.pack("<HHI", tipo, 8 + len(cabecalho), 8 + len(cabecalho) + len(corpo)) + cabecalho + corpo


def _textos(textos: list[str], *, utf8: bool) -> bytes:
    posicoes, dados = [], b""
    for texto in textos:
        posicoes.append(len(dados))
        if utf8:
            em_bytes = texto.encode()
            dados += bytes([len(texto), len(em_bytes)]) + em_bytes + b"\0"
        else:
            dados += struct.pack("<H", len(texto)) + texto.encode("utf-16-le") + b"\0\0"
    dados += b"\0" * (-len(dados) % 4)
    inicio = 28 + 4 * len(textos)
    cabecalho = struct.pack("<IIIII", len(textos), 0, 256 if utf8 else 0, inicio, 0)
    return _pedaco(0x0001, cabecalho, struct.pack(f"<{len(textos)}I", *posicoes) + dados)


def manifesto(
    *,
    pacote: str = PACOTE,
    codigo: int = 3,
    versao: str = "1.2.0",
    utf8: bool = False,
    raiz: str = "manifest",
    codigo_por_referencia: bool = False,
) -> bytes:
    # Os dois primeiros nomes são os que o mapa de recursos descreve, como o aapt2 os ordena.
    textos = ["versionCode", "versionName", "package", raiz, pacote, versao]
    nada = 0xFFFFFFFF
    atributos = [
        (0, nada, _REFERENCIA if codigo_por_referencia else _INTEIRO, codigo),
        (1, 5, _TEXTO, 5),
        (2, 4, _TEXTO, 4),
    ]
    corpo = struct.pack("<II", nada, 3) + struct.pack("<HHHHHH", 20, 20, len(atributos), 0, 0, 0)
    for nome, bruto, tipo, valor in atributos:
        corpo += struct.pack("<IIIHBBI", nada, nome, bruto, 8, 0, tipo, valor)
    elemento = _pedaco(0x0102, struct.pack("<II", 1, nada), corpo)
    recursos = _pedaco(0x0180, b"", struct.pack("<II", _ID_DO_CODIGO, _ID_DA_VERSAO))
    return _pedaco(0x0003, b"", _textos(textos, utf8=utf8) + recursos + elemento)


# --- ZIP ----------------------------------------------------------------------------------------------------


def zipar(partes: list[tuple[str, bytes, int]]) -> bytes:
    pacote = BytesIO()
    with zipfile.ZipFile(pacote, "w") as arquivo:
        for nome, conteudo, metodo in partes:
            arquivo.writestr(zipfile.ZipInfo(nome), conteudo, metodo)
    return pacote.getvalue()


def sem_assinatura(
    *, do_manifesto: bytes | None = None, endereco: str = ENDERECO, comprimido: bool = False
) -> bytes:
    metodo = zipfile.ZIP_DEFLATED if comprimido else zipfile.ZIP_STORED
    return zipar(
        [
            ("AndroidManifest.xml", do_manifesto or manifesto(), zipfile.ZIP_DEFLATED),
            ("classes.dex", b"codigo nativo" * 100, zipfile.ZIP_STORED),
            (CODIGO, b"antes" + endereco.encode() + b"depois", metodo),
        ]
    )


# --- Assinatura ---------------------------------------------------------------------------------------------


def _com_tamanho(*partes: bytes) -> bytes:
    return b"".join(struct.pack("<I", len(parte)) + parte for parte in partes)


def inicio_do_diretorio(dados: bytes) -> int:
    inicio: int = struct.unpack_from("<I", dados, len(dados) - 6)[0]
    return inicio


def _resumo(arquivos: bytes, diretorio: bytes, fim: bytes) -> bytes:
    resumos = [
        hashlib.sha256(b"\xa5" + struct.pack("<I", len(pedaco)) + pedaco).digest()
        for parte in (arquivos, diretorio, fim)
        for pedaco in (parte[p : p + _MB] for p in range(0, len(parte), _MB))
    ]
    return hashlib.sha256(b"\x5a" + struct.pack("<I", len(resumos)) + b"".join(resumos)).digest()


def assinante(dados: bytes, quem: Chave, *, v3: bool = False, algoritmo: int = RSA_SHA256) -> bytes:
    """O assinante de um APK ainda sem bloco de assinatura."""
    diretorio = inicio_do_diretorio(dados)
    fim = len(dados) - 22
    resumo = _resumo(dados[:diretorio], dados[diretorio:fim], dados[fim:])
    versoes = struct.pack("<II", 28, 0x7FFFFFFF) if v3 else b""
    assinados = (
        _com_tamanho(_com_tamanho(struct.pack("<I", algoritmo) + _com_tamanho(resumo)))
        + _com_tamanho(_com_tamanho(quem.certificado))
        + versoes
        + _com_tamanho(b"")
    )
    assinatura = quem.privada.sign(assinados, padding.PKCS1v15(), hashes.SHA256())
    return (
        _com_tamanho(assinados)
        + versoes
        + _com_tamanho(_com_tamanho(struct.pack("<I", algoritmo) + _com_tamanho(assinatura)))
        + _com_tamanho(quem.publica)
    )


def valor(*assinantes: bytes) -> bytes:
    return _com_tamanho(_com_tamanho(*assinantes))


def bloco(pares: list[tuple[int, bytes]]) -> bytes:
    corpo = b"".join(struct.pack("<QI", 4 + len(conteudo), ident) + conteudo for ident, conteudo in pares)
    tamanho = struct.pack("<Q", len(corpo) + 24)
    return tamanho + corpo + tamanho + b"APK Sig Block 42"


def encaixar(dados: bytes, do_bloco: bytes) -> bytes:
    """Põe o bloco antes do diretório e corrige, no fim do ZIP, onde o diretório começa."""
    diretorio = inicio_do_diretorio(dados)
    novo = struct.pack("<I", diretorio + len(do_bloco))
    return dados[:diretorio] + do_bloco + dados[diretorio:-6] + novo + dados[-2:]


def apk(quem: Chave | None = None, *, base: bytes | None = None, com_v3: bool = True) -> bytes:
    """Um APK do clube, assinado como o gerador do Android assina."""
    quem = quem or chave()
    dados = base or sem_assinatura()
    pares = [(V2, valor(assinante(dados, quem)))]
    if com_v3:
        pares.append((V3, valor(assinante(dados, quem, v3=True))))
    pares += [(DEPENDENCIAS, b"dados do gerador"), (ENCHIMENTO, b"\0" * 32)]
    return encaixar(dados, bloco(pares))
