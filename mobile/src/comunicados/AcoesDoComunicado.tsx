import { router } from 'expo-router'
import { useState } from 'react'

import { useAntesDeFecharAcao, usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { acoesEmLinhas, Campo, Secao, Texto } from '@/ui'

import { useDesafixar, useDespublicar, useFixar, useRepublicar } from './comandos'
import type { Comunicado } from './consultas'
import { RodapeDeAcao } from './RodapeDeAcao'

// As ações de gestão que o app conhece, na ordem em que a API as devolve em `acoes` (RNF-16). `reagir`,
// `retirar_reacao` e `comentar` têm lugar próprio, e um código fora desta lista não ganha botão.
export const ACOES_DO_COMUNICADO = [
  'editar_comunicado',
  'despublicar',
  'republicar',
  'fixar',
  'desafixar',
] as const

type AcaoDireta = 'fixar' | 'desafixar' | 'republicar'

const eAcaoDoComunicado = (acao: string): boolean => (ACOES_DO_COMUNICADO as readonly string[]).includes(acao)

const LIMITE_DO_MOTIVO = 500

// "Editar comunicado" abre a tela de edição; "Fixar", "Desafixar" e "Republicar" enviam na hora (são
// reversíveis); "Despublicar" abre o motivo dentro do detalhe, um formulário por vez.
export function useAcoesDoComunicado({
  comunicado,
  aberta,
  aoAbrir,
  aoConcluir,
}: {
  comunicado: Comunicado
  aberta: string | null
  aoAbrir: (acao: string | null) => void
  aoConcluir: (texto: string) => void
}) {
  const conectado = useConectado()
  const antesDeFechar = useAntesDeFecharAcao()
  const fixar = useFixar(comunicado.id)
  const desafixar = useDesafixar(comunicado.id)
  const republicar = useRepublicar(comunicado.id)
  const [erroDireto, definirErroDireto] = useState<unknown>(null)
  const pendente = fixar.isPending || desafixar.isPending || republicar.isPending
  const acoes = comunicado.acoes.filter(eAcaoDoComunicado)

  async function executarDireta(acao: AcaoDireta) {
    definirErroDireto(null)
    aoAbrir(null)
    try {
      await { fixar, desafixar, republicar }[acao].mutateAsync()
      aoConcluir(TEXTOS.comunicadoAtualizado)
    } catch (falha) {
      definirErroDireto(falha)
    }
  }

  function tocar(acao: string) {
    if (acao === 'editar_comunicado') {
      router.push({
        pathname: '/comunicado/[id]/editar',
        params: { id: comunicado.id },
      })
    } else if (acao === 'despublicar') {
      definirErroDireto(null)
      aoAbrir('despublicar')
    } else {
      antesDeFechar(() => void executarDireta(acao as AcaoDireta))
    }
  }

  const despublicando = aberta === 'despublicar' && acoes.includes('despublicar')
  return {
    chaveDoFormulario: despublicando ? 'despublicar' : null,
    naoValeMais: aberta !== null && !despublicando ? TEXTOS.acaoDoItemNaoValeMais : null,
    formulario: despublicando && (
      <FormularioDeDespublicacao
        comunicadoId={comunicado.id}
        aoFechar={() => antesDeFechar(() => aoAbrir(null))}
        aoConcluir={(texto) => {
          aoAbrir(null)
          aoConcluir(texto)
        }}
      />
    ),
    linhas: acoesEmLinhas(
      acoes.map((acao) => ({
        acao,
        rotulo: TEXTOS.acoesDoComunicado[acao] ?? acao,
        variante: acao === 'despublicar' ? ('perigo' as const) : undefined,
        aoTocar: () => tocar(acao),
        desabilitado:
          acao === 'editar_comunicado' || acao === 'despublicar' ? false : !conectado || pendente,
        testID: `comunicado-acao-${acao}`,
      })),
    ),
    notaDaBarra: erroDireto !== null && <Texto variante="erro">{mensagemDoErro(erroDireto)}</Texto>,
  }
}

function FormularioDeDespublicacao({
  comunicadoId,
  aoFechar,
  aoConcluir,
}: {
  comunicadoId: string
  aoFechar: () => void
  aoConcluir: (texto: string) => void
}) {
  const despublicar = useDespublicar(comunicadoId)
  const [motivo, definirMotivo] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const campos = errosPorCampo(erro)
  usePerguntarAntesDeDescartar(motivo !== '' && !despublicar.isPending)

  async function confirmar() {
    definirErro(null)
    try {
      await despublicar.mutateAsync(motivo)
      aoConcluir(TEXTOS.comunicadoAtualizado)
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <Secao titulo={TEXTOS.despublicar}>
      <Campo
        rotulo={TEXTOS.campoMotivo}
        valor={motivo}
        aoMudar={definirMotivo}
        maxLength={LIMITE_DO_MOTIVO}
        multiline
        erros={campos.motivo}
        testID="comunicado-campo-motivo"
      />
      <RodapeDeAcao
        acao="despublicar"
        pendente={despublicar.isPending}
        erro={erro}
        aoConfirmar={() => void confirmar()}
        aoFechar={aoFechar}
      />
    </Secao>
  )
}
