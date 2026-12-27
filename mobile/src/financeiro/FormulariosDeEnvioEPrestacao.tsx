import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { reais, valorParaApi } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Secao, Texto } from '@/ui'

import { useComandoDaSaida } from './comandosDeSaidas'
import type { DetalheDaSaida } from './consultasDeSaidas'
import { EmNomeDe } from './EmNomeDe'
import { EscolhaDeComprovante, useEscolhaDoComprovante } from './EscolhaDeComprovante'
import { textoDaAcaoDaSaida } from './rotulos'

export const LIMITE_TEXTO = 1000

export interface PropsDoFormulario {
  detalhe: DetalheDaSaida
  comprovanteInicial: ComprovanteEscolhido | null
  erroInicial: string | null
  aoFechar: () => void
  aoConcluir: (texto: string) => void
  /** A prestação que a pessoa leu foi trocada por outra: fecha a decisão com o motivo. */
  aoLerOutro: (mensagem: string) => void
}

export function Rodape({
  acao,
  pronto,
  pendente,
  erro,
  aoConfirmar,
  aoFechar,
}: {
  acao: string
  pronto: boolean
  pendente: boolean
  erro: unknown
  aoConfirmar: () => void
  aoFechar: () => void
}) {
  const conectado = useConectado()
  return (
    <>
      {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
      <View style={estilos.grupo}>
        <Botao
          rotulo={TEXTOS.confirmar}
          aoTocar={aoConfirmar}
          desabilitado={!conectado || pendente || !pronto}
          testID={`saida-confirmar-${acao}`}
        />
        <Botao
          rotulo={TEXTOS.fechar}
          variante="secundario"
          aoTocar={aoFechar}
          testID={`saida-fechar-${acao}`}
        />
      </View>
    </>
  )
}

// O complemento a enviar vem pronto da API; sem ele, é o envio inicial. A exigência do comprovante é
// conferida pela API, que devolve o erro no campo (RNF-16).
export function FormularioDeEnvio({
  detalhe,
  comprovanteInicial,
  erroInicial,
  aoFechar,
  aoConcluir,
}: PropsDoFormulario) {
  const comando = useComandoDaSaida(detalhe.id)
  const escolha = useEscolhaDoComprovante(comprovanteInicial, erroInicial)
  const [valor, definirValor] = useState('')
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const campos = errosPorCampo(erroEnvio)
  usePerguntarAntesDeDescartar(Boolean(valor || escolha.comprovante) && !comando.isPending)
  const complemento = detalhe.complemento_a_enviar

  async function confirmar() {
    definirErroEnvio(null)
    try {
      await comando.mutateAsync({
        acao: 'enviar_recurso',
        valor: valorParaApi(valor) ?? '',
        complementoId: complemento?.id ?? null,
        comprovante: escolha.comprovante,
      })
      escolha.descartarEnviado()
      aoConcluir(TEXTOS.saidaAtualizada)
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  return (
    <Secao titulo={textoDaAcaoDaSaida('enviar_recurso')}>
      {complemento && <Texto variante="forte">{TEXTOS.complementoAprovado(reais(complemento.valor))}</Texto>}
      <Campo
        rotulo={TEXTOS.campoValorEnviado}
        valor={valor}
        aoMudar={definirValor}
        keyboardType="decimal-pad"
        erros={campos.valor}
        testID="saida-envio-valor"
      />
      <EscolhaDeComprovante
        escolha={escolha}
        rotulo={TEXTOS.campoComprovanteDoEnvio}
        erros={campos.comprovante}
        prefixo="saida-envio"
        comAviso
      />
      <Rodape
        acao="enviar_recurso"
        pronto={Boolean(valor.trim())}
        pendente={comando.isPending}
        erro={erroEnvio}
        aoConfirmar={() => void travar(confirmar)}
        aoFechar={aoFechar}
      />
    </Secao>
  )
}

// Zero, com ou sem casas: o gasto que não aconteceu.
const ZERO = /^0+([.,]0*)?$/

// Sem comprovante nem descrição, a API devolve o erro no campo (RNF-16). O gasto zero não tem comprovante: o
// motivo é pedido antes do envio.
export function FormularioDePrestacao({
  detalhe,
  comprovanteInicial,
  erroInicial,
  aoFechar,
  aoConcluir,
}: PropsDoFormulario) {
  const comando = useComandoDaSaida(detalhe.id)
  const escolha = useEscolhaDoComprovante(comprovanteInicial, erroInicial)
  const [valor, definirValor] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const campos = errosPorCampo(erroEnvio)
  const semGasto = ZERO.test(valor.trim())
  usePerguntarAntesDeDescartar(Boolean(valor || descricao || escolha.comprovante) && !comando.isPending)

  async function confirmar() {
    definirErroEnvio(null)
    try {
      await comando.mutateAsync({
        acao: 'prestar_contas',
        valor: valorParaApi(valor) ?? '',
        descricao,
        comprovante: escolha.comprovante,
      })
      escolha.descartarEnviado()
      aoConcluir(TEXTOS.saidaAtualizada)
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  return (
    <Secao titulo={textoDaAcaoDaSaida('prestar_contas')}>
      <EmNomeDe solicitante={detalhe.solicitante} />
      <Campo
        rotulo={TEXTOS.campoTotalGasto}
        dica={TEXTOS.dicaDoGastoZero}
        valor={valor}
        aoMudar={definirValor}
        keyboardType="decimal-pad"
        erros={campos.valor}
        testID="saida-prestacao-valor"
      />
      <Campo
        rotulo={TEXTOS.campoDescricaoOuJustificativa}
        informacao={TEXTOS.explicacoes.campos.descricaoDaPrestacao}
        dica={semGasto ? TEXTOS.dicaDoMotivoDoGastoZero : undefined}
        valor={descricao}
        aoMudar={definirDescricao}
        multiline
        maxLength={LIMITE_TEXTO}
        erros={campos.descricao}
        testID="saida-prestacao-descricao"
      />
      <EscolhaDeComprovante
        escolha={escolha}
        rotulo={TEXTOS.campoComprovanteOpcional}
        erros={campos.comprovante}
        prefixo="saida-prestacao"
        comAviso
      />
      <Rodape
        acao="prestar_contas"
        pronto={Boolean(valor.trim()) && (!semGasto || Boolean(descricao.trim()))}
        pendente={comando.isPending}
        erro={erroEnvio}
        aoConfirmar={() => void travar(confirmar)}
        aoFechar={aoFechar}
      />
    </Secao>
  )
}

const estilos = StyleSheet.create({ grupo: { gap: 8 } })
