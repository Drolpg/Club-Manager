import { router } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { dataOpcionalParaApi } from '@/formatos/data'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { acoesEmLinhas, Botao, Campo, Secao, Texto } from '@/ui'

import { useComandoDoEvento, type PedidoDoEvento } from './comandos'
import type { DetalheDoEvento } from './consultas'

// As ações sobre o evento que o app conhece. A presença tem a seção dela.
export const ACOES_DO_EVENTO = [
  'editar',
  'reabrir',
  'vincular_orcamento',
  'confirmar_realizacao',
  'cancelar',
] as const

type AcaoDoEvento = (typeof ACOES_DO_EVENTO)[number]

const eAcaoDoEvento = (acao: string): acao is AcaoDoEvento =>
  (ACOES_DO_EVENTO as readonly string[]).includes(acao)

const LIMITE_DO_TEXTO = 1000

export function RodapeDaAcao({
  acao,
  pronto = true,
  pendente,
  erro,
  aoConfirmar,
  aoFechar,
}: {
  acao: string
  pronto?: boolean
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
        desabilitado={!conectado || pendente || !pronto}
        testID={`evento-confirmar-${acao}`}
      />
      <Botao
        rotulo={TEXTOS.fechar}
        variante="secundario"
        aoTocar={aoFechar}
        testID={`evento-fechar-${acao}`}
      />
    </View>
  )
}

function FormularioComTexto({
  acao,
  eventoId,
  aoFechar,
  aoConcluir,
  preenchido,
  pedido,
  children,
}: {
  acao: AcaoDoEvento
  eventoId: string
  aoFechar: () => void
  aoConcluir: (texto: string) => void
  preenchido: boolean
  pedido: () => PedidoDoEvento
  children: (erros: Record<string, string[]>) => ReactNode
}) {
  const comando = useComandoDoEvento(eventoId)
  usePerguntarAntesDeDescartar(preenchido && !comando.isPending)
  const [erro, definirErro] = useState<unknown>(null)

  async function confirmar() {
    definirErro(null)
    try {
      await comando.mutateAsync(pedido())
      aoConcluir(TEXTOS.eventoAtualizado)
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <Secao titulo={TEXTOS.acoesDoEvento[acao] ?? acao}>
      {children(errosPorCampo(erro))}
      <RodapeDaAcao
        acao={acao}
        pendente={comando.isPending}
        erro={erro}
        aoConfirmar={() => void confirmar()}
        aoFechar={aoFechar}
      />
    </Secao>
  )
}

function Reabrir(props: PropsDoFormulario) {
  const [justificativa, definirJustificativa] = useState('')
  return (
    <FormularioComTexto
      acao="reabrir"
      {...props}
      preenchido={justificativa !== ''}
      pedido={() => ({ acao: 'reabrir', justificativa })}
    >
      {(erros) => (
        <Campo
          rotulo={TEXTOS.campoJustificativaDoEvento}
          valor={justificativa}
          aoMudar={definirJustificativa}
          maxLength={LIMITE_DO_TEXTO}
          erros={erros.justificativa}
          testID="evento-campo-justificativa-acao"
        />
      )}
    </FormularioComTexto>
  )
}

function ConfirmarRealizacao(props: PropsDoFormulario) {
  const [data, definirData] = useState('')
  const [motivo, definirMotivo] = useState('')
  return (
    <FormularioComTexto
      acao="confirmar_realizacao"
      {...props}
      preenchido={Boolean(data || motivo)}
      pedido={() => ({ acao: 'confirmar_realizacao', data: dataOpcionalParaApi(data) ?? null, motivo })}
    >
      {(erros) => (
        <>
          <Campo
            rotulo={TEXTOS.campoDataEmQueAconteceu}
            valor={data}
            aoMudar={definirData}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            dica={TEXTOS.dicaDaDataEmQueAconteceu}
            erros={erros.data}
            testID="evento-campo-data-realizacao"
          />
          <Campo
            rotulo={TEXTOS.campoMotivoDataDiferente}
            dica={TEXTOS.dicaDoMotivoDataDiferente}
            valor={motivo}
            aoMudar={definirMotivo}
            maxLength={LIMITE_DO_TEXTO}
            erros={erros.motivo}
            testID="evento-campo-motivo-realizacao"
          />
        </>
      )}
    </FormularioComTexto>
  )
}

function Cancelar(props: PropsDoFormulario) {
  const [motivo, definirMotivo] = useState('')
  return (
    <FormularioComTexto
      acao="cancelar"
      {...props}
      preenchido={motivo !== ''}
      pedido={() => ({ acao: 'cancelar', motivo })}
    >
      {(erros) => (
        <Campo
          rotulo={TEXTOS.campoMotivoCancelamento}
          valor={motivo}
          aoMudar={definirMotivo}
          maxLength={LIMITE_DO_TEXTO}
          erros={erros.motivo}
          testID="evento-campo-motivo-cancelamento"
        />
      )}
    </FormularioComTexto>
  )
}

export interface PropsDoFormulario {
  eventoId: string
  aoFechar: () => void
  aoConcluir: (texto: string) => void
}

const FORMULARIOS: Partial<Record<AcaoDoEvento, (props: PropsDoFormulario) => ReactNode>> = {
  reabrir: Reabrir,
  confirmar_realizacao: ConfirmarRealizacao,
  cancelar: Cancelar,
}

const VARIANTES: Partial<Record<AcaoDoEvento, 'principal' | 'perigo'>> = {
  confirmar_realizacao: 'principal',
  cancelar: 'perigo',
}

// Os botões são exatamente os do campo `acoes` da API, na ordem dela (RNF-16); código desconhecido não ganha
// botão. Editar abre a tela própria; as outras ações abrem dentro do detalhe, um formulário por vez. A
// exigência do motivo, a data futura e a situação são conferidas pela API.
export function acoesDoEvento({
  evento,
  aberta,
  aoAbrir,
  antesDeFechar,
  aoConcluir,
  formularioExtra,
}: {
  evento: DetalheDoEvento
  aberta: string | null
  aoAbrir: (acao: string | null) => void
  /** Pergunta antes, se o formulário aberto está preenchido. */
  antesDeFechar: (acao: () => void) => void
  aoConcluir: (texto: string) => void
  formularioExtra: (acao: string) => ReactNode
}) {
  const acoes = evento.acoes.filter(eAcaoDoEvento)
  const atual = acoes.find((acao) => acao === aberta) ?? null
  const Formulario = atual && FORMULARIOS[atual]
  return {
    chaveDoFormulario: atual,
    // O evento mudou com o formulário aberto: ele não serve mais, e a pessoa precisa saber por quê.
    naoValeMais: aberta !== null && atual === null ? TEXTOS.acaoDoItemNaoValeMais : null,
    formulario: Formulario ? (
      <Formulario
        key={atual}
        eventoId={evento.id}
        aoFechar={() => antesDeFechar(() => aoAbrir(null))}
        aoConcluir={(texto) => {
          aoAbrir(null)
          aoConcluir(texto)
        }}
      />
    ) : (
      atual && formularioExtra(atual)
    ),
    linhas: acoesEmLinhas(
      acoes.map((acao) => ({
        acao,
        rotulo: TEXTOS.acoesDoEvento[acao] ?? acao,
        variante: VARIANTES[acao],
        aoTocar: () => {
          if (acao === 'editar') {
            router.push({ pathname: '/evento/[id]/editar', params: { id: evento.id } })
          } else if (acao !== atual) {
            // Com o formulário já aberto, tocar de novo não é trocar de ação.
            antesDeFechar(() => aoAbrir(acao))
          }
        },
        testID: `evento-acao-${acao}`,
      })),
    ),
  }
}

const estilos = StyleSheet.create({ rodape: { gap: 8 } })
