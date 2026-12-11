import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import type { DetalheDaSaida } from './consultasDeSaidas'
import { textoDaAcaoDaSaida } from './rotulos'

export const ACOES_DA_SAIDA = [
  'enviar_recurso',
  'prestar_contas',
  'devolver_prestacao',
  'devolver_sobra',
  'liquidar',
  'estornar',
] as const

export type AcaoDaSaida = (typeof ACOES_DA_SAIDA)[number]

function eAcaoDaSaida(acao: string): acao is AcaoDaSaida {
  return (ACOES_DA_SAIDA as readonly string[]).includes(acao)
}

// Os botões seguem exatamente `detalhe.acoes`, na ordem da API (RNF-16, ADR-026); um formulário aberto
// por vez.
// Pedir complemento ainda é feito no site; código desconhecido não ganha botão.
export function AcoesDaSaida({ detalhe }: { detalhe: DetalheDaSaida }) {
  const conectado = useConectado()
  const [, definirAberta] = useState<AcaoDaSaida | null>(null)
  const acoes = detalhe.acoes.filter(eAcaoDaSaida)
  const complementoNoSite = detalhe.acoes.includes('pedir_complemento')
  if (acoes.length === 0 && !complementoNoSite) return null

  return (
    <View testID="acoes-da-saida" style={estilos.acoes}>
      <Secao titulo={TEXTOS.acoesTitulo}>
        {acoes.map((acao) => (
          <Botao
            key={acao}
            rotulo={textoDaAcaoDaSaida(acao)}
            variante="secundario"
            aoTocar={() => definirAberta(acao)}
            desabilitado={!conectado}
            testID={`saida-acao-${acao}`}
          />
        ))}
        {complementoNoSite && (
          <Texto variante="suave" testID="saida-complemento-no-site">
            {TEXTOS.complementoNoSite}
          </Texto>
        )}
      </Secao>
    </View>
  )
}

const estilos = StyleSheet.create({ acoes: { gap: 12 } })
