"""Lê, de um APK cuja assinatura já foi conferida, o pacote, a versão, o código e o endereço embutido.

O ZIP é lido pelo diretório, como o Android lê, e recusado se houver mais de uma leitura possível: nome
repetido, ou arquivo que diz uma coisa no diretório e outra na própria entrada.
"""

import re
import struct
import zlib
from collections.abc import Iterator
from dataclasses import dataclass

from aplicativo.domain.assinatura import Arquivo, Partes

_MB = 1024 * 1024
_MANIFESTO = "AndroidManifest.xml"
_MANIFESTO_MAXIMO = 2 * _MB
# O JavaScript do app, embutido pelo build de release.
_CODIGO_DO_APP = "assets/index.android.bundle"
_CODIGO_MAXIMO = 60 * _MB
_ENTRADAS_MAXIMAS = 20_000
_GUARDADO, _COMPRIMIDO = 0, 8
VERSAO_MAXIMA = 30
# Ela vai para a tela e para o nome do arquivo baixado.
_VERSAO = re.compile(rf"[0-9A-Za-z._+-]{{1,{VERSAO_MAXIMA}}}")


class ApkIlegivel(ValueError):
    """O arquivo não é um APK que se leia de um jeito só."""


@dataclass(frozen=True)
class Identidade:
    pacote: str
    codigo: int
    versao: str


@dataclass(frozen=True)
class _Entrada:
    metodo: int
    comprimido: int
    tamanho: int
    posicao: int


def ler_identidade(dados: Arquivo, partes: Partes) -> Identidade:
    entrada = _entrada(dados, partes, _MANIFESTO)
    manifesto = b"".join(_conteudo(dados, partes, _MANIFESTO, entrada, maximo=_MANIFESTO_MAXIMO))
    try:
        return _do_manifesto(manifesto)
    except (struct.error, IndexError, UnicodeDecodeError) as erro:
        raise ApkIlegivel("manifesto estragado") from erro


def tem_o_endereco(dados: Arquivo, partes: Partes, endereco: str) -> bool:
    """Se o código do app traz o endereço. Um arquivo de ensaio, gerado para outro servidor, não o traz."""
    entrada = _entrada(dados, partes, _CODIGO_DO_APP)
    procurado = endereco.encode()
    resto = b""
    for pedaco in _conteudo(dados, partes, _CODIGO_DO_APP, entrada, maximo=_CODIGO_MAXIMO):
        if procurado in resto + pedaco:
            return True
        resto = (resto + pedaco)[-(len(procurado) - 1) :]
    return False


# --- ZIP ----------------------------------------------------------------------------------------------------


def _entrada(dados: Arquivo, partes: Partes, nome: str) -> _Entrada:
    achada = _entradas(dados, partes).get(nome)
    if achada is None:
        raise ApkIlegivel(f"sem {nome}")
    return achada


def _entradas(dados: Arquivo, partes: Partes) -> dict[str, _Entrada]:
    (total,) = struct.unpack_from("<H", dados, partes.fim + 10)
    if total > _ENTRADAS_MAXIMAS:
        raise ApkIlegivel("arquivos demais")
    diretorio = dados[partes.diretorio : partes.fim]
    entradas: dict[str, _Entrada] = {}
    posicao = 0
    try:
        for _ in range(total):
            campos = struct.unpack_from("<4sHHHHHHIIIHHHHHII", diretorio, posicao)
            opcoes, metodo, comprimido, tamanho = campos[3], campos[4], campos[8], campos[9]
            do_nome, do_extra, do_comentario, onde = *campos[10:13], campos[16]
            nome = diretorio[posicao + 46 : posicao + 46 + do_nome].decode()
            if campos[0] != b"PK\x01\x02" or opcoes & 1 or nome in entradas:
                raise ApkIlegivel("diretório do ZIP")
            entradas[nome] = _Entrada(metodo, comprimido, tamanho, onde)
            posicao += 46 + do_nome + do_extra + do_comentario
    except (struct.error, UnicodeDecodeError) as erro:
        raise ApkIlegivel("diretório do ZIP") from erro
    if posicao != len(diretorio):
        raise ApkIlegivel("a contagem de arquivos não bate")
    return entradas


def _conteudo(
    dados: Arquivo, partes: Partes, nome: str, entrada: _Entrada, *, maximo: int
) -> Iterator[bytes]:
    if entrada.tamanho > maximo:
        raise ApkIlegivel(f"{nome} grande demais")
    inicio = _inicio_do_conteudo(dados, partes, nome, entrada)
    fim = inicio + entrada.comprimido
    if fim > partes.bloco:
        raise ApkIlegivel("arquivo fora do lugar")
    if entrada.metodo == _GUARDADO and entrada.comprimido == entrada.tamanho:
        for posicao in range(inicio, fim, _MB):
            yield dados[posicao : min(posicao + _MB, fim)]
    elif entrada.metodo == _COMPRIMIDO:
        yield from _descomprimir(dados, inicio, fim, tamanho=entrada.tamanho)
    else:
        raise ApkIlegivel("compressão desconhecida")


def _inicio_do_conteudo(dados: Arquivo, partes: Partes, nome: str, entrada: _Entrada) -> int:
    """Depois do cabeçalho da própria entrada, que precisa dizer o mesmo que o diretório."""
    if entrada.posicao + 30 > partes.bloco:
        raise ApkIlegivel("arquivo fora do lugar")
    campos = struct.unpack_from("<4sHHHHHIIIHH", dados, entrada.posicao)
    opcoes, metodo, comprimido, tamanho, do_nome, do_extra = campos[2], campos[3], *campos[7:11]
    inicio_do_nome = entrada.posicao + 30
    # Com o bit 3, os tamanhos vêm depois do conteúdo, e aqui ficam zerados.
    tamanhos = {(entrada.comprimido, entrada.tamanho)} | ({(0, 0)} if opcoes & 8 else set())
    if (
        campos[0] != b"PK\x03\x04"
        or metodo != entrada.metodo
        or (comprimido, tamanho) not in tamanhos
        or dados[inicio_do_nome : inicio_do_nome + do_nome] != nome.encode()
    ):
        raise ApkIlegivel("a entrada não bate com o diretório")
    return int(inicio_do_nome + do_nome + do_extra)


def _descomprimir(dados: Arquivo, inicio: int, fim: int, *, tamanho: int) -> Iterator[bytes]:
    """Nunca devolve mais que o tamanho declarado, que já passou pelo teto."""
    leitor = zlib.decompressobj(-zlib.MAX_WBITS)
    feito = 0
    entrada = b""
    posicao = inicio
    try:
        while not leitor.eof:
            if not entrada and posicao < fim:
                entrada = dados[posicao : min(posicao + _MB, fim)]
                posicao += len(entrada)
            pedaco = leitor.decompress(entrada, _MB)
            entrada = leitor.unconsumed_tail
            feito += len(pedaco)
            if feito > tamanho or not (pedaco or entrada or leitor.eof or posicao < fim):
                break
            yield pedaco
    except zlib.error as erro:
        raise ApkIlegivel("compressão estragada") from erro
    if not leitor.eof or feito != tamanho:
        raise ApkIlegivel("o tamanho não bate")


# --- Manifesto binário (AXML) -------------------------------------------------------------------------------

_DOS_TEXTOS, _DOS_RECURSOS, _DO_ELEMENTO = 0x0001, 0x0180, 0x0102
_EM_UTF8 = 0x100
_ATRIBUTO_DO_CODIGO = 0x0101021B
_ATRIBUTO_DA_VERSAO = 0x0101021C
_ATRIBUTO_DO_CODIGO_LONGO = 0x01010576
_TIPO_TEXTO = 0x03
_TIPOS_INTEIROS = (0x10, 0x11)


# Pelo número do recurso ou, sem ele, pelo nome: (tipo, valor, texto).
type _Atributos = dict[str | int, tuple[int, int, str]]


def _do_manifesto(xml: bytes) -> Identidade:
    """Lê só o primeiro elemento, que é o `manifest`."""
    tipo, cabecalho, tamanho = struct.unpack_from("<HHI", xml, 0)
    if tipo != 0x0003 or tamanho != len(xml):
        raise ApkIlegivel("não é um manifesto binário")
    textos: list[str] = []
    recursos: list[int] = []
    posicao = cabecalho
    while posicao < len(xml):
        tipo, cabecalho, tamanho = struct.unpack_from("<HHI", xml, posicao)
        if tamanho < 8 or posicao + tamanho > len(xml):
            raise ApkIlegivel("manifesto estragado")
        pedaco = xml[posicao : posicao + tamanho]
        if tipo == _DOS_TEXTOS:
            textos = _textos(pedaco, cabecalho)
        elif tipo == _DOS_RECURSOS:
            recursos = [valor for (valor,) in struct.iter_unpack("<I", pedaco[cabecalho:])]
        elif tipo == _DO_ELEMENTO:
            return _identidade(_atributos(pedaco, textos, recursos))
        posicao += tamanho
    raise ApkIlegivel("manifesto vazio")


def _textos(pedaco: bytes, cabecalho: int) -> list[str]:
    total, _estilos, opcoes, inicio, _ = struct.unpack_from("<IIIII", pedaco, 8)
    if total > len(pedaco) // 4:
        raise ApkIlegivel("textos demais")
    posicoes = struct.unpack_from(f"<{total}I", pedaco, cabecalho)
    ler = _texto_utf8 if opcoes & _EM_UTF8 else _texto_utf16
    return [ler(pedaco, inicio + posicao) for posicao in posicoes]


def _texto_utf8(dados: bytes, posicao: int) -> str:
    # Dois tamanhos: em letras e em bytes. Cada um ocupa um byte, ou dois se o primeiro bit estiver ligado.
    posicao += 2 if dados[posicao] & 0x80 else 1
    tamanho = dados[posicao]
    posicao += 1
    if tamanho & 0x80:
        tamanho = (tamanho & 0x7F) << 8 | dados[posicao]
        posicao += 1
    return dados[posicao : posicao + tamanho].decode()


def _texto_utf16(dados: bytes, posicao: int) -> str:
    (letras,) = struct.unpack_from("<H", dados, posicao)
    posicao += 2
    if letras & 0x8000:
        letras = (letras & 0x7FFF) << 16 | struct.unpack_from("<H", dados, posicao)[0]
        posicao += 2
    return dados[posicao : posicao + 2 * letras].decode("utf-16-le")


def _atributos(pedaco: bytes, textos: list[str], recursos: list[int]) -> _Atributos:
    # Todo índice é sem sinal: um que não exista levanta IndexError, e nunca lê do fim da lista.
    if textos[struct.unpack_from("<I", pedaco, 20)[0]] != "manifest":
        raise ApkIlegivel("a raiz não é o manifesto")
    inicio, tamanho, total = struct.unpack_from("<HHH", pedaco, 24)
    atributos: _Atributos = {}
    for indice in range(total):
        _, nome, _, _, _, tipo, valor = struct.unpack_from("<IIIHBBI", pedaco, 16 + inicio + indice * tamanho)
        chave: str | int = recursos[nome] if nome < len(recursos) else textos[nome]
        if chave in atributos:
            raise ApkIlegivel("atributo repetido")
        atributos[chave] = (tipo, valor, textos[valor] if tipo == _TIPO_TEXTO else "")
    return atributos


def _identidade(atributos: _Atributos) -> Identidade:
    nada = (0, 0, "")
    _, _, pacote = atributos.get("package", nada)
    _, _, versao = atributos.get(_ATRIBUTO_DA_VERSAO, nada)
    tipo, codigo, _ = atributos.get(_ATRIBUTO_DO_CODIGO, nada)
    # Com ele, o código que o Android compara teria 64 bits, e não o que se lê aqui.
    longo = atributos.get(_ATRIBUTO_DO_CODIGO_LONGO, nada)[1]
    if not pacote or not _VERSAO.fullmatch(versao):
        raise ApkIlegivel("sem pacote ou versão")
    if tipo not in _TIPOS_INTEIROS or not 0 < codigo < 2**31 or longo:
        raise ApkIlegivel("código da versão")
    return Identidade(pacote=pacote, codigo=codigo, versao=versao)
