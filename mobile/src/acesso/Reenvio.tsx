import { useState } from 'react'

import { useApi } from '@/api/ProvedorDaApi'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { reenviarVerificacao } from './chamadas'

type Resposta = { tipo: 'feito' } | { tipo: 'erro'; erro: unknown }

// O reenvio do link de verificação, na entrada e em "Verifique seu e-mail". Toda resposta da API mostra a
// mesma frase, exista ou não a conta; só a falta de rede, o limite e o erro do servidor mostram outro texto,
// que não fala da conta (RN-025).
export function Reenvio({
  identificador,
  rotulo,
  testID,
}: {
  identificador: string
  rotulo: string
  testID: string
}) {
  const api = useApi()
  const conectado = useConectado()
  const [enviando, definirEnviando] = useState(false)
  const [resposta, definirResposta] = useState<Resposta | null>(null)

  async function reenviar() {
    definirResposta(null)
    definirEnviando(true)
    try {
      await reenviarVerificacao(api, identificador)
      definirResposta({ tipo: 'feito' })
    } catch (erro) {
      definirResposta({ tipo: 'erro', erro })
    } finally {
      definirEnviando(false)
    }
  }

  return (
    <>
      <Botao
        rotulo={rotulo}
        variante="secundario"
        aoTocar={() => void reenviar()}
        desabilitado={enviando || !conectado}
        testID={testID}
      />
      {resposta?.tipo === 'feito' && (
        <Texto accessibilityRole="alert" testID={`${testID}-feito`}>
          {TEXTOS.reenvioFeito}
        </Texto>
      )}
      {resposta?.tipo === 'erro' && (
        <Texto variante="erro" accessibilityRole="alert" testID={`${testID}-erro`}>
          {mensagemDoErro(resposta.erro)}
        </Texto>
      )}
    </>
  )
}
