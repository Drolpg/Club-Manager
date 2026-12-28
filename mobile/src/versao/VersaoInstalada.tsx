import Constants from 'expo-constants'

import { TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { usePaginaDoAplicativo, useVersaoNova } from './versaoNova'

/** A versão do app, em "Mais", e o caminho para a nova, se houver. Aqui o aviso não é adiado. */
export function VersaoInstalada() {
  const nova = useVersaoNova()
  const { abrir, falhou } = usePaginaDoAplicativo()
  const instalada = Constants.expoConfig?.version ?? ''
  if (!nova) return <Texto>{TEXTOS.versao(instalada)}</Texto>
  return (
    <>
      <Texto>{TEXTOS.versaoNova.emMais(instalada, nova.versao)}</Texto>
      {falhou && (
        <Texto variante="erro" accessibilityRole="alert">
          {TEXTOS.versaoNova.navegadorNaoAbriu}
        </Texto>
      )}
      <Botao
        rotulo={TEXTOS.versaoNova.ver}
        variante="secundario"
        aoTocar={() => void abrir()}
        testID="mais-versao-nova"
      />
    </>
  )
}
