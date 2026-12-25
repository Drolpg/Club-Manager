import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Confirmacao, ListaEmCartao } from '@/ui'

import { usePodeCriarRecorrencia, usePodeCriarSuspensao } from './acoesGerais'
import { CartaoDeRecorrencia } from './CartaoDeRecorrencia'
import { CartaoDeSuspensao } from './CartaoDeSuspensao'
import {
  pessoasDistintas,
  useRecorrencias,
  useSuspensoes,
  type FiltrosPorSituacaoEPessoa,
  type PropsDaArea,
} from './consultas'
import { mensagemDoErroDaCobranca } from './erros'
import { FiltrosDeSituacaoEPessoa } from './FiltrosDeSituacaoEPessoa'

// Fora da rolagem: o cartão pode estar longe do alto da lista, ou sair dela com a mudança.
function AvisoDaLista({ texto }: { texto: string | null }) {
  return texto && <Confirmacao texto={texto} style={estilos.aviso} />
}

// Nestas duas, "Todas" mostra mais do que a visão inicial: não é filtro a limpar numa lista vazia.

// Recorrências (RF-050). A lista sem filtro de pessoa, no mesmo estado de ativas ou todas, dá as pessoas do
// filtro (RNF-12).
export function AreaDeRecorrencias({ filtros, aoFiltrar }: PropsDaArea<FiltrosPorSituacaoEPessoa>) {
  const conectado = useConectado()
  const podeCriar = usePodeCriarRecorrencia()
  // Conta, e não só diz se houve: a segunda confirmação igual também é dita.
  const [atualizacoes, definirAtualizacoes] = useState(0)
  const semPessoa = useRecorrencias({ ...filtros, pessoaId: null })
  const lista = useRecorrencias(filtros)
  return (
    <>
      <AvisoDaLista key={atualizacoes} texto={atualizacoes > 0 ? TEXTOS.recorrenciaAtualizada : null} />
      <ListaEmCartao
        separados
        consulta={lista}
        itens={lista.data}
        chave={(item) => item.id}
        desenhar={(item) => (
          <CartaoDeRecorrencia item={item} aoAtualizar={() => definirAtualizacoes((atual) => atual + 1)} />
        )}
        vazio={TEXTOS.nenhumaRecorrencia}
        orientacao={
          !filtros.todas
            ? TEXTOS.orientacoes.verInativas
            : podeCriar
              ? TEXTOS.orientacoes.criarRecorrencia
              : TEXTOS.orientacoes.recorrencias
        }
        filtrada={filtros.pessoaId !== null}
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
        <FiltrosDeSituacaoEPessoa
          filtros={filtros}
          pessoas={pessoasDistintas((semPessoa.data ?? []).map((item) => item.devedor))}
          consultaDasPessoas={semPessoa}
          rotuloEmVigor={TEXTOS.opcaoAtivas}
          prefixo="recorrencias"
          aoMudar={aoFiltrar}
        />
      </ListaEmCartao>
    </>
  )
}

// Suspensões (RF-064), com as pessoas do filtro tiradas do mesmo jeito (RNF-12).
export function AreaDeSuspensoes({ filtros, aoFiltrar }: PropsDaArea<FiltrosPorSituacaoEPessoa>) {
  const conectado = useConectado()
  const podeCriar = usePodeCriarSuspensao()
  // Conta, e não só diz se houve: a segunda confirmação igual também é dita.
  const [atualizacoes, definirAtualizacoes] = useState(0)
  const semPessoa = useSuspensoes({ ...filtros, pessoaId: null })
  const lista = useSuspensoes(filtros)
  return (
    <>
      <AvisoDaLista key={atualizacoes} texto={atualizacoes > 0 ? TEXTOS.suspensaoAtualizada : null} />
      <ListaEmCartao
        separados
        consulta={lista}
        itens={lista.data}
        chave={(item) => item.id}
        desenhar={(item) => (
          <CartaoDeSuspensao item={item} aoAtualizar={() => definirAtualizacoes((atual) => atual + 1)} />
        )}
        vazio={TEXTOS.nenhumaSuspensao}
        orientacao={
          !filtros.todas
            ? TEXTOS.orientacoes.verEncerradas
            : podeCriar
              ? TEXTOS.orientacoes.criarSuspensao
              : TEXTOS.orientacoes.suspensoes
        }
        filtrada={filtros.pessoaId !== null}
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
        <FiltrosDeSituacaoEPessoa
          filtros={filtros}
          pessoas={pessoasDistintas((semPessoa.data ?? []).map((item) => item.diretor))}
          consultaDasPessoas={semPessoa}
          rotuloEmVigor={TEXTOS.opcaoVigentes}
          prefixo="suspensoes"
          aoMudar={aoFiltrar}
        />
      </ListaEmCartao>
    </>
  )
}

const estilos = StyleSheet.create({ aviso: { paddingHorizontal: 16, paddingTop: 10 } })
