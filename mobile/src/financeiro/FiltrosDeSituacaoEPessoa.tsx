import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, ItemDeEscolha, Texto } from '@/ui'

import {
  SEM_FILTROS_POR_SITUACAO_E_PESSOA,
  type FiltrosPorSituacaoEPessoa,
  type PessoaEscolha,
} from './consultas'

// Filtros de recorrências e de suspensões: só as em vigor (padrão) ou todas, e a pessoa. As pessoas vêm só da
// lista já carregada sem filtro de pessoa, sem consultar a lista geral de usuários (RNF-12).
export function FiltrosDeSituacaoEPessoa({
  filtros,
  pessoas,
  rotuloEmVigor,
  prefixo,
  aoMudar,
}: {
  filtros: FiltrosPorSituacaoEPessoa
  pessoas: PessoaEscolha[]
  rotuloEmVigor: string
  prefixo: string
  aoMudar: (novos: FiltrosPorSituacaoEPessoa) => void
}) {
  const [aberto, definirAberto] = useState(false)
  const ativos = (filtros.todas ? 1 : 0) + (filtros.pessoaId ? 1 : 0)

  return (
    <View style={estilos.filtros}>
      <Botao
        rotulo={ativos > 0 ? TEXTOS.filtrosAtivos(ativos) : TEXTOS.filtros}
        variante="secundario"
        aoTocar={() => definirAberto((atual) => !atual)}
        testID={`${prefixo}-filtros`}
      />
      {aberto && (
        <View style={estilos.painel} testID={`${prefixo}-painel-filtros`}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroSituacao}
          </Texto>
          <ItemDeEscolha
            rotulo={rotuloEmVigor}
            escolhido={!filtros.todas}
            aoEscolher={() => aoMudar({ ...filtros, todas: false })}
            testID={`${prefixo}-situacao-ativas`}
          />
          <ItemDeEscolha
            rotulo={TEXTOS.opcaoTodas}
            escolhido={filtros.todas}
            aoEscolher={() => aoMudar({ ...filtros, todas: true })}
            testID={`${prefixo}-situacao-todas`}
          />
          <Texto variante="subtitulo" accessibilityRole="header">
            {TEXTOS.filtroPessoa}
          </Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.filtroTodasAsPessoas}
            escolhido={filtros.pessoaId === null}
            aoEscolher={() => aoMudar({ ...filtros, pessoaId: null })}
            testID={`${prefixo}-pessoa-todas`}
          />
          {pessoas.map((pessoa) => (
            <ItemDeEscolha
              key={pessoa.id}
              rotulo={pessoa.nome}
              escolhido={filtros.pessoaId === pessoa.id}
              aoEscolher={() => aoMudar({ ...filtros, pessoaId: pessoa.id })}
              testID={`${prefixo}-pessoa-${pessoa.id}`}
            />
          ))}
          <Botao
            rotulo={TEXTOS.limparFiltros}
            variante="secundario"
            aoTocar={() => aoMudar(SEM_FILTROS_POR_SITUACAO_E_PESSOA)}
            desabilitado={ativos === 0}
            testID={`${prefixo}-limpar-filtros`}
          />
        </View>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  filtros: { gap: 8 },
  painel: { gap: 6 },
})
