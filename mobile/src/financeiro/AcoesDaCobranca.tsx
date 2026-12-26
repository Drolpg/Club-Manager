import { useEffect, useState } from 'react'

import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useAntesDeFecharAcao, usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, TEXTOS } from '@/textos'
import { acoesEmLinhas, Botao, Campo, Secao, Texto } from '@/ui'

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
  usePerguntarAntesDeDescartar(texto !== '' && !comando.isPending)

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

const PRINCIPAIS: readonly string[] = ['registrar_pagamento', 'validar_pagamento']
const PERIGO: readonly string[] = ['rejeitar_pagamento', 'cancelar', 'estornar']

// Os botões seguem exatamente `detalhe.acoes`, na ordem da API (RNF-16); um formulário aberto por vez. A
// barra e o formulário ficam em lugares diferentes da tela e dividem este estado.
export function useAcoesDaCobranca({
  detalhe,
  fotoPendente,
  aoAbrir,
  aoConcluir,
}: {
  detalhe: DetalheDaCobranca
  fotoPendente: FotoPendenteInicial | null
  aoAbrir: () => void
  aoConcluir: () => void
}) {
  const conectado = useConectado()
  const antesDeFechar = useAntesDeFecharAcao()
  // O que a pessoa conferiu foi trocado por outro, e a API recusou a decisão.
  const [trocado, definirTrocado] = useState<string | null>(null)
  const [escolhida, definirAberta] = useState<string | null>(null)
  const acoes = detalhe.acoes.filter((acao) => ACOES_CONHECIDAS.has(acao))
  const podeRegistrarPagamento = acoes.includes('registrar_pagamento')

  useEffect(() => {
    if (fotoPendente && podeRegistrarPagamento) {
      definirAberta('registrar_pagamento')
    }
  }, [fotoPendente, podeRegistrarPagamento])

  // A cobrança mudou com o formulário aberto: ele não serve mais, e a pessoa precisa saber por quê.
  const naoValeMais = escolhida !== null && !acoes.includes(escolhida)
  const aberta = naoValeMais ? null : escolhida
  const fechar = () => antesDeFechar(() => definirAberta(null))
  const concluir = () => {
    definirAberta(null)
    aoConcluir()
  }

  function formulario() {
    if (aberta === 'registrar_pagamento') {
      return (
        <FormularioDePagamento
          key={fotoPendente?.comprovante?.uri ?? fotoPendente?.erro ?? 'registrar_pagamento'}
          cobrancaId={detalhe.id}
          comprovanteInicial={fotoPendente?.comprovante ?? null}
          erroInicial={fotoPendente?.erro ?? null}
          aoFechar={fechar}
          aoConcluir={concluir}
        />
      )
    }
    const comuns = { cobrancaId: detalhe.id, aoFechar: fechar, aoConcluir: concluir }
    if (aberta === 'questionar' || aberta === 'justificar_divida') {
      return <FormularioDeTextoDoDevedor key={aberta} acao={aberta} {...comuns} />
    }
    if (eAcaoDeGestao(aberta)) {
      return (
        <FormularioDeAcao
          key={aberta}
          acao={aberta}
          detalhe={detalhe}
          aoFechar={fechar}
          aoConcluir={concluir}
          aoLerOutro={(mensagem) => {
            definirAberta(null)
            definirTrocado(mensagem)
          }}
        />
      )
    }
    return null
  }

  return {
    formulario: formulario(),
    chaveDoFormulario: aberta,
    naoValeMais: naoValeMais ? TEXTOS.acaoDoItemNaoValeMais : trocado,
    linhas: acoesEmLinhas(
      acoes.map((acao) => ({
        acao,
        rotulo: textoDaAcaoDaCobranca(acao),
        variante: PRINCIPAIS.includes(acao) ? 'principal' : PERIGO.includes(acao) ? 'perigo' : 'secundario',
        aoTocar: () => {
          // O formulário já está aberto: tocar de novo não é trocar de ação.
          if (acao === aberta) return
          antesDeFechar(() => {
            aoAbrir()
            definirTrocado(null)
            definirAberta(acao)
          })
        },
        desabilitado: !conectado && acao !== 'registrar_pagamento',
        testID: `acao-cobranca-${acao}`,
      })),
    ),
  }
}
