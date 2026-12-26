import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'

import { deslocarMes, mesParaApi, nomeDoMes } from '@/eventos/agenda'
import { useVeLancamentos } from '@/financeiro/acoesGerais'
import { limitesDoMes, mesDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import {
  ALVO_MINIMO,
  Botao,
  Cartao,
  ComInformacao,
  IconeDeInformacao,
  Secao,
  Texto,
  type Explicacao,
  type Icone,
} from '@/ui'

import { BarraRepartida } from './BarraRepartida'
import type { DadosDoPainelCompleto } from './consultas'

// Acima disto, um cartão não cabe ao lado do outro em 360 dp (RNF-21).
const FONTE_GRANDE = 1.6

function titulo(mes: string): string {
  const nome = nomeDoMes(mesDaApi(mes))
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)}`
}

interface PropsDoNumero {
  nome: string
  informacao: Explicacao
  mes: string
  valor: string
  cor: 'ok' | 'erro'
  testID: string
}

// A cor acompanha o rótulo, que já diz o que é o número: nada depende só dela (RNF-21).
function NumeroDoMes({ nome, informacao, mes, valor, cor, testID }: PropsDoNumero) {
  const { tema } = useMarca()
  const daApi = mesDaApi(mes)
  return (
    <View style={estilos.coluna}>
      <Cartao tipo="numero" testID={testID} rotulo={TEXTOS.painel.noMes(nome, nomeDoMes(daApi), valor)}>
        <Texto variante="suave" style={estilos.aoLadoDoIcone}>
          {TEXTOS.painel.emMesCurto(nome, TEXTOS.meses[daApi.mes - 1] ?? '')}
        </Texto>
        <Texto
          variante="numero"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[estilos.numero, { color: tema[cor] }]}
        >
          {valor}
        </Texto>
      </Cartao>
      {/* Fora do cartão, que é lido de uma vez só. */}
      <View style={estilos.icone}>
        <IconeDeInformacao informacao={informacao} />
      </View>
    </View>
  )
}

export function EntradasESaidas({ painel }: { painel: DadosDoPainelCompleto }) {
  const { fontScale } = useWindowDimensions()
  const { mes, do_mes: doMes } = painel
  return (
    <View style={[estilos.doisNumeros, fontScale > FONTE_GRANDE && estilos.empilhados]}>
      <NumeroDoMes
        nome={TEXTOS.painel.entradas}
        informacao={TEXTOS.explicacoes.campos.entradasDoMes}
        mes={mes}
        valor={reais(doMes.entradas)}
        cor="ok"
        testID="entradas-do-mes"
      />
      <NumeroDoMes
        nome={TEXTOS.painel.saidas}
        informacao={TEXTOS.explicacoes.campos.saidasDoMes}
        mes={mes}
        valor={reais(doMes.saidas)}
        cor="erro"
        testID="saidas-do-mes"
      />
    </View>
  )
}

interface PropsDaSeta {
  rotulo: string
  icone: Icone
  aoTocar: () => void
  desabilitada: boolean
  testID: string
}

function Seta({ rotulo, icone, aoTocar, desabilitada, testID }: PropsDaSeta) {
  const { tema } = useMarca()
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: desabilitada }}
      disabled={desabilitada}
      onPress={aoTocar}
      style={[estilos.seta, desabilitada && estilos.desabilitada]}
    >
      <Ionicons name={icone} size={18} color={tema.textoDestaque} />
    </Pressable>
  )
}

// Muda o mês dos números; as pendências são sempre as de hoje.
export function TrocaDeMes({
  painel,
  aoTrocarMes,
}: {
  painel: DadosDoPainelCompleto
  aoTrocarMes: (mes: string) => void
}) {
  const conectado = useConectado()
  const { mes, meses } = painel
  const trocar = (quanto: number) => aoTrocarMes(mesParaApi(deslocarMes(mesDaApi(mes), quanto)))
  return (
    <View testID="troca-de-mes" style={estilos.troca}>
      <Seta
        rotulo={TEXTOS.mesAnterior}
        icone="chevron-back"
        aoTocar={() => trocar(-1)}
        desabilitada={!conectado || mes === meses.de}
        testID="painel-mes-anterior"
      />
      <Texto variante="suave" accessibilityRole="header" style={estilos.mes}>
        {titulo(mes)}
      </Texto>
      <Seta
        rotulo={TEXTOS.proximoMes}
        icone="chevron-forward"
        aoTocar={() => trocar(1)}
        desabilitada={!conectado || mes === meses.ate}
        testID="painel-proximo-mes"
      />
    </View>
  )
}

interface PropsDaLinha {
  rotulo: string
  informacao?: Explicacao
  detalhe?: string
  valor: string
}

function LinhaDeNumero({ rotulo, informacao, detalhe, valor }: PropsDaLinha) {
  return (
    <View style={estilos.linha}>
      <View style={estilos.rotulo}>
        <ComInformacao informacao={informacao}>
          <Texto>{rotulo}</Texto>
        </ComInformacao>
        {detalhe !== undefined && <Texto variante="suave">{detalhe}</Texto>}
      </View>
      <Texto variante="numero" numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Texto>
    </View>
  )
}

// Os números e a proporção do mês, como a API os manda: o app não soma, compara nem escolhe cor (RNF-16).
export function NumerosDoMes({ painel }: { painel: DadosDoPainelCompleto }) {
  const veLancamentos = useVeLancamentos()
  const { mes, meses, do_mes: doMes } = painel
  return (
    <View testID="numeros-do-mes" style={estilos.bloco}>
      <Secao titulo={TEXTOS.painel.numerosDoMes} tipo="linhas">
        <LinhaDeNumero rotulo={TEXTOS.painel.resultado} valor={reais(doMes.resultado)} />
        <LinhaDeNumero
          rotulo={TEXTOS.painel.saldoAcumulado}
          informacao={TEXTOS.explicacoes.campos.saldoAcumulado}
          // O do destaque é sempre o de hoje: num mês que passou, os dois diferem.
          detalhe={mes === meses.ate ? TEXTOS.painel.ateHoje : TEXTOS.painel.noFimDoMes}
          valor={reais(doMes.saldo_acumulado)}
        />
        <LinhaDeNumero
          rotulo={TEXTOS.painel.aReceberNoMes}
          detalhe={TEXTOS.painel.cobrancas(doMes.a_receber.quantidade)}
          valor={reais(doMes.a_receber.total)}
        />
        {doMes.proporcao && (
          <View style={estilos.grafico}>
            <Texto>{TEXTOS.painel.graficoDoMes}</Texto>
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
            variante="link"
            aoTocar={() =>
              router.dismissTo({
                pathname: '/financeiro',
                params: { opcao: 'lancamentos', ...limitesDoMes(mes) },
              })
            }
          />
        )}
      </Secao>
    </View>
  )
}

const estilos = StyleSheet.create({
  bloco: { alignSelf: 'stretch' },
  doisNumeros: { alignSelf: 'stretch', flexDirection: 'row', gap: 10 },
  empilhados: { flexDirection: 'column' },
  coluna: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: '40%' },
  numero: { fontSize: 20 },
  icone: { position: 'absolute', top: 0, right: 0 },
  aoLadoDoIcone: { paddingRight: 30 },
  troca: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  seta: { minHeight: ALVO_MINIMO, minWidth: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
  desabilitada: { opacity: 0.35 },
  mes: { flexShrink: 1, textAlign: 'center' },
  linha: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    paddingVertical: 12,
  },
  rotulo: { flexShrink: 1 },
  grafico: { gap: 10, paddingVertical: 12 },
})
