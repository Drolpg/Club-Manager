import { StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

// O fim de uma seção em páginas: "Carregar mais" ou, se a página falhou, o erro e "Tentar de novo" (RF-171).
// Quem chama só o põe quando há mais: num cartão de linhas, um pedaço vazio deixaria a divisória solta.
export function PaginasSeguintes({
  rotulo,
  erro,
  carregando,
  aoCarregar,
}: {
  rotulo: string
  erro: unknown
  carregando: boolean
  aoCarregar: () => void
}) {
  const conectado = useConectado()
  return (
    <View style={estilos.fim}>
      {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
      <Botao
        rotulo={erro !== null ? TEXTOS.tentarDeNovo : rotulo}
        variante="secundario"
        aoTocar={aoCarregar}
        desabilitado={!conectado || carregando}
      />
    </View>
  )
}

const estilos = StyleSheet.create({ fim: { paddingVertical: 12, gap: 12 } })
