import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Secao, Texto } from '@/ui'

import { useComandoDaEntrada, type PedidoDaEntrada } from './comandos'
import { useMotivosFinanceiro, type ItemDeEntrada } from './consultas'
import { FalhaDaArea } from './FalhaDaArea'
import { textoDaAcaoDaEntrada } from './rotulos'
import { TIPOS_DE_DECISAO_DA_ENTRADA } from './tiposDeDecisao'

type AcaoDaEntrada = keyof typeof TIPOS_DE_DECISAO_DA_ENTRADA

const LIMITE_TEXTO = 1000

function eAcaoDaEntrada(acao: string): acao is AcaoDaEntrada {
  return acao in TIPOS_DE_DECISAO_DA_ENTRADA
}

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

// Toda decisão leva um motivo da lista da API (RN-011); o estorno pede justificativa em vez de texto.
function FormularioDaEntrada({
  entradaId,
  acao,
  aoFechar,
  aoConcluir,
}: {
  entradaId: string
  acao: AcaoDaEntrada
  aoFechar: () => void
  aoConcluir: () => void
}) {
  const conectado = useConectado()
  const motivos = useMotivosFinanceiro(TIPOS_DE_DECISAO_DA_ENTRADA[acao])
  const comando = useComandoDaEntrada(entradaId)
  const [motivoId, definirMotivoId] = useState<string | null>(null)
  const [texto, definirTexto] = useState('')
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const campos = errosPorCampo(erroEnvio)
  const estorno = acao === 'estornar'

  function montarPedido(): PedidoDaEntrada | null {
    if (!motivoId) return null
    if (acao === 'estornar') {
      return texto.trim() ? { acao, corpo: { motivo_id: motivoId, justificativa: texto } } : null
    }
    return { acao, corpo: { motivo_id: motivoId, texto } }
  }

  const pronto = montarPedido()

  async function confirmar() {
    if (!pronto) return
    definirErroEnvio(null)
    try {
      await comando.mutateAsync(pronto)
      aoConcluir()
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  return (
    <Secao titulo={textoDaAcaoDaEntrada(acao)}>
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
        <ErrosDoCampo erros={campos.motivo_id} />
      </View>

      <Campo
        rotulo={estorno ? TEXTOS.campoJustificativa : TEXTOS.campoTextoOpcional}
        valor={texto}
        aoMudar={definirTexto}
        multiline
        maxLength={LIMITE_TEXTO}
        erros={estorno ? campos.justificativa : campos.texto}
        testID={estorno ? `entrada-justificativa-${acao}` : `entrada-texto-${acao}`}
      />

      {erroEnvio !== null && <Texto variante="erro">{mensagemDoErro(erroEnvio)}</Texto>}

      <View style={estilos.grupo}>
        <Botao
          rotulo={TEXTOS.confirmar}
          aoTocar={() => void travar(confirmar)}
          desabilitado={!conectado || comando.isPending || !pronto}
          testID={`entrada-confirmar-${acao}`}
        />
        <Botao
          rotulo={TEXTOS.fechar}
          variante="secundario"
          aoTocar={aoFechar}
          testID={`entrada-fechar-${acao}`}
        />
      </View>
    </Secao>
  )
}

// Os botões seguem exatamente `detalhe.acoes`, na ordem da API (RNF-16); um formulário aberto por vez.
export function AcoesDaEntrada({
  detalhe,
  aoConcluir,
}: {
  detalhe: ItemDeEntrada
  aoConcluir: () => void
}) {
  const conectado = useConectado()
  const [aberta, definirAberta] = useState<AcaoDaEntrada | null>(null)
  const acoes = detalhe.acoes.filter(eAcaoDaEntrada)
  if (acoes.length === 0) return null

  return (
    <View testID="acoes-da-entrada">
      <Secao titulo={TEXTOS.acoesTitulo}>
        {acoes.map((acao) => (
          <Botao
            key={acao}
            rotulo={textoDaAcaoDaEntrada(acao)}
            variante={acao === 'validar' ? 'principal' : 'secundario'}
            aoTocar={() => definirAberta(acao)}
            desabilitado={!conectado}
            testID={`acao-entrada-${acao}`}
          />
        ))}
      </Secao>
      {aberta && (
        <View style={estilos.formulario}>
          <FormularioDaEntrada
            key={aberta}
            entradaId={detalhe.id}
            acao={aberta}
            aoFechar={() => definirAberta(null)}
            aoConcluir={() => {
              definirAberta(null)
              aoConcluir()
            }}
          />
        </View>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  grupo: { gap: 8 },
  formulario: { marginTop: 12 },
})
