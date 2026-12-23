import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Texto } from '@/ui'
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
  const [aberto, definirAberto] = useState(false)
  const [buscaPessoa, definirBuscaPessoa] = useState('')
  const ativos = (filtros.todas ? 1 : 0) + (filtros.pessoaId ? 1 : 0)
  const pessoasFiltradas = pessoas.filter((pessoa) => correspondeBusca(pessoa.nome, buscaPessoa))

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
          <Campo
            rotulo={TEXTOS.buscarPessoa}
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
          {pessoasFiltradas.map((pessoa) => (
            <ItemDeEscolha
              key={pessoa.id}
              rotulo={pessoa.nome}
              escolhido={filtros.pessoaId === pessoa.id}
              aoEscolher={() => aoMudar({ ...filtros, pessoaId: pessoa.id })}
              testID={`${prefixo}-pessoa-${pessoa.id}`}
            />
          ))}
          {pessoasFiltradas.length === 0 && buscaPessoa.trim().length > 0 && (
            <Texto variante="suave">{TEXTOS.nenhumaPessoaEncontrada}</Texto>
          )}
          <Botao
            rotulo={TEXTOS.limparFiltros}
            variante="secundario"
            aoTocar={() => {
              definirBuscaPessoa('')
              aoMudar(SEM_FILTROS_POR_SITUACAO_E_PESSOA)
            }}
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
