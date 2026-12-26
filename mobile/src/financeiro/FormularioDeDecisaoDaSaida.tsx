import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Campo, ItemDeEscolha, Secao, Texto } from '@/ui'

import { useComandoDaSaida, type PedidoDaSaida } from './comandosDeSaidas'
import { useMotivosFinanceiro } from './consultas'
import { leuOutro, prestacaoAConferir, useAoAbrir } from './decisaoSobreOLido'
import { FalhaDaArea } from './FalhaDaArea'
import { LIMITE_TEXTO, Rodape, type PropsDoFormulario } from './FormulariosDeEnvioEPrestacao'
import { textoDaAcaoDaSaida } from './rotulos'
import { TIPOS_DE_DECISAO_DA_SAIDA } from './tiposDeDecisao'

type DecisaoDaSaida = keyof typeof TIPOS_DE_DECISAO_DA_SAIDA

function ErrosDoCampo({ erros }: { erros: string[] | undefined }) {
  return (
    <>
      {(erros ?? []).map((erro) => (
        <Texto key={erro} variante="erro">
          {erro}
        </Texto>
      ))}
    </>
  )
}

// Toda decisão leva um motivo da lista da API (RN-011); devolver a prestação aceita um texto opcional e o
// estorno pede a justificativa, como nas cobranças e nas entradas.
function FormularioDeDecisaoDaSaida({
  acao,
  detalhe,
  aoFechar,
  aoConcluir,
  aoLerOutro,
}: PropsDoFormulario & { acao: DecisaoDaSaida }) {
  const motivos = useMotivosFinanceiro(TIPOS_DE_DECISAO_DA_SAIDA[acao])
  const comando = useComandoDaSaida(detalhe.id)
  const prestacaoId = useAoAbrir(prestacaoAConferir(detalhe))
  const [motivoId, definirMotivoId] = useState<string | null>(null)
  const [texto, definirTexto] = useState('')
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const campos = errosPorCampo(erroEnvio)
  usePerguntarAntesDeDescartar(Boolean(motivoId || texto) && !comando.isPending)
  const estorno = acao === 'estornar'

  function montarPedido(): PedidoDaSaida | null {
    if (!motivoId) return null
    if (acao === 'estornar') {
      return texto.trim() ? { acao, motivoId, justificativa: texto } : null
    }
    return { acao, motivoId, texto, prestacaoId }
  }

  const pronto = montarPedido()

  async function confirmar() {
    if (!pronto) return
    definirErroEnvio(null)
    try {
      await comando.mutateAsync(pronto)
      aoConcluir(TEXTOS.saidaAtualizada)
    } catch (erro) {
      if (leuOutro(erro)) aoLerOutro(mensagemDoErro(erro))
      else definirErroEnvio(erro)
    }
  }

  return (
    <Secao
      titulo={textoDaAcaoDaSaida(acao)}
      informacao={estorno ? TEXTOS.explicacoes.campos.estornarGasto : undefined}
    >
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
                testID={`saida-motivo-${item.id}`}
              />
            ))}
          </>
        )}
        <ErrosDoCampo erros={campos.motivo_id} />
      </View>
      <Campo
        rotulo={estorno ? TEXTOS.campoJustificativa : TEXTOS.campoTextoOpcional}
        valor={texto}
        aoMudar={definirTexto}
        multiline
        maxLength={LIMITE_TEXTO}
        erros={estorno ? campos.justificativa : campos.texto}
        testID={`saida-texto-${acao}`}
      />
      <Rodape
        acao={acao}
        pronto={pronto !== null}
        pendente={comando.isPending}
        erro={erroEnvio}
        aoConfirmar={() => void travar(confirmar)}
        aoFechar={aoFechar}
      />
    </Secao>
  )
}

export function FormularioDeDevolucaoDaPrestacao(props: PropsDoFormulario) {
  return <FormularioDeDecisaoDaSaida acao="devolver_prestacao" {...props} />
}

export function FormularioDeEstorno(props: PropsDoFormulario) {
  return <FormularioDeDecisaoDaSaida acao="estornar" {...props} />
}

const estilos = StyleSheet.create({ grupo: { gap: 8 } })
