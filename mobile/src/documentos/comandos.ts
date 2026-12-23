// Os comandos dos documentos: o app envia o que foi preenchido, e a API confere quem pode, a situação, os
// campos e o arquivo (RNF-16). Depois de cada um, o que ele muda é consultado de novo.
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'

import {
  aoRecusarAcessoAosDocumentos,
  chaveDoDetalheDoDocumento,
  type DetalheDoDocumento,
} from './consultas'
import { multipartDeDocumento } from './multipart'

const CHAVE_DA_LISTA = ['comunicacao', 'documentos', 'lista'] as const

function aoAtualizarDocumento(cliente: QueryClient, atualizado: DetalheDoDocumento) {
  cliente.setQueryData(chaveDoDetalheDoDocumento(atualizado.id), atualizado)
  void cliente.invalidateQueries({ queryKey: CHAVE_DA_LISTA })
}

function aoFalharNoDocumento(cliente: QueryClient, documentoId: string, erro: unknown) {
  aoRecusarAcessoAosDocumentos(cliente, erro)
  if (erro instanceof ErroDaApi && erro.status === 422) {
    void cliente.invalidateQueries({ queryKey: chaveDoDetalheDoDocumento(documentoId) })
  }
}

interface PedidoDeDocumento {
  titulo: string
  descricao: string
  categoriaId: string | null
  arquivo: ComprovanteEscolhido | null
}

/** Enviar um documento (RF-139): o detalhe criado entra no cache, e a lista é consultada de novo. */
export function useEnviarDocumento() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ titulo, descricao, categoriaId, arquivo }: PedidoDeDocumento) =>
      comChave(['documento', titulo, descricao, categoriaId, arquivo], (header) =>
        resultado(
          api.logada.POST('/api/v1/comunicacao/documentos/', {
            params: { header },
            body: { titulo, descricao } as components['schemas']['DocumentoEntradaRequest'],
            bodySerializer: () =>
              multipartDeDocumento(
                { titulo, descricao, ...(categoriaId ? { categoria_id: categoriaId } : {}) },
                arquivo,
              ),
          }),
        ),
      ),
    onSuccess: (criado: DetalheDoDocumento) => aoAtualizarDocumento(cliente, criado),
    onError: (erro) => aoRecusarAcessoAosDocumentos(cliente, erro),
  })
}

interface PedidoDeAta {
  titulo: string
  descricao: string
  dataDaReuniao: string | undefined
  arquivo: ComprovanteEscolhido | null
}

/** Registrar uma ata (RF-099): o detalhe criado entra no cache, e a lista é consultada de novo. */
export function useRegistrarAta() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ titulo, descricao, dataDaReuniao, arquivo }: PedidoDeAta) =>
      comChave(['ata', titulo, descricao, dataDaReuniao, arquivo], (header) =>
        resultado(
          api.logada.POST('/api/v1/comunicacao/documentos/atas/', {
            params: { header },
            body: { titulo, descricao } as components['schemas']['AtaEntradaRequest'],
            bodySerializer: () =>
              multipartDeDocumento(
                {
                  titulo,
                  descricao,
                  ...(dataDaReuniao ? { data_da_reuniao: dataDaReuniao } : {}),
                },
                arquivo,
              ),
          }),
        ),
      ),
    onSuccess: (criada: DetalheDoDocumento) => aoAtualizarDocumento(cliente, criada),
    onError: (erro) => aoRecusarAcessoAosDocumentos(cliente, erro),
  })
}

interface PedidoDeNovaVersao {
  motivo: string
  arquivo: ComprovanteEscolhido | null
}

/** Enviar nova versão (RF-139, RN-013): a versão anterior continua no detalhe como substituída. */
export function useNovaVersao(documentoId: string) {
  const api = useApi()
  // A versão enviada vira a vigente: vale só o último envio sem resposta.
  const comChave = useChaveDeEnvio({ soOUltimo: true })
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ motivo, arquivo }: PedidoDeNovaVersao) =>
      comChave(['versao', documentoId, motivo, arquivo], (header) =>
        resultado(
          api.logada.POST('/api/v1/comunicacao/documentos/{documento_id}/versoes/', {
            params: { path: { documento_id: documentoId }, header },
            body: { motivo } as components['schemas']['NovaVersaoEntradaRequest'],
            bodySerializer: () => multipartDeDocumento({ motivo }, arquivo),
          }),
        ),
      ),
    onSuccess: (atualizado: DetalheDoDocumento) => aoAtualizarDocumento(cliente, atualizado),
    onError: (erro) => aoFalharNoDocumento(cliente, documentoId, erro),
  })
}

/** Arquivar o documento (RF-140, RN-014): sai da lista padrão sem perder o acesso nem as versões. */
export function useArquivar(documentoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/documentos/{documento_id}/arquivar/', {
          params: { path: { documento_id: documentoId } },
        }),
      ),
    onSuccess: (atualizado: DetalheDoDocumento) => aoAtualizarDocumento(cliente, atualizado),
    onError: (erro) => aoFalharNoDocumento(cliente, documentoId, erro),
  })
}

/** Desarquivar o documento (RF-140, RN-014): volta à lista padrão. */
export function useDesarquivar(documentoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/documentos/{documento_id}/desarquivar/', {
          params: { path: { documento_id: documentoId } },
        }),
      ),
    onSuccess: (atualizado: DetalheDoDocumento) => aoAtualizarDocumento(cliente, atualizado),
    onError: (erro) => aoFalharNoDocumento(cliente, documentoId, erro),
  })
}
