import { StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

// O rodapé de confirmação e fechamento de um formulário dentro do detalhe do comunicado.
export function RodapeDeAcao({
  acao,
  pendente,
  erro,
  aoConfirmar,
  aoFechar,
}: {
  acao: string
  pendente: boolean
  erro: unknown
  aoConfirmar: () => void
  aoFechar: () => void
}) {
  const conectado = useConectado()
  const temErroDeCampo = Object.keys(errosPorCampo(erro)).length > 0
  return (
    <View style={estilos.rodape}>
      {erro !== null && !temErroDeCampo && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
      <Botao
        rotulo={TEXTOS.confirmar}
        aoTocar={aoConfirmar}
        desabilitado={!conectado || pendente}
        testID={`comunicado-confirmar-${acao}`}
      />
      <Botao
        rotulo={TEXTOS.fechar}
        variante="secundario"
        aoTocar={aoFechar}
        testID={`comunicado-fechar-${acao}`}
      />
    </View>
  )
}

const estilos = StyleSheet.create({ rodape: { gap: 8 } })
