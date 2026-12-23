import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Botao, Campo } from '@/ui'

import {
  ESTADOS_DO_LANCAMENTO,
  SEM_FILTROS_LANCAMENTOS,
  TIPOS_DO_LANCAMENTO,
  useCategoriasDosLancamentos,
  type FiltrosLancamentos,
} from './consultasDeSaidas'
import { EstadoDaLista } from './EstadoDaLista'
import { Grupo } from './FiltrosDeSaidas'
import { textoDoEstadoDoLancamento, textoDoTipoDoLancamento } from './rotulos'

function quantosAtivos(filtros: FiltrosLancamentos): number {
  return [filtros.tipo, filtros.estado, filtros.categoriaId, filtros.de.trim(), filtros.ate.trim()].filter(
    Boolean,
  ).length
}

// O período invertido volta como erro da API no campo "Até" (RNF-16): o app não compara datas.
export function FiltrosDeLancamentos({
  filtros,
  aoMudar,
  errosDoPeriodo,
}: {
  filtros: FiltrosLancamentos
  aoMudar: (novos: FiltrosLancamentos) => void
  errosDoPeriodo: { de?: string[]; ate?: string[] }
}) {
  const [aberto, definirAberto] = useState(false)
  const categorias = useCategoriasDosLancamentos(aberto)
  const ativos = quantosAtivos(filtros)

  return (
    <View style={estilos.filtros}>
      <Botao
        rotulo={ativos > 0 ? TEXTOS.filtrosAtivos(ativos) : TEXTOS.filtros}
        variante="secundario"
        aoTocar={() => definirAberto((atual) => !atual)}
        testID="lancamentos-filtros"
      />
      {aberto && (
        <View style={estilos.painel}>
          <Campo
            rotulo={TEXTOS.filtroDe}
            valor={filtros.de}
            aoMudar={(de) => aoMudar({ ...filtros, de })}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            erros={errosDoPeriodo.de}
            testID="lancamentos-filtro-de"
          />
          <Campo
            rotulo={TEXTOS.filtroAte}
            valor={filtros.ate}
            aoMudar={(ate) => aoMudar({ ...filtros, ate })}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            erros={errosDoPeriodo.ate}
            testID="lancamentos-filtro-ate"
          />
          <Grupo
            titulo={TEXTOS.filtroTipo}
            todas={TEXTOS.filtroTodos}
            escolhido={filtros.tipo}
            opcoes={TIPOS_DO_LANCAMENTO.map((valor) => ({
              valor,
              rotulo: textoDoTipoDoLancamento(valor, null),
            }))}
            aoEscolher={(tipo) => aoMudar({ ...filtros, tipo })}
            prefixo="lancamentos-tipo"
          />
          <Grupo
            titulo={TEXTOS.filtroEstado}
            todas={TEXTOS.filtroTodos}
            escolhido={filtros.estado}
            opcoes={ESTADOS_DO_LANCAMENTO.map((valor) => ({
              valor,
              rotulo: textoDoEstadoDoLancamento(valor),
            }))}
            aoEscolher={(estado) => aoMudar({ ...filtros, estado })}
            prefixo="lancamentos-estado"
          />
          <Grupo
            titulo={TEXTOS.filtroCategoria}
            todas={TEXTOS.filtroTodasAsCategorias}
            escolhido={filtros.categoriaId}
            opcoes={(categorias.data ?? []).map((c) => ({ valor: c.id, rotulo: c.nome }))}
            aoEscolher={(categoriaId) => aoMudar({ ...filtros, categoriaId })}
            prefixo="lancamentos-categoria"
          />
          <EstadoDaLista consulta={categorias} />
          <Botao
            rotulo={TEXTOS.limparFiltros}
            variante="secundario"
            aoTocar={() => aoMudar(SEM_FILTROS_LANCAMENTOS)}
            desabilitado={ativos === 0}
            testID="lancamentos-limpar-filtros"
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
