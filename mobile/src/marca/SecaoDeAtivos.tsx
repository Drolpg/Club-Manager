import { Image, StyleSheet, View } from 'react-native'

import { useApi } from '@/api/ProvedorDaApi'
import { TEXTOS } from '@/textos'
import { Botao, GrupoDeBotoes, Secao, Texto } from '@/ui'
import { useNovaTentativa } from '@/ui/useNovaTentativa'

import {
  SLOTS_DE_MARCA,
  urlDoSlot,
  type ConfiguracaoDaMarca,
  type Pendentes,
  type SlotDeMarca,
} from './gestao'
import { escudoNaApi, useMarca } from './ProvedorDeMarca'

// O escudo padrão é uma imagem do próprio projeto, sem identidade de clube (RNF-12).
const ESCUDO_PADRAO = require('../../assets/escudo-padrao.png')

interface Props {
  vigente: ConfiguracaoDaMarca
  pendentes: Pendentes
  bloqueado: boolean
  aoEnviar: (slot: SlotDeMarca) => void
  aoRemover: (slot: SlotDeMarca) => void
}

function Miniatura(props: { endereco: string | null; padrao: number | null; rotulo: string }) {
  const { falhou, aoFalhar } = useNovaTentativa(props.endereco)
  const fonte = props.endereco && !falhou ? { uri: props.endereco } : props.padrao
  if (!fonte) return null
  return (
    <Image
      accessible
      accessibilityRole="image"
      accessibilityLabel={props.rotulo}
      source={fonte}
      onError={aoFalhar}
      style={estilos.miniatura}
      resizeMode="contain"
    />
  )
}

/** Os oito slots de imagem. Um envio só aparece na interface depois de salvo (ADR-021). */
export function SecaoDeAtivos({ vigente, pendentes, bloqueado, aoEnviar, aoRemover }: Props) {
  const api = useApi()
  const { tema } = useMarca()
  const textos = TEXTOS.marca

  return (
    <Secao titulo={textos.ativos}>
      <Texto variante="suave">{textos.ativosExplicacao}</Texto>
      {SLOTS_DE_MARCA.map((item) => {
        const { chave, rotulo, limite } = item
        const pendente = pendentes[chave]
        const vinculada = urlDoSlot(vigente, chave)
        const endereco = escudoNaApi(api.endereco, vinculada)
        const removivel = pendente !== undefined ? pendente !== null : vinculada !== null
        return (
          <View
            key={chave}
            testID={`slot-${chave}`}
            style={[estilos.slot, { borderColor: tema.cartaoBorda }]}
          >
            <Texto variante="forte">{rotulo}</Texto>
            <Texto variante="suave">{limite}</Texto>
            {pendente === undefined && (
              <Miniatura
                endereco={endereco}
                padrao={chave === 'escudo' ? ESCUDO_PADRAO : null}
                rotulo={chave === 'escudo' ? TEXTOS.escudoDoClube : rotulo}
              />
            )}
            {pendente && <Texto>{textos.enviadoNoSlot(pendente.largura, pendente.altura)}</Texto>}
            {pendente === null && <Texto>{textos.remocaoNoSlot}</Texto>}
            <GrupoDeBotoes>
              <Botao
                rotulo={textos.enviar(rotulo)}
                variante="secundario"
                aoTocar={() => aoEnviar(item)}
                desabilitado={bloqueado}
                testID={`marca-enviar-${chave}`}
              />
              {removivel && (
                <Botao
                  rotulo={textos.remover(rotulo)}
                  variante="perigo"
                  aoTocar={() => aoRemover(item)}
                  desabilitado={bloqueado}
                  testID={`marca-remover-${chave}`}
                />
              )}
            </GrupoDeBotoes>
          </View>
        )
      })}
    </Secao>
  )
}

const estilos = StyleSheet.create({
  slot: { gap: 8, borderTopWidth: 1, paddingTop: 12 },
  miniatura: { width: 72, height: 72 },
})
