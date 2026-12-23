import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { FormularioDaVersaoDoGasto } from '@/financeiro/FormularioDaVersaoDoGasto'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import { ACOES_NO_APP, ACOES_NO_SITE, type Acao, type AcaoDaVersao } from './comandos'
import type { Detalhe } from './consultas'
import { versaoEditavelDoGasto } from './conteudo'
import { FormularioDaAcao } from './FormularioDaAcao'

function eAcaoDoApp(acao: string): acao is Acao {
  return ACOES_NO_APP.includes(acao)
}

function eAcaoDaVersao(acao: string): acao is AcaoDaVersao {
  return ACOES_NO_SITE.includes(acao)
}

// Os botões são exatamente as ações que a API devolve em `acoes`, na ordem dela (RNF-16); um comando que o
// app não conhece não ganha botão. Reenviar e editar ganham o formulário quando a versão atual tem a forma do
// gasto (reconhecida pela forma, não pelo tipo); para outro conteúdo, o texto leva ao site.
export function AcoesDaSolicitacao({ detalhe, aoConcluir }: { detalhe: Detalhe; aoConcluir: () => void }) {
  const conectado = useConectado()
  const [aberta, definirAberta] = useState<Acao | AcaoDaVersao | null>(null)
  const atual = detalhe.versoes.find((versao) => versao.numero === detalhe.numero_da_versao_atual)
  const gasto = versaoEditavelDoGasto(atual?.conteudo)
  const botoes = detalhe.acoes.filter(
    (acao): acao is Acao | AcaoDaVersao => eAcaoDoApp(acao) || (gasto !== null && eAcaoDaVersao(acao)),
  )
  const noSite = gasto === null && detalhe.acoes.some(eAcaoDaVersao)
  // O pedido mudou de situação com o formulário aberto: ele não serve mais, e a pessoa precisa saber por quê.
  const naoValeMais = aberta !== null && !detalhe.acoes.includes(aberta)
  const aviso = naoValeMais && (
    <Texto variante="erro" accessibilityRole="alert" accessibilityLiveRegion="assertive">
      {TEXTOS.acaoNaoValeMais}
    </Texto>
  )
  if (botoes.length === 0 && !noSite) return aviso || null

  function concluir() {
    definirAberta(null)
    aoConcluir()
  }

  return (
    <View testID="acoes-da-solicitacao">
      {aviso}
      <Secao titulo={TEXTOS.acoesTitulo}>
        {botoes.map((acao) => (
          <Botao
            key={acao}
            rotulo={TEXTOS.acoesDaSolicitacao[acao] ?? TEXTOS.acoesDaVersaoDoGasto[acao] ?? acao}
            variante={acao === 'aprovar' ? 'principal' : 'secundario'}
            aoTocar={() => definirAberta(acao)}
            desabilitado={!conectado}
            testID={`acao-${acao}`}
          />
        ))}
        {noSite && <Texto variante="suave">{TEXTOS.reenviarOuEditarNoSite}</Texto>}
      </Secao>
      {aberta && !naoValeMais && (
        <View style={estilos.formulario}>
          {eAcaoDaVersao(aberta) && gasto ? (
            <FormularioDaVersaoDoGasto
              key={aberta}
              acao={aberta}
              solicitacaoId={detalhe.id}
              versao={gasto}
              aoFechar={() => definirAberta(null)}
              aoConcluir={concluir}
            />
          ) : (
            eAcaoDoApp(aberta) && (
              <FormularioDaAcao
                key={aberta}
                acao={aberta}
                detalhe={detalhe}
                aoFechar={() => definirAberta(null)}
                aoConcluir={concluir}
              />
            )
          )}
        </View>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({ formulario: { marginTop: 12 } })
