import { StyleSheet, View } from 'react-native'

import { EscolhaDeComprovante, type EscolhaDoComprovante } from '@/financeiro/EscolhaDeComprovante'
import { TEXTOS } from '@/textos'
import { Texto } from '@/ui'

// O aviso de dado pessoal e a escolha do arquivo (câmera, galeria ou arquivo) do documento e da ata: o
// aviso é o do site, antes do arquivo, porque o documento fica visível a todos que leem a gestão (RNF-07).
export function CamposDoArquivo({
  escolha,
  erros,
  prefixo,
}: {
  escolha: EscolhaDoComprovante
  erros: string[] | undefined
  prefixo: string
}) {
  return (
    <View style={estilos.grupo}>
      <Texto variante="suave" testID="documento-aviso">
        {TEXTOS.avisoDeDadoPessoal}
      </Texto>
      <EscolhaDeComprovante
        escolha={escolha}
        rotulo={TEXTOS.campoArquivo}
        erros={erros}
        prefixo={prefixo}
        textoEscolhido={TEXTOS.arquivoEscolhido}
        emCartao
      />
    </View>
  )
}

const estilos = StyleSheet.create({ grupo: { gap: 8 } })
