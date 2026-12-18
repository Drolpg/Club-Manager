import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { useDetalhe } from '@/aprovacoes/consultas'
import { textoDaDecisao, textoDaSituacao } from '@/aprovacoes/rotulos'
import { TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

// Uma solicitação ligada ao evento (a do evento ou a do orçamento): a situação e as decisões de cada versão,
// lidas do motor de aprovações, sem repetir a regra dele. Sem o detalhe do motor, só a situação e o atalho.
export function SolicitacaoLigada({
  titulo,
  id,
  situacao,
  testID,
}: {
  titulo: string
  id: string
  situacao: string | null
  testID: string
}) {
  const detalhe = useDetalhe(id)
  const decididas = (detalhe.data?.versoes ?? []).filter((versao) => versao.decisao)
  return (
    <View testID={testID}>
      <Secao titulo={titulo}>
        <Texto variante="forte">{textoDaSituacao(detalhe.data?.situacao ?? situacao ?? '')}</Texto>
        {decididas.map((versao) => {
          const decisao = versao.decisao
          if (!decisao) return null
          return (
            <View key={versao.numero} style={estilos.decisao}>
              <Texto>
                {TEXTOS.versaoDecidida(versao.numero, textoDaDecisao(decisao.tipo), decisao.aprovador.nome)}
              </Texto>
              {decisao.motivo_texto ? <Texto variante="suave">{decisao.motivo_texto}</Texto> : null}
              {decisao.mensagem ? <Texto variante="suave">{decisao.mensagem}</Texto> : null}
            </View>
          )
        })}
        <Botao
          rotulo={TEXTOS.verASolicitacao}
          variante="secundario"
          aoTocar={() => router.push({ pathname: '/solicitacao/[id]', params: { id } })}
          testID={`${testID}-ver`}
        />
      </Secao>
    </View>
  )
}

const estilos = StyleSheet.create({ decisao: { gap: 2 } })
