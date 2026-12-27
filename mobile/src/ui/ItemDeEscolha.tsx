import { Pressable, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { AmostraDeCor } from './AmostraDeCor'
import { Texto } from './Texto'

// Maior que o alvo mínimo: as opções vêm em lista, e o toque não pode cair na vizinha.
const ALVO_DA_OPCAO = 48

interface Props {
  rotulo: string
  /** Texto curto ao lado do rótulo (por exemplo, "padrão do clube"). */
  observacao?: string
  /** Uma cor (#RRGGBB) mostrada no fim da linha, só como desenho. */
  amostra?: string
  escolhido: boolean
  /** `radio` (padrão) é a escolha única e `checkbox` a múltipla: muda o papel e o formato do marcador. */
  papel?: 'radio' | 'checkbox'
  aoEscolher: () => void
  /** Bloqueia o toque (por exemplo, sem rede); só então o estado de acessibilidade diz "desabilitado". */
  desabilitado?: boolean
  testID?: string
}

export function ItemDeEscolha({
  rotulo,
  observacao,
  amostra,
  escolhido,
  papel = 'radio',
  aoEscolher,
  desabilitado,
  testID,
}: Props) {
  const { tema } = useMarca()
  return (
    <Pressable
      testID={testID}
      accessibilityRole={papel}
      accessibilityLabel={observacao ? `${rotulo}, ${observacao}` : rotulo}
      accessibilityState={desabilitado ? { checked: escolhido, disabled: true } : { checked: escolhido }}
      {...(desabilitado ? { disabled: true } : {})}
      onPress={aoEscolher}
      style={[estilos.item, desabilitado && estilos.desabilitado]}
    >
      <View
        style={[
          estilos.marcador,
          papel === 'checkbox' && estilos.marcadorQuadrado,
          { borderColor: escolhido ? tema.marcaAcento : tema.bordaCampo },
        ]}
      >
        {escolhido && (
          <View
            style={[
              estilos.ponto,
              papel === 'checkbox' && estilos.pontoQuadrado,
              { backgroundColor: tema.marcaAcento },
            ]}
          />
        )}
      </View>
      {/* Com a fonte grande, a observação desce para a linha de baixo em vez de espremer o rótulo. */}
      <View style={estilos.textos}>
        <Texto style={estilos.rotulo}>{rotulo}</Texto>
        {observacao && <Texto variante="suave">{observacao}</Texto>}
      </View>
      {amostra !== undefined && (
        <View style={estilos.amostra}>
          <AmostraDeCor cor={amostra} testID={testID && `${testID}-amostra`} />
        </View>
      )}
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  item: {
    minHeight: ALVO_DA_OPCAO,
    minWidth: ALVO_DA_OPCAO,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  // A mesma atenuação do botão desabilitado: vale para o marcador e o rótulo, não só a cor.
  desabilitado: { opacity: 0.5 },
  marcador: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  textos: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 },
  rotulo: { flexShrink: 1 },
  amostra: { marginLeft: 'auto' },
  marcadorQuadrado: { borderRadius: 4 },
  pontoQuadrado: { borderRadius: 2 },
})
