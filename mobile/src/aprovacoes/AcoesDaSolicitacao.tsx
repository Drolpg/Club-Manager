import { useIsFocused } from 'expo-router'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

import { FormularioDaVersaoDoGasto } from '@/financeiro/FormularioDaVersaoDoGasto'
import { useFotoRecuperada, type FotoRecuperada } from '@/financeiro/fotoRecuperada'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Cartao, Texto, type AcaoDaBarra } from '@/ui'

import { ACOES_NO_APP, ACOES_NO_SITE, type Acao, type AcaoDaVersao } from './comandos'
import type { Detalhe } from './consultas'
import { versaoEditavelDoGasto } from './conteudo'
import { FormularioDaAcao } from './FormularioDaAcao'

type AcaoComBotao = Acao | AcaoDaVersao

/** As ações que tiram a solicitação da fila de quem decide. */
export const DECISOES: readonly string[] = ['aprovar', 'contestar', 'recusar']

const PERIGO: readonly string[] = ['recusar', 'cancelar', 'retirar']

function eAcaoDoApp(acao: string): acao is Acao {
  return ACOES_NO_APP.includes(acao)
}

function eAcaoDaVersao(acao: string): acao is AcaoDaVersao {
  return ACOES_NO_SITE.includes(acao)
}

// Aprovar na linha toda, Contestar e Recusar na seguinte, e as demais de duas em duas, na ordem da API.
function emLinhas(botoes: AcaoComBotao[]): AcaoComBotao[][] {
  const presentes = (acoes: AcaoComBotao[]) => acoes.filter((acao) => botoes.includes(acao))
  const decisoes = [presentes(['aprovar']), presentes(['contestar', 'recusar'])]
  const outras = botoes.filter((acao) => !decisoes.flat().includes(acao))
  const pares = outras.flatMap((_, indice) => (indice % 2 === 0 ? [outras.slice(indice, indice + 2)] : []))
  return [...decisoes, ...pares].filter((linha) => linha.length > 0)
}

/**
 * As ações da solicitação aberta: a barra e o formulário ficam em lugares diferentes da tela e dividem este
 * estado. Os botões são exatamente as ações que a API devolve em `acoes` (RNF-16); um comando que o app não
 * conhece não ganha botão. Reenviar e editar ganham o formulário quando a versão atual tem a forma do gasto
 * (reconhecida pela forma, não pelo tipo); para outro conteúdo, o texto leva ao site.
 */
export function useAcoesDaSolicitacao(detalhe: Detalhe) {
  const conectado = useConectado()
  const [aberta, definirAberta] = useState<AcaoComBotao | null>(null)
  const atual = detalhe.versoes.find((versao) => versao.numero === detalhe.numero_da_versao_atual)
  const gasto = versaoEditavelDoGasto(atual?.conteudo)
  const linhas = emLinhas(
    detalhe.acoes.filter(
      (acao): acao is AcaoComBotao => eAcaoDoApp(acao) || (gasto !== null && eAcaoDaVersao(acao)),
    ),
  )
  // Só o reenvio leva arquivo: a foto que o Android devolve depois de encerrar o app reabre o formulário
  // dele.
  const fotoRecuperada = useFotoRecuperada(gasto !== null && detalhe.acoes.includes('reenviar'))
  const [foto, definirFoto] = useState<FotoRecuperada | null>(null)
  useEffect(() => {
    if (!fotoRecuperada) return
    definirFoto(fotoRecuperada)
    definirAberta('reenviar')
  }, [fotoRecuperada])
  function trocar(acao: AcaoComBotao | null) {
    definirFoto(null)
    definirAberta(acao)
  }
  // O pedido mudou de situação com o formulário aberto: ele não serve mais, e a pessoa precisa saber por quê.
  const naoValeMais = aberta !== null && !detalhe.acoes.includes(aberta)
  // O anúncio não depende de o texto estar à vista, como dependeria a região viva, desligada no aviso para
  // ele não ser dito duas vezes. Com a pessoa em outra tela, espera ela voltar.
  const emFoco = useIsFocused()
  const anunciado = useRef(false)
  useLayoutEffect(() => {
    if (!naoValeMais) anunciado.current = false
    else if (emFoco && !anunciado.current) {
      anunciado.current = true
      AccessibilityInfo.announceForAccessibility(TEXTOS.acaoNaoValeMais)
    }
  }, [naoValeMais, emFoco])
  const noFormulario = naoValeMais ? null : aberta
  return {
    detalhe,
    gasto,
    linhas: linhas.map((linha) =>
      linha.map((acao): AcaoDaBarra => ({
        acao,
        rotulo: TEXTOS.acoesDaSolicitacao[acao] ?? TEXTOS.acoesDaVersaoDoGasto[acao] ?? acao,
        variante: acao === 'aprovar' ? 'principal' : PERIGO.includes(acao) ? 'perigo' : 'secundario',
        aoTocar: () => trocar(acao),
        desabilitado: !conectado,
        testID: `acao-${acao}`,
      })),
    ),
    noSite: gasto === null && detalhe.acoes.some(eAcaoDaVersao),
    naoValeMais,
    /** A ação do formulário que está na tela. */
    aberta: noFormulario,
    foto,
    fechar: () => trocar(null),
  }
}

type Acoes = ReturnType<typeof useAcoesDaSolicitacao>

export function FormularioAberto({
  acoes,
  aoConcluir,
}: {
  acoes: Acoes
  aoConcluir: (acao: string) => void
}) {
  const { aberta, detalhe, foto, gasto, naoValeMais, fechar } = acoes
  if (naoValeMais) {
    return (
      <Texto variante="erro" accessibilityRole="alert" accessibilityLiveRegion="none">
        {TEXTOS.acaoNaoValeMais}
      </Texto>
    )
  }
  if (!aberta) return null

  const concluir = () => {
    fechar()
    aoConcluir(aberta)
  }

  return (
    <Cartao>
      {eAcaoDaVersao(aberta) && gasto ? (
        <FormularioDaVersaoDoGasto
          key={aberta}
          acao={aberta}
          solicitacaoId={detalhe.id}
          versao={gasto}
          foto={foto}
          aoFechar={fechar}
          aoConcluir={concluir}
        />
      ) : (
        eAcaoDoApp(aberta) && (
          <FormularioDaAcao
            key={aberta}
            acao={aberta}
            detalhe={detalhe}
            aoFechar={fechar}
            aoConcluir={concluir}
          />
        )
      )}
    </Cartao>
  )
}
