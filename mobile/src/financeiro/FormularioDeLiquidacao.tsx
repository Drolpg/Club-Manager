import { useState } from 'react'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { errosPorCampo, TEXTOS } from '@/textos'
import { Campo, Secao } from '@/ui'

import { useComandoDaSaida } from './comandosDeSaidas'
import { LIMITE_TEXTO, Rodape, type PropsDoFormulario } from './FormulariosDeEnvioEPrestacao'
import { textoDaAcaoDaSaida } from './rotulos'

// A API decide se a justificativa é exigida (gasto acima do enviado sem reembolso) e devolve o erro no campo
// ou o código (RNF-16); o app envia o que foi digitado, mesmo vazio.
export function FormularioDeLiquidacao({ detalhe, aoFechar, aoConcluir }: PropsDoFormulario) {
  const comando = useComandoDaSaida(detalhe.id)
  const [justificativa, definirJustificativa] = useState('')
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const campos = errosPorCampo(erroEnvio)
  usePerguntarAntesDeDescartar(justificativa !== '' && !comando.isPending)

  async function confirmar() {
    definirErroEnvio(null)
    try {
      await comando.mutateAsync({ acao: 'liquidar', justificativa })
      aoConcluir(TEXTOS.saidaAtualizada)
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  return (
    <Secao titulo={textoDaAcaoDaSaida('liquidar')}>
      <Campo
        rotulo={TEXTOS.campoJustificativaDaLiquidacao}
        valor={justificativa}
        aoMudar={definirJustificativa}
        multiline
        maxLength={LIMITE_TEXTO}
        erros={campos.justificativa}
        testID="saida-liquidacao-justificativa"
      />
      <Rodape
        acao="liquidar"
        pronto
        pendente={comando.isPending}
        erro={erroEnvio}
        aoConfirmar={() => void travar(confirmar)}
        aoFechar={aoFechar}
      />
    </Secao>
  )
}
