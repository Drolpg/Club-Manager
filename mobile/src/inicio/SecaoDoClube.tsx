import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { useVeDocumentos } from '@/documentos/acoesGerais'
import { useVeEventos } from '@/eventos/acoesGerais'
import { TEXTOS } from '@/textos'
import { Botao, Secao } from '@/ui'

// As áreas do clube no "Início", cada uma só pelo que a API informa nas ações gerais (ADR-026, RNF-16).
// Sem nenhuma área, a seção não aparece.
export function SecaoDoClube() {
  const veEventos = useVeEventos()
  const veDocumentos = useVeDocumentos()
  if (!veEventos && !veDocumentos) return null
  return (
    <View style={estilos.secao} testID="inicio-clube">
      <Secao titulo={TEXTOS.secaoClube}>
        {veEventos && (
          <Botao
            rotulo={TEXTOS.inicioEventos}
            variante="secundario"
            aoTocar={() => router.push('/eventos')}
            testID="inicio-eventos"
          />
        )}
        {veDocumentos && (
          <Botao
            rotulo={TEXTOS.inicioDocumentos}
            variante="secundario"
            aoTocar={() => router.push('/documentos')}
            testID="inicio-documentos"
          />
        )}
      </Secao>
    </View>
  )
}

const estilos = StyleSheet.create({ secao: { alignSelf: 'stretch' } })
