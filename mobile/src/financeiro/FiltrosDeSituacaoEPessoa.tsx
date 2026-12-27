import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Campo, ItemDeEscolha, OpcoesEmPartes, PainelDeFiltros, Texto } from '@/ui'
import { correspondeBusca } from '@/ui/normalizarBusca'

import {
  SEM_FILTROS_POR_SITUACAO_E_PESSOA,
  type FiltrosPorSituacaoEPessoa,
  type PessoaEscolha,
} from './consultas'
import { EstadoDaLista, type ConsultaDaLista } from './EstadoDaLista'

// Filtros de recorrências e de suspensões: só as em vigor (padrão) ou todas, e a pessoa. As pessoas vêm só da
// lista já carregada sem filtro de pessoa, sem consultar a lista geral de usuários (RNF-12).
export function FiltrosDeSituacaoEPessoa({
  filtros,
  pessoas,
  consultaDasPessoas,
  rotuloEmVigor,
  prefixo,
  aoMudar,
}: {
  filtros: FiltrosPorSituacaoEPessoa
  pessoas: PessoaEscolha[]
  consultaDasPessoas: ConsultaDaLista
  rotuloEmVigor: string
  prefixo: string
  aoMudar: (novos: FiltrosPorSituacaoEPessoa) => void
}) {
  const [buscaPessoa, definirBuscaPessoa] = useState('')
  const ativos = (filtros.todas ? 1 : 0) + (filtros.pessoaId ? 1 : 0)
  const pessoasFiltradas = pessoas.filter((pessoa) => correspondeBusca(pessoa.nome, buscaPessoa))

  return (
    <PainelDeFiltros
      ativos={ativos}
      aoLimpar={() => {
        definirBuscaPessoa('')
        aoMudar(SEM_FILTROS_POR_SITUACAO_E_PESSOA)
      }}
      prefixo={prefixo}
    >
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
        <Campo
          rotulo={TEXTOS.buscarPessoa}
          autoCapitalize="none"
          valor={buscaPessoa}
          aoMudar={definirBuscaPessoa}
          testID={`${prefixo}-pessoa-busca`}
        />
        <ItemDeEscolha
          rotulo={TEXTOS.filtroTodasAsPessoas}
          escolhido={filtros.pessoaId === null}
          aoEscolher={() => aoMudar({ ...filtros, pessoaId: null })}
          testID={`${prefixo}-pessoa-todas`}
        />
        {/* Sem pessoa escolhida, essa consulta é a da própria lista, que já mostra a falha. */}
        {filtros.pessoaId !== null && <EstadoDaLista consulta={consultaDasPessoas} />}
        <OpcoesEmPartes
          key={buscaPessoa}
          opcoes={pessoasFiltradas}
          escolhida={(pessoa) => filtros.pessoaId === pessoa.id}
          desenhar={(pessoa) => (
            <ItemDeEscolha
              key={pessoa.id}
              rotulo={pessoa.nome}
              escolhido={filtros.pessoaId === pessoa.id}
              aoEscolher={() => aoMudar({ ...filtros, pessoaId: pessoa.id })}
              testID={`${prefixo}-pessoa-${pessoa.id}`}
            />
          )}
        />
        {pessoasFiltradas.length === 0 && buscaPessoa.trim().length > 0 && (
          <Texto variante="suave">{TEXTOS.nenhumaPessoaEncontrada}</Texto>
        )}
      </View>
    </PainelDeFiltros>
  )
}

const estilos = StyleSheet.create({
  painel: { gap: 6 },
})
