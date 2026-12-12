import { router } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { dataOpcionalParaApi } from '@/formatos/data'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Secao, Texto } from '@/ui'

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
  pedido,
  children,
}: {
  acao: AcaoDoEvento
  eventoId: string
  aoFechar: () => void
  aoConcluir: (texto: string) => void
  pedido: () => PedidoDoEvento
  children: (erros: Record<string, string[]>) => ReactNode
}) {
  const comando = useComandoDoEvento(eventoId)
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
    <FormularioComTexto acao="reabrir" {...props} pedido={() => ({ acao: 'reabrir', justificativa })}>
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
            erros={erros.data}
            testID="evento-campo-data-realizacao"
          />
          <Campo
            rotulo={TEXTOS.campoMotivoDataDiferente}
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
    <FormularioComTexto acao="cancelar" {...props} pedido={() => ({ acao: 'cancelar', motivo })}>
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

// Os botões são exatamente os do campo `acoes` da API, na ordem dela (RNF-16); código desconhecido não ganha
// botão. Editar abre a tela própria; as outras ações abrem dentro do detalhe, um formulário por vez. A
// exigência do motivo, a data futura e a situação são conferidas pela API.
export function AcoesDoEvento({
  evento,
  aberta,
  aoAbrir,
  aoConcluir,
  formularioExtra,
}: {
  evento: DetalheDoEvento
  aberta: string | null
  aoAbrir: (acao: string | null) => void
  aoConcluir: (texto: string) => void
  formularioExtra?: (acao: string) => ReactNode
}) {
  const acoes = evento.acoes.filter(eAcaoDoEvento)
  if (acoes.length === 0) return null
  const Formulario = aberta ? FORMULARIOS[aberta as AcaoDoEvento] : undefined
  return (
    <View style={estilos.acoes} testID="evento-acoes">
      {acoes.map((acao) => (
        <Botao
          key={acao}
          rotulo={TEXTOS.acoesDoEvento[acao] ?? acao}
          variante={aberta === acao ? 'principal' : 'secundario'}
          aoTocar={() =>
            acao === 'editar'
              ? router.push({ pathname: '/evento/[id]/editar', params: { id: evento.id } })
              : aoAbrir(acao)
          }
          testID={`evento-acao-${acao}`}
        />
      ))}
      {aberta && acoes.includes(aberta as AcaoDoEvento) && Formulario && (
        <Formulario
          key={aberta}
          eventoId={evento.id}
          aoFechar={() => aoAbrir(null)}
          aoConcluir={(texto) => {
            aoAbrir(null)
            aoConcluir(texto)
          }}
        />
      )}
      {aberta && acoes.includes(aberta as AcaoDoEvento) && !Formulario && formularioExtra?.(aberta)}
    </View>
  )
}

const estilos = StyleSheet.create({ acoes: { gap: 8 }, rodape: { gap: 8 } })
