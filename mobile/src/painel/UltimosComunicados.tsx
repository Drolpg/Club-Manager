import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { useVeFeed } from '@/comunicados/acoesGerais'
import { dataDoInicio, horaDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'
import { Botao, LinhaDeItem, Secao, Texto } from '@/ui'

import type { DadosDoPainelCompleto } from './consultas'

export function UltimosComunicados({
  comunicados,
}: {
  comunicados: DadosDoPainelCompleto['ultimos_comunicados']
}) {
  const veFeed = useVeFeed()
  return (
    <Secao titulo={TEXTOS.painel.ultimosComunicados} tipo="linhas">
      {comunicados.length === 0 && (
        <Texto style={estilos.vazio}>{TEXTOS.painel.nenhumComunicado}</Texto>
      )}
      {comunicados.map((comunicado) => (
        <LinhaDeItem
          icone="megaphone-outline"
          key={comunicado.id}
          titulo={comunicado.titulo}
          detalhe={TEXTOS.painel.comunicadoEm(
            dataDoInicio(comunicado.publicado_em),
            horaDoInicio(comunicado.publicado_em),
            comunicado.fixado,
          )}
          aoTocar={() => router.push({ pathname: '/comunicado/[id]', params: { id: comunicado.id } })}
        />
      ))}
      {veFeed && (
        <Botao rotulo={TEXTOS.painel.verFeed} variante="link" aoTocar={() => router.push('/feed')} />
      )}
    </Secao>
  )
}

const estilos = StyleSheet.create({ vazio: { paddingVertical: 12 } })
