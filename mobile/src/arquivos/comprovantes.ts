// Fronteira nativa de captura e escolha de comprovantes (RF-170, RNF-17, ADR-025): câmera sob demanda,
// galeria pelo Photo Picker sem permissão de armazenamento, seletor de arquivo (SAF), redução JPEG e cópia
// com nome opaco somente em Paths.cache/envios/, sem miniatura e sem log.
import * as Crypto from 'expo-crypto'
import * as DocumentPicker from 'expo-document-picker'
import { Directory, File, Paths } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'

import { arquivoSumiu } from '@/api/erros'
import { TEXTOS } from '@/textos'

import { vezDosAnexos } from './anexos'
import { eNomeGerado } from './nomeLegivel'

export { apagarEnvios } from './anexos'

export const LADO_MAXIMO_FOTO = 2000
export const QUALIDADE_JPEG = 0.8

export interface ComprovanteEscolhido {
  uri: string
  nome: string
  mime: string
}

export interface ParteDeEnvio {
  name: string
  type: string
  bytes: () => Promise<Uint8Array>
}

/**
 * Monta a parte multipart compatível com o fetch do Expo SDK 58 (name, type e bytes()). Sem o arquivo, o erro
 * é próprio: como queda de conexão, a pessoa tentaria de novo sem nunca conseguir.
 */
export function parteDoComprovante(comprovante: ComprovanteEscolhido): ParteDeEnvio {
  const arquivo = new File(comprovante.uri)
  if (!arquivo.exists) throw arquivoSumiu()
  return {
    name: comprovante.nome,
    type: comprovante.mime,
    bytes: async () => {
      try {
        return await arquivo.bytes()
      } catch {
        throw arquivoSumiu()
      }
    },
  }
}

export type ResultadoDaEscolha =
  | { tipo: 'ok'; comprovante: ComprovanteEscolhido }
  | { tipo: 'cancelado' }
  | { tipo: 'sem_permissao' }
  | { tipo: 'erro' }

export type ResultadoPendente =
  | { tipo: 'nenhum' }
  | { tipo: 'ok'; comprovante: ComprovanteEscolhido }
  | { tipo: 'erro_sistema' }
  | { tipo: 'erro_preparo' }

const pastaDeEnvios = () => new Directory(Paths.cache, 'envios')

/** Garante extensão .jpg para toda imagem convertida em JPEG, coerente com o MIME e a assinatura na API. */
export function nomeDoComprovanteJpeg(nomeOriginal?: string | null): string {
  const limpo = (nomeOriginal ?? '').trim()
  if (!limpo) return 'comprovante.jpg'
  const semExtensao = limpo.replace(/\.[^./\\]+$/, '')
  return `${semExtensao || 'comprovante'}.jpg`
}

function extensaoDoArquivo(nome: string, mime: string): string {
  if (mime === 'application/pdf') return 'pdf'
  if (mime === 'image/png') return 'png'
  if (mime === 'image/jpeg') return 'jpg'
  if (mime === 'image/webp') return 'webp'
  const match = /\.([a-z0-9]{1,8})$/i.exec(nome)
  return match?.[1]?.toLowerCase() ?? 'bin'
}

/** Apaga um arquivo temporário específico do cache privado; falhas não interrompem o fluxo. */
export function apagarArquivo(uri: string | null | undefined): void {
  if (!uri) return
  try {
    const arquivo = new File(uri)
    if (arquivo.exists) arquivo.delete()
  } catch {
    // Arquivo já removido ou fora do cache gravável.
  }
}

async function copiarParaEnvios(uriOrigem: string, extensao: string): Promise<File> {
  const destino = pastaDeEnvios()
  if (!destino.exists) destino.create()
  const copia = new File(destino, `${Crypto.randomUUID()}.${extensao}`)
  await new File(uriOrigem).copy(copia)
  return copia
}

async function prepararImagem(
  uriOrigem: string,
  largura: number,
  altura: number,
  nomeOriginal?: string | null,
): Promise<ResultadoDaEscolha> {
  let uriManipulada: string | null = null
  try {
    let imagem
    if (largura > 0 && altura > 0) {
      const contexto = ImageManipulator.manipulate(uriOrigem)
      if (Math.max(largura, altura) > LADO_MAXIMO_FOTO) {
        contexto.resize(
          largura >= altura ? { width: LADO_MAXIMO_FOTO } : { height: LADO_MAXIMO_FOTO },
        )
      }
      imagem = await contexto.renderAsync()
    } else {
      imagem = await ImageManipulator.manipulate(uriOrigem).renderAsync()
      if (Math.max(imagem.width, imagem.height) > LADO_MAXIMO_FOTO) {
        const contexto = ImageManipulator.manipulate(uriOrigem)
        contexto.resize(
          imagem.width >= imagem.height ? { width: LADO_MAXIMO_FOTO } : { height: LADO_MAXIMO_FOTO },
        )
        imagem = await contexto.renderAsync()
      }
    }
    const salvo = await imagem.saveAsync({ compress: QUALIDADE_JPEG, format: SaveFormat.JPEG })
    uriManipulada = salvo.uri
    const copia = await copiarParaEnvios(salvo.uri, 'jpg')
    return {
      tipo: 'ok',
      comprovante: {
        uri: copia.uri,
        nome: nomeDoComprovanteJpeg(nomeOriginal),
        mime: 'image/jpeg',
      },
    }
  } catch {
    return { tipo: 'erro' }
  } finally {
    if (uriManipulada && uriManipulada !== uriOrigem) apagarArquivo(uriManipulada)
    apagarArquivo(uriOrigem)
  }
}

/** Substitui nome gerado pelo aparelho na câmera por nome legível, preservando ausente e reais. */
function nomeDaFotoDaCamera(nomeOriginal?: string | null): string | null | undefined {
  if (nomeOriginal && eNomeGerado(nomeOriginal)) return TEXTOS.nomeFotoCamera
  return nomeOriginal
}

// Se a sessão acabar enquanto o arquivo é escolhido ou preparado, a cópia é apagada e nada é entregue: a
// limpeza da saída já passou por aqui (RNF-17, ADR-025).
async function soNestaSessao(escolher: () => Promise<ResultadoDaEscolha>): Promise<ResultadoDaEscolha> {
  const vez = vezDosAnexos()
  const escolha = await escolher()
  if (vez === vezDosAnexos()) return escolha
  if (escolha.tipo === 'ok') apagarArquivo(escolha.comprovante.uri)
  return { tipo: 'cancelado' }
}

async function daCamera(): Promise<ResultadoDaEscolha> {
  const permissao = await ImagePicker.requestCameraPermissionsAsync()
  if (!permissao.granted) return { tipo: 'sem_permissao' }
  const resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
  const asset = !resultado.canceled ? resultado.assets?.[0] : undefined
  if (!asset) return { tipo: 'cancelado' }
  return prepararImagem(asset.uri, asset.width, asset.height, nomeDaFotoDaCamera(asset.fileName))
}

async function daGaleria(): Promise<ResultadoDaEscolha> {
  const resultado = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
  const asset = !resultado.canceled ? resultado.assets?.[0] : undefined
  if (!asset) return { tipo: 'cancelado' }
  return prepararImagem(asset.uri, asset.width, asset.height, asset.fileName)
}

async function doSeletor(): Promise<ResultadoDaEscolha> {
  const resultado = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'],
    copyToCacheDirectory: true,
    multiple: false,
  })
  const asset = !resultado.canceled ? resultado.assets?.[0] : undefined
  if (!asset) return { tipo: 'cancelado' }
  const mime = (asset.mimeType ?? '').trim().toLowerCase()
  if (mime.startsWith('image/')) {
    return prepararImagem(asset.uri, 0, 0, asset.name)
  }
  try {
    const ext = extensaoDoArquivo(asset.name, mime)
    const copia = await copiarParaEnvios(asset.uri, ext)
    return {
      tipo: 'ok',
      comprovante: {
        uri: copia.uri,
        nome: asset.name || `comprovante.${ext}`,
        mime: mime || 'application/octet-stream',
      },
    }
  } catch {
    return { tipo: 'erro' }
  } finally {
    apagarArquivo(asset.uri)
  }
}

/** Pede a permissão de câmera só neste toque, abre a câmera do sistema e reduz a foto para JPEG. */
export const tirarFoto = () => soNestaSessao(daCamera)

/** Abre o Photo Picker do sistema sem pedir permissão de armazenamento e reduz a foto para JPEG. */
export const escolherDaGaleria = () => soNestaSessao(daGaleria)

/** Abre o seletor de arquivos do sistema: PDF vai como está; imagens passam pela redução JPEG. */
export const escolherArquivo = () => soNestaSessao(doSeletor)

/** Recupera foto pendente caso o Android tenha encerrado a atividade enquanto a câmera estava aberta. */
export async function recuperarFotoPendente(): Promise<ResultadoPendente> {
  const vez = vezDosAnexos()
  const recuperada = await daFotoPendente()
  if (vez === vezDosAnexos()) return recuperada
  if (recuperada.tipo === 'ok') apagarArquivo(recuperada.comprovante.uri)
  return { tipo: 'nenhum' }
}

async function daFotoPendente(): Promise<ResultadoPendente> {
  const bruto = await ImagePicker.getPendingResultAsync()
  const pendente = Array.isArray(bruto) ? bruto[0] : bruto
  if (!pendente) return { tipo: 'nenhum' }
  if ('code' in pendente) return { tipo: 'erro_sistema' }
  if (pendente.canceled || !pendente.assets?.[0]) return { tipo: 'nenhum' }
  const asset = pendente.assets[0]
  const preparado = await prepararImagem(
    asset.uri,
    asset.width,
    asset.height,
    nomeDaFotoDaCamera(asset.fileName),
  )
  if (preparado.tipo === 'ok') return { tipo: 'ok', comprovante: preparado.comprovante }
  return { tipo: 'erro_preparo' }
}
