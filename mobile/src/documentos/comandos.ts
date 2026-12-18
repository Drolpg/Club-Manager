// Os comandos dos documentos: o app envia o que foi preenchido, e a API confere quem pode, a situação, os
// campos e o arquivo (RNF-16). Depois de cada um, o que ele muda é consultado de novo.
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'

import {
  aoRecusarAcessoAosDocumentos,
  chaveDoDetalheDoDocumento,
  type DetalheDoDocumento,
} from './consultas'
import { multipartDeDocumento } from './multipart'

const CHAVE_DA_LISTA = ['comunicacao', 'documentos', 'lista'] as const

interface PedidoDeDocumento {
  titulo: string
  descricao: string
  categoriaId: string | null
  arquivo: ComprovanteEscolhido | null
}

/** Enviar um documento (RF-139): o detalhe criado entra no cache, e a lista é consultada de novo. */
export function useEnviarDocumento() {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ titulo, descricao, categoriaId, arquivo }: PedidoDeDocumento) =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/documentos/', {
          body: { titulo, descricao } as components['schemas']['DocumentoEntradaRequest'],
          bodySerializer: () =>
            multipartDeDocumento(
              { titulo, descricao, ...(categoriaId ? { categoria_id: categoriaId } : {}) },
              arquivo,
            ),
        }),
      ),
    onSuccess: (criado: DetalheDoDocumento) => {
      cliente.setQueryData(chaveDoDetalheDoDocumento(criado.id), criado)
      void cliente.invalidateQueries({ queryKey: CHAVE_DA_LISTA })
    },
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
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ titulo, descricao, dataDaReuniao, arquivo }: PedidoDeAta) =>
      resultado(
        api.logada.POST('/api/v1/comunicacao/documentos/atas/', {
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
    onSuccess: (criada: DetalheDoDocumento) => {
      cliente.setQueryData(chaveDoDetalheDoDocumento(criada.id), criada)
      void cliente.invalidateQueries({ queryKey: CHAVE_DA_LISTA })
    },
    onError: (erro) => aoRecusarAcessoAosDocumentos(cliente, erro),
  })
}
