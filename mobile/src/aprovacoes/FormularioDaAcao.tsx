import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { valorParaApi } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, ComInformacao, ItemDeEscolha, Texto } from '@/ui'

import { useComando, type Acao, type Pedido } from './comandos'
import { useMotivos, type Detalhe } from './consultas'

// Os tipos de decisão do motor, para carregar os motivos de cada decisão (RN-011).
const TIPO_DE_DECISAO: Partial<Record<Acao, string>> = {
  aprovar: 'solicitacao.aprovar',
  contestar: 'solicitacao.contestar',
  recusar: 'solicitacao.recusar',
}

const LIMITE = 1000

interface Props {
  acao: Acao
  detalhe: Detalhe
  aoConcluir: () => void
  aoFechar: () => void
}

/**
 * O formulário de uma ação. Os campos obrigatórios só bloqueiam "Confirmar", para não enviar um pedido que a
 * API recusaria; quem decide se o pedido vale é a API.
 */
export function FormularioDaAcao({ acao, detalhe, aoConcluir, aoFechar }: Props) {
  const conectado = useConectado()
  const tipoDeDecisao = TIPO_DE_DECISAO[acao] ?? null
  const motivos = useMotivos(tipoDeDecisao)
  const comando = useComando(detalhe.id)
  const travar = useTravaDeEnvio()
  // A decisão vale para a versão que estava na tela ao abrir o formulário. Se o detalhe passa a ter outra, só
  // a pessoa, depois de conferir, troca a que vai no pedido.
  const [versaoLida, definirVersaoLida] = useState(detalhe.numero_da_versao_atual)
  const mudou = tipoDeDecisao !== null && versaoLida !== detalhe.numero_da_versao_atual
  const [motivoId, definirMotivoId] = useState<string | null>(null)
  const [texto, definirTexto] = useState('')
  const [mensagem, definirMensagem] = useState('')
  const [teto, definirTeto] = useState('')
  const [justificativa, definirJustificativa] = useState('')
  const [motivo, definirMotivo] = useState('')
  const campos = errosPorCampo(comando.error)
  const preenchido = Boolean(motivoId || texto || mensagem || teto || justificativa || motivo)
  usePerguntarAntesDeDescartar(preenchido && !comando.isPending)

  function pedido(): Pedido | null {
    switch (acao) {
      case 'aprovar':
      case 'recusar':
        return motivoId ? { acao, corpo: { versao: versaoLida, motivo_id: motivoId, texto } } : null
      case 'contestar':
        return motivoId && mensagem.trim()
          ? {
              acao,
              corpo: {
                versao: versaoLida,
                motivo_id: motivoId,
                texto,
                mensagem,
                teto_sugerido: valorParaApi(teto),
              },
            }
          : null
      case 'reabrir':
        return justificativa.trim() ? { acao, corpo: { justificativa } } : null
      case 'cancelar':
        return motivo.trim() ? { acao, corpo: { motivo } } : null
      case 'retirar':
        return { acao }
    }
  }

  const pronto = pedido()

  return (
    <View style={estilos.formulario} testID="formulario-da-acao">
      <ComInformacao informacao={acao === 'contestar' ? TEXTOS.explicacoes.campos.contestar : undefined}>
        <Texto variante="subtitulo" accessibilityRole="header">
          {TEXTOS.acoesDaSolicitacao[acao]}
        </Texto>
      </ComInformacao>
      {tipoDeDecisao && (
        <View style={estilos.grupo}>
          <Texto variante="forte">{TEXTOS.campoMotivo}</Texto>
          {motivos.isError && (
            <FalhaDaArea erro={motivos.error} aoTentar={() => void motivos.refetch()} />
          )}
          {!motivos.isError && !motivoId && <Texto variante="suave">{TEXTOS.escolhaUmMotivo}</Texto>}
          {(motivos.data ?? []).map((item) => (
            <ItemDeEscolha
              key={item.id}
              rotulo={item.texto}
              escolhido={motivoId === item.id}
              aoEscolher={() => definirMotivoId(item.id)}
              testID={`motivo-${item.id}`}
            />
          ))}
          {(campos.motivo_id ?? []).map((erro) => (
            <Texto key={erro} variante="erro">
              {erro}
            </Texto>
          ))}
        </View>
      )}
      {acao === 'contestar' && (
        <Campo
          rotulo={TEXTOS.campoMensagemAoSolicitante}
          valor={mensagem}
          aoMudar={definirMensagem}
          erros={campos.mensagem}
          maxLength={LIMITE}
          multiline
        />
      )}
      {acao === 'contestar' && detalhe.tem_valor && (
        <Campo
          rotulo={TEXTOS.campoTetoSugerido}
          valor={teto}
          aoMudar={definirTeto}
          erros={campos.teto_sugerido}
          keyboardType="decimal-pad"
        />
      )}
      {tipoDeDecisao && (
        <Campo
          rotulo={TEXTOS.campoTextoOpcional}
          valor={texto}
          aoMudar={definirTexto}
          erros={campos.texto}
          maxLength={LIMITE}
          multiline
        />
      )}
      {acao === 'reabrir' && (
        <Campo
          rotulo={TEXTOS.campoJustificativa}
          valor={justificativa}
          aoMudar={definirJustificativa}
          erros={campos.justificativa}
          maxLength={LIMITE}
          multiline
        />
      )}
      {acao === 'cancelar' && (
        <Campo
          rotulo={TEXTOS.campoMotivoDoCancelamento}
          valor={motivo}
          aoMudar={definirMotivo}
          erros={campos.motivo}
          maxLength={LIMITE}
          multiline
        />
      )}
      {acao === 'retirar' && <Texto>{TEXTOS.avisoRetirar}</Texto>}
      {mudou ? (
        <View style={estilos.botoes}>
          <Texto variante="erro" accessibilityRole="alert" accessibilityLiveRegion="assertive">
            {TEXTOS.pedidoMudou}
          </Texto>
          <Botao
            rotulo={TEXTOS.jaConferiAVersao}
            variante="secundario"
            aoTocar={() => {
              definirVersaoLida(detalhe.numero_da_versao_atual)
              comando.reset()
            }}
            testID="acao-ja-conferi"
          />
        </View>
      ) : (
        comando.isError && <Texto variante="erro">{mensagemDoErro(comando.error)}</Texto>
      )}
      <View style={estilos.botoes}>
        <Botao
          rotulo={TEXTOS.confirmar}
          aoTocar={() => {
            if (!pronto) return
            void travar(
              () =>
                new Promise<void>((soltar) =>
                  comando.mutate(pronto, { onSuccess: aoConcluir, onSettled: () => soltar() }),
                ),
            )
          }}
          desabilitado={!conectado || !pronto || mudou || comando.isPending}
          testID="acao-confirmar"
        />
        <Botao rotulo={TEXTOS.fechar} variante="secundario" aoTocar={aoFechar} testID="acao-fechar" />
      </View>
    </View>
  )
}

const estilos = StyleSheet.create({
  formulario: { gap: 12 },
  grupo: { gap: 4 },
  botoes: { gap: 8 },
})
