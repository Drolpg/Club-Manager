import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, TEXTOS } from '@/textos'
import { Botao, Campo, Secao, Texto } from '@/ui'

import { useComandoDaCobranca } from './comandos'
import type { DetalheDaCobranca } from './consultas'
import { mensagemDoErroDaCobranca } from './erros'
import { FormularioDeAcao, type AcaoDeGestao } from './FormularioDeAcao'
import { FormularioDePagamento } from './FormularioDePagamento'
import { textoDaAcaoDaCobranca } from './rotulos'

const ACOES_CONHECIDAS = new Set(Object.keys(TEXTOS.acoesDaCobranca))
const ACOES_DE_GESTAO = new Set<AcaoDeGestao>([
  'validar_pagamento',
  'rejeitar_pagamento',
  'decidir_questionamento',
  'isentar',
  'cancelar',
  'perdoar',
  'renegociar',
  'manter_divida',
  'estornar',
])

function eAcaoDeGestao(acao: string | null): acao is AcaoDeGestao {
  return acao !== null && ACOES_DE_GESTAO.has(acao as AcaoDeGestao)
}

export interface FotoPendenteInicial {
  comprovante: ComprovanteEscolhido | null
  erro: string | null
}

function FormularioDeTextoDoDevedor({
  cobrancaId,
  acao,
  aoFechar,
  aoConcluir,
}: {
  cobrancaId: string
  acao: 'questionar' | 'justificar_divida'
  aoFechar: () => void
  aoConcluir: () => void
}) {
  const conectado = useConectado()
  const comando = useComandoDaCobranca(cobrancaId)
  const [texto, definirTexto] = useState('')
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const campos = errosPorCampo(erroEnvio)

  async function confirmar() {
    definirErroEnvio(null)
    try {
      await comando.mutateAsync({ acao, corpo: { texto } })
      aoConcluir()
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  return (
    <Secao titulo={textoDaAcaoDaCobranca(acao)}>
      <Campo
        rotulo={TEXTOS.campoJustificativa}
        valor={texto}
        aoMudar={definirTexto}
        multiline
        maxLength={1000}
        erros={campos.texto}
        testID={`acao-campo-justificativa-${acao}`}
      />
      {erroEnvio !== null && <Texto variante="erro">{mensagemDoErroDaCobranca(erroEnvio)}</Texto>}
      <Botao
        rotulo={TEXTOS.confirmar}
        aoTocar={() => void confirmar()}
        desabilitado={!conectado || comando.isPending || texto.trim().length === 0}
        testID={`acao-confirmar-${acao}`}
      />
      <Botao
        rotulo={TEXTOS.fechar}
        variante="secundario"
        aoTocar={aoFechar}
        testID={`acao-fechar-${acao}`}
      />
    </Secao>
  )
}

// Os botões seguem exatamente `detalhe.acoes`, na ordem da API (RNF-16); um formulário inline aberto por vez.
export function AcoesDaCobranca({
  detalhe,
  fotoPendente = null,
  aoConcluir,
}: {
  detalhe: DetalheDaCobranca
  fotoPendente?: FotoPendenteInicial | null
  aoConcluir?: () => void
}) {
  const conectado = useConectado()
  const [aberta, definirAberta] = useState<string | null>(null)
  const acoes = detalhe.acoes.filter((acao) => ACOES_CONHECIDAS.has(acao))
  const podeRegistrarPagamento = acoes.includes('registrar_pagamento')

  useEffect(() => {
    if (fotoPendente && podeRegistrarPagamento) {
      definirAberta('registrar_pagamento')
    }
  }, [fotoPendente, podeRegistrarPagamento])

  if (acoes.length === 0) return null

  const concluir = () => {
    definirAberta(null)
    aoConcluir?.()
  }

  return (
    <View testID="acoes-da-cobranca">
      <Secao titulo={TEXTOS.acoesTitulo}>
        {acoes.map((acao) => (
          <Botao
            key={acao}
            rotulo={textoDaAcaoDaCobranca(acao)}
            variante={
              acao === 'registrar_pagamento' || acao === 'validar_pagamento' ? 'principal' : 'secundario'
            }
            aoTocar={() => definirAberta(acao)}
            desabilitado={!conectado && acao !== 'registrar_pagamento'}
            testID={`acao-cobranca-${acao}`}
          />
        ))}
      </Secao>

      {aberta === 'registrar_pagamento' && (
        <View style={estilos.formulario}>
          <FormularioDePagamento
            key={fotoPendente?.comprovante?.uri ?? fotoPendente?.erro ?? 'registrar_pagamento'}
            cobrancaId={detalhe.id}
            comprovanteInicial={fotoPendente?.comprovante ?? null}
            erroInicial={fotoPendente?.erro ?? null}
            aoFechar={() => definirAberta(null)}
            aoConcluir={concluir}
          />
        </View>
      )}

      {(aberta === 'questionar' || aberta === 'justificar_divida') && (
        <View style={estilos.formulario}>
          <FormularioDeTextoDoDevedor
            key={aberta}
            cobrancaId={detalhe.id}
            acao={aberta}
            aoFechar={() => definirAberta(null)}
            aoConcluir={concluir}
          />
        </View>
      )}

      {eAcaoDeGestao(aberta) && (
        <View style={estilos.formulario}>
          <FormularioDeAcao
            key={aberta}
            cobrancaId={detalhe.id}
            acao={aberta}
            aoFechar={() => definirAberta(null)}
            aoConcluir={concluir}
          />
        </View>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({ formulario: { marginTop: 12 } })
