import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { deslocarMes, mesParaApi, nomeDoMes } from '@/eventos/agenda'
import { useVeLancamentos } from '@/financeiro/acoesGerais'
import { limitesDoMes, mesDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Linha, Secao, Texto } from '@/ui'

import { BarraRepartida } from './BarraRepartida'
import type { DadosDoPainelCompleto } from './consultas'

function titulo(mes: string): string {
  const nome = nomeDoMes(mesDaApi(mes))
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)}`
}

// A cor acompanha o rótulo, que já diz o que é o número: nada depende só dela (RNF-21).
function Numero({ rotulo, valor, cor }: { rotulo: string; valor: string; cor: 'ok' | 'erro' }) {
  const { tema } = useMarca()
  return (
    <View style={[estilos.numero, { borderColor: tema.borda }]}>
      <Texto variante="suave">{rotulo}</Texto>
      <Texto variante="forte" style={{ color: tema[cor] }}>
        {valor}
      </Texto>
    </View>
  )
}

// Os números e a proporção do mês, como a API os manda: o app não soma, compara nem escolhe cor (RNF-16).
export function BlocoDoMes({
  painel,
  aoTrocarMes,
}: {
  painel: DadosDoPainelCompleto
  aoTrocarMes: (mes: string) => void
}) {
  const conectado = useConectado()
  const veLancamentos = useVeLancamentos()
  const { mes, meses, do_mes: doMes } = painel
  const trocar = (quanto: number) => aoTrocarMes(mesParaApi(deslocarMes(mesDaApi(mes), quanto)))

  return (
    <Secao titulo={titulo(mes)}>
      <View style={estilos.botoes}>
        <Botao
          rotulo={TEXTOS.mesAnterior}
          variante="secundario"
          aoTocar={() => trocar(-1)}
          desabilitado={!conectado || mes === meses.de}
          testID="painel-mes-anterior"
        />
        <Botao
          rotulo={TEXTOS.proximoMes}
          variante="secundario"
          aoTocar={() => trocar(1)}
          desabilitado={!conectado || mes === meses.ate}
          testID="painel-proximo-mes"
        />
      </View>
      <View style={estilos.doisNumeros}>
        <Numero rotulo={TEXTOS.painel.entradas} valor={reais(doMes.entradas)} cor="ok" />
        <Numero rotulo={TEXTOS.painel.saidas} valor={reais(doMes.saidas)} cor="erro" />
      </View>
      <Linha rotulo={TEXTOS.painel.resultado} valor={reais(doMes.resultado)} />
      <Linha rotulo={TEXTOS.painel.saldoAcumulado} valor={reais(doMes.saldo_acumulado)} />
      <View>
        <Linha rotulo={TEXTOS.painel.aReceberNoMes} valor={reais(doMes.a_receber.total)} />
        <Texto variante="suave">{TEXTOS.painel.cobrancas(doMes.a_receber.quantidade)}</Texto>
      </View>
      {doMes.proporcao && (
        <View style={estilos.grafico}>
          <Texto variante="forte">{TEXTOS.painel.graficoDoMes}</Texto>
          <BarraRepartida
            testID="grafico-do-mes"
            series={[
              { nome: TEXTOS.painel.entradas, cor: 'ok', parte: doMes.proporcao.entradas },
              { nome: TEXTOS.painel.saidas, cor: 'erro', parte: doMes.proporcao.saidas },
            ]}
          />
        </View>
      )}
      {veLancamentos && (
        <Botao
          rotulo={TEXTOS.painel.verLancamentos}
          variante="secundario"
          aoTocar={() =>
            router.push({
              pathname: '/financeiro',
              params: { opcao: 'lancamentos', ...limitesDoMes(mes) },
            })
          }
        />
      )}
    </Secao>
  )
}

const estilos = StyleSheet.create({
  botoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grafico: { gap: 8 },
  doisNumeros: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  numero: { flexGrow: 1, borderWidth: 1, borderRadius: 14, padding: 12, gap: 2 },
})
