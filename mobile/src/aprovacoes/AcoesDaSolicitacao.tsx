import { useLayoutEffect, useState } from 'react'
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native'

import { FormularioDaVersaoDoGasto } from '@/financeiro/FormularioDaVersaoDoGasto'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Cartao, Texto } from '@/ui'

import { ACOES_NO_APP, ACOES_NO_SITE, type Acao, type AcaoDaVersao } from './comandos'
import type { Detalhe } from './consultas'
import { versaoEditavelDoGasto } from './conteudo'
import { FormularioDaAcao } from './FormularioDaAcao'

type AcaoComBotao = Acao | AcaoDaVersao

// Acima disto, dois botões não cabem lado a lado, e a barra tomaria a tela (RNF-21).
const FONTE_GRANDE = 1.3
// Com mais linhas que isto, a barra cobriria boa parte do que se lê antes de decidir.
const LINHAS_DA_BARRA_FIXA = 3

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
  const { fontScale } = useWindowDimensions()
  const [aberta, definirAberta] = useState<AcaoComBotao | null>(null)
  const atual = detalhe.versoes.find((versao) => versao.numero === detalhe.numero_da_versao_atual)
  const gasto = versaoEditavelDoGasto(atual?.conteudo)
  const linhas = emLinhas(
    detalhe.acoes.filter(
      (acao): acao is AcaoComBotao => eAcaoDoApp(acao) || (gasto !== null && eAcaoDaVersao(acao)),
    ),
  )
  // O pedido mudou de situação com o formulário aberto: ele não serve mais, e a pessoa precisa saber por quê.
  const naoValeMais = aberta !== null && !detalhe.acoes.includes(aberta)
  // O anúncio não depende de o texto estar à vista, como dependeria a região viva, desligada no aviso para ele
  // não ser dito duas vezes.
  useLayoutEffect(() => {
    if (naoValeMais) AccessibilityInfo.announceForAccessibility(TEXTOS.acaoNaoValeMais)
  }, [naoValeMais])
  const noFormulario = naoValeMais ? null : aberta
  const emColuna = fontScale > FONTE_GRANDE
  return {
    detalhe,
    gasto,
    linhas,
    emColuna,
    noSite: gasto === null && detalhe.acoes.some(eAcaoDaVersao),
    naoValeMais,
    /** A ação do formulário que está na tela. */
    aberta: noFormulario,
    abrir: definirAberta,
    fechar: () => definirAberta(null),
    // Com o formulário aberto, a barra cobriria os campos e o teclado: ela desce para o fim do conteúdo.
    fixa: noFormulario === null && !emColuna && linhas.length <= LINHAS_DA_BARRA_FIXA,
  }
}

type Acoes = ReturnType<typeof useAcoesDaSolicitacao>

export function BarraDeAcoes({ acoes, aoAbrir }: { acoes: Acoes; aoAbrir: (acao: AcaoComBotao) => void }) {
  const { tema } = useMarca()
  const conectado = useConectado()
  const { linhas, noSite, fixa, emColuna } = acoes
  if (linhas.length === 0 && !noSite) return null
  return (
    <View
      testID="acoes-da-solicitacao"
      style={[
        estilos.barra,
        fixa && [estilos.fixa, { backgroundColor: tema.cartaoFundo, borderTopColor: tema.cartaoBorda }],
      ]}
    >
      {linhas.map((linha) => (
        <View key={linha.join()} testID="linha-de-acoes" style={emColuna ? estilos.coluna : estilos.linha}>
          {linha.map((acao) => (
            <View key={acao} style={!emColuna && estilos.parte}>
              <Botao
                rotulo={TEXTOS.acoesDaSolicitacao[acao] ?? TEXTOS.acoesDaVersaoDoGasto[acao] ?? acao}
                variante={acao === 'aprovar' ? 'principal' : PERIGO.includes(acao) ? 'perigo' : 'secundario'}
                aoTocar={() => aoAbrir(acao)}
                desabilitado={!conectado}
                testID={`acao-${acao}`}
              />
            </View>
          ))}
        </View>
      ))}
      {noSite && <Texto variante="suave">{TEXTOS.reenviarOuEditarNoSite}</Texto>}
    </View>
  )
}

export function FormularioAberto({ acoes, aoConcluir }: { acoes: Acoes; aoConcluir: () => void }) {
  const { aberta, detalhe, gasto, naoValeMais, fechar } = acoes
  if (naoValeMais) {
    return (
      <Texto variante="erro" accessibilityRole="alert" accessibilityLiveRegion="none">
        {TEXTOS.acaoNaoValeMais}
      </Texto>
    )
  }
  if (!aberta) return null

  function concluir() {
    fechar()
    aoConcluir()
  }

  return (
    <Cartao>
      {eAcaoDaVersao(aberta) && gasto ? (
        <FormularioDaVersaoDoGasto
          key={aberta}
          acao={aberta}
          solicitacaoId={detalhe.id}
          versao={gasto}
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

const estilos = StyleSheet.create({
  barra: { gap: 8 },
  fixa: { borderTopWidth: 1, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 18 },
  linha: { flexDirection: 'row', gap: 8 },
  coluna: { flexDirection: 'column', gap: 8 },
  parte: { flex: 1 },
})
