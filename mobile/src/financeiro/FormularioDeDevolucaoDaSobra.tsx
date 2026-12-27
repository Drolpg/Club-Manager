import { useState } from 'react'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { dataParaApi } from '@/formatos/data'
import { valorParaApi } from '@/formatos/dinheiro'
import { errosPorCampo, TEXTOS } from '@/textos'
import { Campo, CampoDeData, Secao } from '@/ui'

import { useComandoDaSaida } from './comandosDeSaidas'
import { EmNomeDe } from './EmNomeDe'
import { EscolhaDeComprovante, useEscolhaDoComprovante } from './EscolhaDeComprovante'
import { LIMITE_TEXTO, Rodape, type PropsDoFormulario } from './FormulariosDeEnvioEPrestacao'
import { textoDaAcaoDaSaida } from './rotulos'

// A resposta é a entrada criada para validação; sem comprovante nem evidência, a API devolve o erro no campo
// (RNF-16). A data vazia fica a cargo da API, que usa a de hoje.
export function FormularioDeDevolucaoDaSobra({
  detalhe,
  comprovanteInicial,
  erroInicial,
  aoFechar,
  aoConcluir,
}: PropsDoFormulario) {
  const comando = useComandoDaSaida(detalhe.id)
  const escolha = useEscolhaDoComprovante(comprovanteInicial, erroInicial)
  const [valor, definirValor] = useState('')
  const [data, definirData] = useState('')
  const [evidencia, definirEvidencia] = useState('')
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const campos = errosPorCampo(erroEnvio)
  const preenchido = Boolean(valor || data || evidencia || escolha.comprovante)
  usePerguntarAntesDeDescartar(preenchido && !comando.isPending)

  async function confirmar() {
    definirErroEnvio(null)
    try {
      await comando.mutateAsync({
        acao: 'devolver_sobra',
        valor: valorParaApi(valor) ?? '',
        data: dataParaApi(data) || null,
        evidenciaTexto: evidencia,
        comprovante: escolha.comprovante,
      })
      escolha.descartarEnviado()
      aoConcluir(TEXTOS.devolucaoRegistrada)
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  return (
    <Secao titulo={textoDaAcaoDaSaida('devolver_sobra')} informacao={TEXTOS.explicacoes.campos.sobra}>
      <EmNomeDe solicitante={detalhe.solicitante} />
      <Campo
        rotulo={TEXTOS.campoValorDevolvido}
        valor={valor}
        aoMudar={definirValor}
        keyboardType="decimal-pad"
        erros={campos.valor}
        testID="saida-devolucao-valor"
      />
      <CampoDeData
        rotulo={TEXTOS.campoDataOpcional}
        valor={data}
        aoMudar={definirData}
        erros={campos.data}
        limite="ate-hoje"
        opcional
        testID="saida-devolucao-data"
      />
      <Campo
        rotulo={TEXTOS.campoEvidenciaTexto}
        informacao={TEXTOS.explicacoes.campos.evidencia}
        dica={TEXTOS.dicaDaEvidencia}
        valor={evidencia}
        aoMudar={definirEvidencia}
        multiline
        maxLength={LIMITE_TEXTO}
        erros={campos.evidencia_texto}
        testID="saida-devolucao-evidencia"
      />
      <EscolhaDeComprovante
        escolha={escolha}
        rotulo={TEXTOS.campoComprovanteOpcional}
        erros={campos.comprovante}
        prefixo="saida-devolucao"
        comAviso
      />
      <Rodape
        acao="devolver_sobra"
        pronto={Boolean(valor.trim())}
        pendente={comando.isPending}
        erro={erroEnvio}
        aoConfirmar={() => void travar(confirmar)}
        aoFechar={aoFechar}
      />
    </Secao>
  )
}
