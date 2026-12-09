import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import { ACOES_NO_APP, ACOES_NO_SITE, type Acao } from './comandos'
import type { Detalhe } from './consultas'
import { FormularioDaAcao } from './FormularioDaAcao'

// Os botões são exatamente as ações que a API devolve em `acoes`, na ordem dela (RNF-16); um comando que o
// app não conhece não ganha botão.
export function AcoesDaSolicitacao({ detalhe, aoConcluir }: { detalhe: Detalhe; aoConcluir: () => void }) {
  const conectado = useConectado()
  const [aberta, definirAberta] = useState<Acao | null>(null)
  const noApp = detalhe.acoes.filter((acao): acao is Acao => ACOES_NO_APP.includes(acao))
  const noSite = detalhe.acoes.some((acao) => ACOES_NO_SITE.includes(acao))
  if (noApp.length === 0 && !noSite) return null
  return (
    <View testID="acoes-da-solicitacao">
      <Secao titulo={TEXTOS.acoesTitulo}>
        {noApp.map((acao) => (
          <Botao
            key={acao}
            rotulo={TEXTOS.acoesDaSolicitacao[acao] ?? acao}
            variante={acao === 'aprovar' ? 'principal' : 'secundario'}
            aoTocar={() => definirAberta(acao)}
            desabilitado={!conectado}
            testID={`acao-${acao}`}
          />
        ))}
        {noSite && <Texto variante="suave">{TEXTOS.reenviarOuEditarNoSite}</Texto>}
      </Secao>
      {aberta && (
        <View style={estilos.formulario}>
          <FormularioDaAcao
            key={aberta}
            acao={aberta}
            detalhe={detalhe}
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

const estilos = StyleSheet.create({ formulario: { marginTop: 12 } })
