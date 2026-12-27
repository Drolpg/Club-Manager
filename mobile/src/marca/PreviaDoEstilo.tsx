import { StyleSheet, View } from 'react-native'

import { BarraRepartida } from '@/painel/BarraRepartida'
import { TEXTOS } from '@/textos'
import { Cartao, DesenhoDeBotao, Destaque, LinhaDeItem, Selo, Texto, useLetraGrande } from '@/ui'

import type { Aparencia } from './estilos'
import { ComAparencia, useMarca } from './ProvedorDeMarca'

const { exemplo } = TEXTOS.estilos

/**
 * O Início em miniatura nas cores de um estilo (RF-188), com dados de exemplo fixos. Só desenho: o leitor de
 * tela não lê valores inventados, e os avisos sobre a cor ficam escritos fora daqui.
 */
export function PreviaDoEstilo({ aparencia }: { aparencia: Aparencia }) {
  return (
    <ComAparencia aparencia={aparencia}>
      <Inicio />
    </ComAparencia>
  )
}

function Inicio() {
  const { tema } = useMarca()
  const letraGrande = useLetraGrande()
  return (
    <View
      testID="previa-do-estilo"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.tela, { backgroundColor: tema.telaFundo, borderColor: tema.cartaoBorda }]}
    >
      <Texto variante="saudacao">{exemplo.saudacao}</Texto>
      <Destaque rotulo={TEXTOS.painel.saldoLivre} valor={exemplo.saldo}>
        <View style={estilos.barra}>
          <BarraRepartida
            testID="previa-saldo"
            noDestaque
            series={[
              { nome: 'saldo-livre', cor: 'destaqueAcao', parte: 900 },
              { nome: 'comprometido', cor: 'destaqueAviso', parte: 100 },
            ]}
          />
        </View>
      </Destaque>
      <View testID="previa-numeros" style={[estilos.numeros, letraGrande ? estilos.coluna : estilos.linha]}>
        <Numero nome={exemplo.entradas} valor={exemplo.valorDasEntradas} cor={tema.ok} />
        <Numero nome={exemplo.saidas} valor={exemplo.valorDasSaidas} cor={tema.erro} />
      </View>
      <Cartao tipo="linhas">
        {exemplo.cobrancas.map(({ titulo, valor, situacao, tom }) => (
          <LinhaDeItem
            key={titulo}
            icone="wallet-outline"
            titulo={titulo}
            valor={valor}
            aoLado={<Selo texto={situacao} tom={tom} />}
          />
        ))}
      </Cartao>
      <DesenhoDeBotao rotulo={TEXTOS.pedirGasto} />
    </View>
  )
}

function Numero({ nome, valor, cor }: { nome: string; valor: string; cor: string }) {
  return (
    <View style={estilos.numero}>
      <Cartao tipo="numero">
        <Texto variante="suave">{nome}</Texto>
        <Texto variante="numero" numberOfLines={1} adjustsFontSizeToFit style={{ color: cor }}>
          {valor}
        </Texto>
      </Cartao>
    </View>
  )
}

const estilos = StyleSheet.create({
  tela: { alignSelf: 'stretch', overflow: 'hidden', borderWidth: 1, borderRadius: 22, padding: 12, gap: 12 },
  barra: { marginTop: 14 },
  numeros: { gap: 12 },
  linha: { flexDirection: 'row' },
  coluna: { flexDirection: 'column' },
  // Na coluna, a base zero achataria o cartão: só cresce.
  numero: { flexGrow: 1, flexShrink: 1 },
})
