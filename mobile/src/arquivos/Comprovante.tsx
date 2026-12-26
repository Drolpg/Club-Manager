import { LinhaDeAnexo } from '@/ui'
import { TEXTOS } from '@/textos'

import { nomeLegivelDoAnexo } from './nomeLegivel'
import { useAbrirArquivo, type Baixar } from './useAbrirArquivo'

interface Props {
  nome: string | null | undefined
  /** O rótulo lido do botão, com o nome do arquivo quando ele é legível. */
  rotulo: (nome: string | null) => string
  baixar: Baixar
  textoDoErro?: (erro: unknown) => string
  testID: string
}

// Só aparece quando a API diz que o comprovante está disponível a quem vê a tela.
export function Comprovante({ nome, rotulo, baixar, textoDoErro, testID }: Props) {
  const { abrindo, erro, abrir } = useAbrirArquivo(baixar, textoDoErro)
  const visivel = nomeLegivelDoAnexo(nome)
  return (
    <LinhaDeAnexo
      nome={visivel ?? TEXTOS.formaComprovante}
      rotulo={rotulo(visivel)}
      aoAbrir={abrir}
      abrindo={abrindo}
      erro={erro}
      testID={testID}
    />
  )
}
