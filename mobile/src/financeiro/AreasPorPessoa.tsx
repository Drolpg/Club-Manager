import { router } from 'expo-router'
import { useState } from 'react'

import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, ListaEmCartao, Texto } from '@/ui'

import { usePodeCriarRecorrencia, usePodeCriarSuspensao } from './acoesGerais'
import { CartaoDeRecorrencia } from './CartaoDeRecorrencia'
import { CartaoDeSuspensao } from './CartaoDeSuspensao'
import {
  pessoasDistintas,
  SEM_FILTROS_POR_SITUACAO_E_PESSOA,
  useRecorrencias,
  useSuspensoes,
  type FiltrosPorSituacaoEPessoa,
} from './consultas'
import { mensagemDoErroDaCobranca } from './erros'
import { FiltrosDeSituacaoEPessoa } from './FiltrosDeSituacaoEPessoa'

// Recorrências (RF-050). A lista sem filtro de pessoa, no mesmo estado de ativas ou todas, dá as pessoas do
// filtro (RNF-12).
export function AreaDeRecorrencias() {
  const conectado = useConectado()
  const podeCriar = usePodeCriarRecorrencia()
  const [filtros, definirFiltros] = useState<FiltrosPorSituacaoEPessoa>(SEM_FILTROS_POR_SITUACAO_E_PESSOA)
  const [aviso, definirAviso] = useState<string | null>(null)
  const semPessoa = useRecorrencias({ ...filtros, pessoaId: null })
  const lista = useRecorrencias(filtros)
  return (
    <ListaEmCartao
      separados
      consulta={lista}
      itens={lista.data}
      chave={(item) => item.id}
      desenhar={(item) => (
        <CartaoDeRecorrencia item={item} aoAtualizar={() => definirAviso(TEXTOS.recorrenciaAtualizada)} />
      )}
      vazio={TEXTOS.nenhumaRecorrencia}
      textoDoErro={mensagemDoErroDaCobranca}
      aoAtualizar={() => void semPessoa.refetch()}
      testID="recorrencias-lista"
    >
      {podeCriar && (
        <Botao
          rotulo={TEXTOS.novaRecorrencia}
          aoTocar={() => router.push('/recorrencia/nova')}
          desabilitado={!conectado}
          testID="recorrencias-nova"
        />
      )}
      {aviso && <Texto variante="forte">{aviso}</Texto>}
      <FiltrosDeSituacaoEPessoa
        filtros={filtros}
        pessoas={pessoasDistintas((semPessoa.data ?? []).map((item) => item.devedor))}
        consultaDasPessoas={semPessoa}
        rotuloEmVigor={TEXTOS.opcaoAtivas}
        prefixo="recorrencias"
        aoMudar={definirFiltros}
      />
    </ListaEmCartao>
  )
}

// Suspensões (RF-064), com as pessoas do filtro tiradas do mesmo jeito (RNF-12).
export function AreaDeSuspensoes() {
  const conectado = useConectado()
  const podeCriar = usePodeCriarSuspensao()
  const [filtros, definirFiltros] = useState<FiltrosPorSituacaoEPessoa>(SEM_FILTROS_POR_SITUACAO_E_PESSOA)
  const [aviso, definirAviso] = useState<string | null>(null)
  const semPessoa = useSuspensoes({ ...filtros, pessoaId: null })
  const lista = useSuspensoes(filtros)
  return (
    <ListaEmCartao
      separados
      consulta={lista}
      itens={lista.data}
      chave={(item) => item.id}
      desenhar={(item) => (
        <CartaoDeSuspensao item={item} aoAtualizar={() => definirAviso(TEXTOS.suspensaoAtualizada)} />
      )}
      vazio={TEXTOS.nenhumaSuspensao}
      textoDoErro={mensagemDoErroDaCobranca}
      aoAtualizar={() => void semPessoa.refetch()}
      testID="suspensoes-lista"
    >
      {podeCriar && (
        <Botao
          rotulo={TEXTOS.novaSuspensao}
          aoTocar={() => router.push('/suspensao/nova')}
          desabilitado={!conectado}
          testID="suspensoes-nova"
        />
      )}
      {aviso && <Texto variante="forte">{aviso}</Texto>}
      <FiltrosDeSituacaoEPessoa
        filtros={filtros}
        pessoas={pessoasDistintas((semPessoa.data ?? []).map((item) => item.diretor))}
        consultaDasPessoas={semPessoa}
        rotuloEmVigor={TEXTOS.opcaoVigentes}
        prefixo="suspensoes"
        aoMudar={definirFiltros}
      />
    </ListaEmCartao>
  )
}
