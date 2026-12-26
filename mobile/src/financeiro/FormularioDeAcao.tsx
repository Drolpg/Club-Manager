import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { components } from '@/api/esquema'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { dataParaApi } from '@/formatos/data'
import { valorParaApi } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, TEXTOS } from '@/textos'
import { Botao, Campo, CampoDeData, ItemDeEscolha, Secao, Texto, type Explicacao } from '@/ui'

import { useComandoDaCobranca, type PedidoDaCobranca } from './comandos'
import { useMotivosFinanceiro, type DetalheDaCobranca } from './consultas'
import { leuOutro, pagamentoAValidar, questionamentoAberto, useAoAbrir } from './decisaoSobreOLido'
import { mensagemDoErroDaCobranca } from './erros'
import { FalhaDaArea } from './FalhaDaArea'
import { textoDaAcaoDaCobranca } from './rotulos'
import { TIPOS_DE_DECISAO_DA_COBRANCA } from './tiposDeDecisao'

export type AcaoDeGestao =
  | 'validar_pagamento'
  | 'rejeitar_pagamento'
  | 'decidir_questionamento'
  | 'isentar'
  | 'cancelar'
  | 'perdoar'
  | 'renegociar'
  | 'manter_divida'
  | 'estornar'

type DecisaoQuest = components['schemas']['DecisaoEnum']

interface ParcelaDigitada {
  chave: number
  valor: string
  vencimento: string
}

const OPCOES_DECISAO: { codigo: DecisaoQuest; rotulo: string }[] = [
  { codigo: 'MANTER', rotulo: TEXTOS.decisaoManterCobranca },
  { codigo: 'ISENTAR', rotulo: TEXTOS.decisaoIsentarCobranca },
  { codigo: 'CANCELAR', rotulo: TEXTOS.decisaoCancelarCobranca },
]

// O que cada ação faz com a dívida e com o saldo. As outras já se explicam pelo nome.
const EXPLICACOES: Partial<Record<AcaoDeGestao, Explicacao>> = TEXTOS.explicacoes.campos

const LIMITE_TEXTO = 1000

function tipoDeDecisaoDaAcao(acao: AcaoDeGestao): string | null {
  if (acao === 'isentar') return null
  return TIPOS_DE_DECISAO_DA_COBRANCA[acao]
}

// Formulário inline das decisões da gestão (RNF-16): envia exatamente o que foi preenchido, sem somar
// parcelas nem decidir permissão no app.
export function FormularioDeAcao({
  detalhe,
  acao,
  aoFechar,
  aoConcluir,
  aoLerOutro,
}: {
  detalhe: DetalheDaCobranca
  acao: AcaoDeGestao
  aoFechar: () => void
  aoConcluir: () => void
  /** O que a pessoa leu foi trocado por outro: fecha a decisão com o motivo. */
  aoLerOutro: (mensagem: string) => void
}) {
  const conectado = useConectado()
  const tipoDeDecisao = tipoDeDecisaoDaAcao(acao)
  const motivos = useMotivosFinanceiro(tipoDeDecisao)
  const comando = useComandoDaCobranca(detalhe.id)
  const pagamentoId = useAoAbrir(pagamentoAValidar(detalhe))
  const questionamentoId = useAoAbrir(questionamentoAberto(detalhe))

  const [decisao, definirDecisao] = useState<DecisaoQuest | null>(null)
  const [motivoId, definirMotivoId] = useState<string | null>(null)
  const [texto, definirTexto] = useState('')
  const [justificativa, definirJustificativa] = useState('')
  const proximaChave = useRef(2)
  const [parcelas, definirParcelas] = useState<ParcelaDigitada[]>([{ chave: 1, valor: '', vencimento: '' }])
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()

  const campos = errosPorCampo(erroEnvio)
  const preenchido =
    Boolean(decisao || motivoId || texto || justificativa) ||
    parcelas.some((parcela) => parcela.valor || parcela.vencimento)
  usePerguntarAntesDeDescartar(preenchido && !comando.isPending)

  function montarPedido(): PedidoDaCobranca | null {
    switch (acao) {
      case 'validar_pagamento':
      case 'rejeitar_pagamento':
        return motivoId
          ? { acao, corpo: { motivo_id: motivoId, texto, ...(pagamentoId && { pagamento_id: pagamentoId }) } }
          : null
      case 'cancelar':
      case 'perdoar':
      case 'manter_divida':
        return motivoId ? { acao, corpo: { motivo_id: motivoId, texto } } : null
      case 'decidir_questionamento':
        return decisao && motivoId
          ? {
              acao,
              corpo: {
                decisao,
                motivo_id: motivoId,
                texto,
                ...(questionamentoId && { questionamento_id: questionamentoId }),
              },
            }
          : null
      case 'isentar':
        return justificativa.trim().length > 0 ? { acao, corpo: { justificativa } } : null
      case 'estornar':
        return motivoId && justificativa.trim().length > 0
          ? { acao, corpo: { motivo_id: motivoId, justificativa } }
          : null
      case 'renegociar':
        if (!motivoId || parcelas.length === 0) return null
        return {
          acao,
          corpo: {
            motivo_id: motivoId,
            texto,
            parcelas: parcelas.map((item) => ({
              valor: valorParaApi(item.valor) ?? '',
              vencimento: dataParaApi(item.vencimento),
            })),
          },
        }
    }
  }

  const pronto = montarPedido()

  async function confirmar() {
    if (!pronto) return
    definirErroEnvio(null)
    try {
      await comando.mutateAsync(pronto)
      aoConcluir()
    } catch (erro) {
      if (leuOutro(erro)) aoLerOutro(mensagemDoErroDaCobranca(erro))
      else definirErroEnvio(erro)
    }
  }

  function adicionarParcela() {
    const chave = proximaChave.current++
    definirParcelas((atuais) => [...atuais, { chave, valor: '', vencimento: '' }])
  }

  function removerParcela(chave: number) {
    definirParcelas((atuais) => (atuais.length > 1 ? atuais.filter((item) => item.chave !== chave) : atuais))
  }

  function atualizarParcela(chave: number, campo: 'valor' | 'vencimento', valor: string) {
    definirParcelas((atuais) =>
      atuais.map((item) => (item.chave === chave ? { ...item, [campo]: valor } : item)),
    )
  }

  const usaJustificativa = acao === 'isentar' || acao === 'estornar'
  const usaTextoOpcional = tipoDeDecisao !== null && acao !== 'estornar'

  return (
    <Secao titulo={textoDaAcaoDaCobranca(acao)} informacao={EXPLICACOES[acao]}>
      {acao === 'decidir_questionamento' && (
        <View style={estilos.grupo}>
          <Texto variante="forte">{TEXTOS.campoDecisao}</Texto>
          {OPCOES_DECISAO.map((opcao) => (
            <ItemDeEscolha
              key={opcao.codigo}
              rotulo={opcao.rotulo}
              escolhido={decisao === opcao.codigo}
              aoEscolher={() => definirDecisao(opcao.codigo)}
              testID={`decisao-${opcao.codigo}`}
            />
          ))}
          {(campos.decisao ?? []).map((erro) => (
            <Texto key={erro} variante="erro">
              {erro}
            </Texto>
          ))}
        </View>
      )}

      {tipoDeDecisao && (
        <View style={estilos.grupo}>
          <Texto variante="forte">{TEXTOS.campoMotivo}</Texto>
          {motivos.isError ? (
            <FalhaDaArea erro={motivos.error} aoTentar={() => void motivos.refetch()} />
          ) : motivos.isLoading ? (
            <Texto variante="suave">{TEXTOS.carregando}</Texto>
          ) : (
            <>
              {!motivoId && <Texto variante="suave">{TEXTOS.escolhaUmMotivo}</Texto>}
              {(motivos.data ?? []).map((item) => (
                <ItemDeEscolha
                  key={item.id}
                  rotulo={item.texto}
                  escolhido={motivoId === item.id}
                  aoEscolher={() => definirMotivoId(item.id)}
                  testID={`motivo-${item.id}`}
                />
              ))}
            </>
          )}
          {(campos.motivo_id ?? []).map((erro) => (
            <Texto key={erro} variante="erro">
              {erro}
            </Texto>
          ))}
        </View>
      )}

      {usaTextoOpcional && (
        <Campo
          rotulo={TEXTOS.campoTextoOpcional}
          valor={texto}
          aoMudar={definirTexto}
          multiline
          maxLength={LIMITE_TEXTO}
          erros={campos.texto}
          testID={`acao-texto-${acao}`}
        />
      )}

      {usaJustificativa && (
        <Campo
          rotulo={TEXTOS.campoJustificativa}
          valor={justificativa}
          aoMudar={definirJustificativa}
          multiline
          maxLength={LIMITE_TEXTO}
          erros={campos.justificativa}
          testID={`acao-justificativa-${acao}`}
        />
      )}

      {acao === 'renegociar' && (
        <View style={estilos.grupo}>
          <Texto variante="forte">{TEXTOS.secaoParcelas}</Texto>
          {parcelas.map((parcela, indice) => {
            const numero = indice + 1
            return (
              <View key={parcela.chave} style={estilos.parcela}>
                <Campo
                  rotulo={TEXTOS.valorDaParcela(numero)}
                  valor={parcela.valor}
                  aoMudar={(valor) => atualizarParcela(parcela.chave, 'valor', valor)}
                  keyboardType="decimal-pad"
                  testID={`parcela-valor-${numero}`}
                />
                <CampoDeData
                  rotulo={TEXTOS.vencimentoDaParcela(numero)}
                  valor={parcela.vencimento}
                  aoMudar={(valor) => atualizarParcela(parcela.chave, 'vencimento', valor)}
                  limite="desde-hoje"
                  testID={`parcela-vencimento-${numero}`}
                />
                {parcelas.length > 1 && (
                  <Botao
                    rotulo={TEXTOS.removerParcela}
                    variante="secundario"
                    aoTocar={() => removerParcela(parcela.chave)}
                    testID={`parcela-remover-${numero}`}
                  />
                )}
              </View>
            )
          })}
          <Botao
            rotulo={TEXTOS.adicionarParcela}
            variante="secundario"
            aoTocar={adicionarParcela}
            testID="parcela-adicionar"
          />
          {(campos.parcelas ?? []).map((erro) => (
            <Texto key={erro} variante="erro">
              {erro}
            </Texto>
          ))}
        </View>
      )}

      {erroEnvio !== null && <Texto variante="erro">{mensagemDoErroDaCobranca(erroEnvio)}</Texto>}

      <View style={estilos.botoes}>
        <Botao
          rotulo={TEXTOS.confirmar}
          aoTocar={() => void travar(confirmar)}
          desabilitado={!conectado || comando.isPending || !pronto}
          testID={`acao-confirmar-${acao}`}
        />
        <Botao
          rotulo={TEXTOS.fechar}
          variante="secundario"
          aoTocar={aoFechar}
          testID={`acao-fechar-${acao}`}
        />
      </View>
    </Secao>
  )
}

const estilos = StyleSheet.create({
  grupo: { gap: 8 },
  parcela: { gap: 8 },
  botoes: { gap: 8 },
})
