import { useEffect, useState } from 'react'

import { useAntesDeFecharAcao } from '@/envio/descarte'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { acoesEmLinhas } from '@/ui'

import type { DetalheDaSaida } from './consultasDeSaidas'
import type { FotoRecuperada } from './fotoRecuperada'
import { FormularioDeDevolucaoDaPrestacao, FormularioDeEstorno } from './FormularioDeDecisaoDaSaida'
import { FormularioDeDevolucaoDaSobra } from './FormularioDeDevolucaoDaSobra'
import { FormularioDeLiquidacao } from './FormularioDeLiquidacao'
import { FormularioDoComplemento } from './FormularioDoComplemento'
import {
  FormularioDeEnvio,
  FormularioDePrestacao,
  type PropsDoFormulario,
} from './FormulariosDeEnvioEPrestacao'
import { textoDaAcaoDaSaida } from './rotulos'

export const ACOES_DA_SAIDA = [
  'enviar_recurso',
  'prestar_contas',
  'devolver_prestacao',
  'devolver_sobra',
  'pedir_complemento',
  'liquidar',
  'estornar',
] as const

export type AcaoDaSaida = (typeof ACOES_DA_SAIDA)[number]

/** As ações que levam arquivo (comprovante ou cotação), para onde vai uma foto recuperada. */
export const ACOES_COM_COMPROVANTE: readonly string[] = [
  'enviar_recurso',
  'prestar_contas',
  'devolver_sobra',
  'pedir_complemento',
]

const FORMULARIOS: Record<AcaoDaSaida, (props: PropsDoFormulario) => React.JSX.Element> = {
  enviar_recurso: FormularioDeEnvio,
  prestar_contas: FormularioDePrestacao,
  devolver_prestacao: FormularioDeDevolucaoDaPrestacao,
  devolver_sobra: FormularioDeDevolucaoDaSobra,
  pedir_complemento: FormularioDoComplemento,
  liquidar: FormularioDeLiquidacao,
  estornar: FormularioDeEstorno,
}

function eAcaoDaSaida(acao: string): acao is AcaoDaSaida {
  return (ACOES_DA_SAIDA as readonly string[]).includes(acao)
}

// Os botões seguem exatamente `detalhe.acoes`, na ordem da API (RNF-16, ADR-026); um formulário aberto
// por vez.
// Código desconhecido não ganha botão. A foto recuperada abre o formulário da primeira ação com arquivo, na
// ordem de `acoes`, sem nada gravado no aparelho.
export function useAcoesDaSaida({
  detalhe,
  fotoRecuperada,
  aoAbrir,
  aoConcluir,
}: {
  detalhe: DetalheDaSaida
  fotoRecuperada: FotoRecuperada | null
  aoAbrir: () => void
  aoConcluir: (texto: string) => void
}) {
  const conectado = useConectado()
  const antesDeFechar = useAntesDeFecharAcao()
  // A prestação que a pessoa conferiu foi trocada por outra, e a API recusou a decisão.
  const [trocado, definirTrocado] = useState<string | null>(null)
  const acoes = detalhe.acoes.filter(eAcaoDaSaida)
  const [escolhida, definirAberta] = useState<AcaoDaSaida | null>(null)
  const [foto, definirFoto] = useState<FotoRecuperada | null>(null)

  useEffect(() => {
    if (!fotoRecuperada) return
    const destino = acoes.find((acao) => ACOES_COM_COMPROVANTE.includes(acao))
    if (!destino) return
    definirFoto(fotoRecuperada)
    definirAberta(destino)
    // A foto chega uma vez por tela; as ações do detalhe já carregado decidem o formulário.
  }, [fotoRecuperada])

  // A saída mudou com o formulário aberto: ele não serve mais, e a pessoa precisa saber por quê.
  const naoValeMais = escolhida !== null && !acoes.includes(escolhida)
  const aberta = naoValeMais ? null : escolhida
  const Formulario = aberta ? FORMULARIOS[aberta] : null

  function trocar(acao: AcaoDaSaida | null) {
    definirFoto(null)
    definirAberta(acao)
  }

  return {
    formulario: Formulario && (
      <Formulario
        key={aberta}
        detalhe={detalhe}
        comprovanteInicial={foto?.comprovante ?? null}
        erroInicial={foto?.erro ?? null}
        aoFechar={() => antesDeFechar(() => trocar(null))}
        aoConcluir={(texto) => {
          trocar(null)
          aoConcluir(texto)
        }}
        aoLerOutro={(mensagem) => {
          trocar(null)
          definirTrocado(mensagem)
        }}
      />
    ),
    chaveDoFormulario: aberta,
    naoValeMais: naoValeMais ? TEXTOS.acaoDoItemNaoValeMais : trocado,
    linhas: acoesEmLinhas(
      acoes.map((acao) => ({
        acao,
        rotulo: textoDaAcaoDaSaida(acao),
        variante: acao === 'estornar' ? 'perigo' : 'secundario',
        aoTocar: () => {
          // O formulário já está aberto: tocar de novo não é trocar de ação.
          if (acao === aberta) return
          antesDeFechar(() => {
            aoAbrir()
            definirTrocado(null)
            trocar(acao)
          })
        },
        desabilitado: !conectado,
        testID: `saida-acao-${acao}`,
      })),
    ),
  }
}
