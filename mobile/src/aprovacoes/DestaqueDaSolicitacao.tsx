import { StyleSheet, View } from 'react-native'

import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { diaCurto } from '@/notificacoes/caixa'
import { TEXTOS } from '@/textos'
import { Destaque, Selo, Texto } from '@/ui'

import type { Detalhe, Versao } from './consultas'
import { textoDaSituacao, tomDaSituacao } from './rotulos'

// O que se decide, num olhar: a situação, o pedido, o valor da versão atual e quem pediu.
export function DestaqueDaSolicitacao({ dados, versao }: { dados: Detalhe; versao: Versao | undefined }) {
  const { tema } = useMarca()
  const situacao = textoDaSituacao(dados.situacao)
  const suave = { color: tema.destaqueTextoSuave }
  return (
    <Destaque
      testID="cabecalho-da-solicitacao"
      valor={dados.tem_valor && versao && versao.valor !== null ? reais(versao.valor) : undefined}
      topo={
        <View style={estilos.topo}>
          <Selo
            texto={situacao}
            tom={tomDaSituacao(dados.situacao)}
            rotulo={TEXTOS.seloDeSituacao(situacao)}
            noDestaque
            testID="situacao-da-solicitacao"
          />
          <Texto variante="saudacao" accessibilityRole="header" style={{ color: tema.destaqueTexto }}>
            {versao?.resumo ?? TEXTOS.solicitacaoTitulo}
          </Texto>
        </View>
      }
    >
      <Texto variante="suave" style={suave}>
        {TEXTOS.pedidoPor(dados.tipo_nome, dados.solicitante.nome, diaCurto(dados.criada_em))}
      </Texto>
      {dados.aprovador_indicado && (
        <Texto variante="suave" style={suave}>
          {TEXTOS.aprovadorIndicado(dados.aprovador_indicado.nome)}
        </Texto>
      )}
    </Destaque>
  )
}

const estilos = StyleSheet.create({ topo: { gap: 14 } })
