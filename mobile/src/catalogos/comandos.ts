// As escritas dos catálogos e o que cada uma deixa desatualizado.
import type { QueryKey } from '@tanstack/react-query'
import { useMemo } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'

import type { TipoDeCategoria } from './consultas'

export type Natureza = components['schemas']['NaturezaEnum']

// A lista de gestão, as categorias de entrada e dos filtros e as de saída do formulário de gasto.
export const CHAVES_AO_MUDAR_CATEGORIA_FINANCEIRA: readonly QueryKey[] = [
  ['financeiro', 'categorias'],
  ['financeiro', 'referencias-gastos'],
]

// A lista de gestão e as referências dos filtros e formulários do módulo.
export function chavesAoMudarCategoria(tipo: TipoDeCategoria): QueryKey[] {
  const modulo = tipo === 'eventos' ? 'eventos' : 'comunicacao'
  return [
    [modulo, 'categorias'],
    [modulo, 'referencias'],
  ]
}

export function useComandosDeCategoriaFinanceira() {
  const api = useApi()
  return useMemo(() => {
    const daCategoria = (id: string) => ({ params: { path: { categoria_id: id } } })
    return {
      criar: (nome: string, natureza: Natureza) =>
        resultado(api.logada.POST('/api/v1/financeiro/categorias/', { body: { nome, natureza } })),
      renomear: (id: string, nome: string) =>
        resultado(
          api.logada.POST('/api/v1/financeiro/categorias/{categoria_id}/renomear/', {
            ...daCategoria(id),
            body: { nome },
          }),
        ),
      desativar: (id: string) =>
        resultado(
          api.logada.POST('/api/v1/financeiro/categorias/{categoria_id}/desativar/', daCategoria(id)),
        ),
      reativar: (id: string) =>
        resultado(
          api.logada.POST('/api/v1/financeiro/categorias/{categoria_id}/reativar/', daCategoria(id)),
        ),
    }
  }, [api])
}

export type DadosDaChavePix = components['schemas']['EditarChavePixRequest']
export type TipoDeChavePix = DadosDaChavePix['tipo']

// A lista de gestão e as escolhas de chave das cobranças e recorrências.
export const CHAVES_AO_MUDAR_CHAVE_PIX: readonly QueryKey[] = [['financeiro', 'chaves-pix']]

export function useComandosDeChavePix() {
  const api = useApi()
  // Cadastrar a padrão tira a marca da anterior: vale só o último envio sem resposta.
  const comChave = useChaveDeEnvio({ soOUltimo: true })
  return useMemo(() => {
    const daChave = (id: string) => ({ params: { path: { chave_id: id } } })
    // Aceita, a mudança é a última vontade da pessoa: um cadastro sem resposta, se reenviado, é um pedido
    // novo. Com a chave antiga, a API diria que a dele é a padrão, e a cobrança usaria outra.
    const mudar = async <T>(pedido: Promise<T>): Promise<T> => {
      const mudada = await pedido
      comChave.esquecer()
      return mudada
    }
    return {
      cadastrar: (dados: DadosDaChavePix, padrao: boolean) =>
        comChave(['chave-pix', dados, padrao], (header) =>
          resultado(
            api.logada.POST('/api/v1/financeiro/chaves-pix/', {
              params: { header },
              body: { ...dados, padrao },
            }),
          ),
        ),
      editar: (id: string, dados: DadosDaChavePix) =>
        mudar(
          resultado(
            api.logada.POST('/api/v1/financeiro/chaves-pix/{chave_id}/editar/', {
              ...daChave(id),
              body: dados,
            }),
          ),
        ),
      marcarPadrao: (id: string) =>
        mudar(
          resultado(
            api.logada.POST('/api/v1/financeiro/chaves-pix/{chave_id}/marcar-padrao/', daChave(id)),
          ),
        ),
      desativar: (id: string) =>
        mudar(
          resultado(api.logada.POST('/api/v1/financeiro/chaves-pix/{chave_id}/desativar/', daChave(id))),
        ),
      reativar: (id: string) =>
        mudar(
          resultado(api.logada.POST('/api/v1/financeiro/chaves-pix/{chave_id}/reativar/', daChave(id))),
        ),
    }
  }, [api, comChave])
}

export function useComandosDeCategoria(tipo: TipoDeCategoria) {
  const api = useApi()
  return useMemo(() => {
    const daCategoria = (id: string) => ({ params: { path: { categoria_id: id } } })
    const eventos = tipo === 'eventos'
    return {
      criar: (nome: string) =>
        resultado(
          eventos
            ? api.logada.POST('/api/v1/eventos/categorias/', { body: { nome } })
            : api.logada.POST('/api/v1/comunicacao/categorias/', { body: { nome } }),
        ),
      editar: (id: string, nome: string) =>
        resultado(
          eventos
            ? api.logada.POST('/api/v1/eventos/categorias/{categoria_id}/editar/', {
                ...daCategoria(id),
                body: { nome },
              })
            : api.logada.POST('/api/v1/comunicacao/categorias/{categoria_id}/editar/', {
                ...daCategoria(id),
                body: { nome },
              }),
        ),
      desativar: (id: string) =>
        resultado(
          eventos
            ? api.logada.POST('/api/v1/eventos/categorias/{categoria_id}/desativar/', daCategoria(id))
            : api.logada.POST('/api/v1/comunicacao/categorias/{categoria_id}/desativar/', daCategoria(id)),
        ),
      reativar: (id: string) =>
        resultado(
          eventos
            ? api.logada.POST('/api/v1/eventos/categorias/{categoria_id}/reativar/', daCategoria(id))
            : api.logada.POST('/api/v1/comunicacao/categorias/{categoria_id}/reativar/', daCategoria(id)),
        ),
    }
  }, [api, tipo])
}

// A lista de gestão e as escolhas de motivo das aprovações e do financeiro.
export const CHAVES_AO_MUDAR_MOTIVO: readonly QueryKey[] = [
  ['aprovacoes', 'motivos'],
  ['financeiro', 'motivos'],
]

export function useComandosDeMotivo() {
  const api = useApi()
  return useMemo(() => {
    const doMotivo = (id: string) => ({ params: { path: { motivo_id: id } } })
    return {
      criar: (tipo_de_decisao: string, texto: string) =>
        resultado(api.logada.POST('/api/v1/aprovacoes/motivos/', { body: { tipo_de_decisao, texto } })),
      editar: (id: string, texto: string) =>
        resultado(
          api.logada.POST('/api/v1/aprovacoes/motivos/{motivo_id}/editar/', {
            ...doMotivo(id),
            body: { texto },
          }),
        ),
      desativar: (id: string) =>
        resultado(api.logada.POST('/api/v1/aprovacoes/motivos/{motivo_id}/desativar/', doMotivo(id))),
      reativar: (id: string) =>
        resultado(api.logada.POST('/api/v1/aprovacoes/motivos/{motivo_id}/reativar/', doMotivo(id))),
    }
  }, [api])
}
