import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { dataCurta, semAno } from '@/notificacoes/caixa'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Cartao, Texto } from '@/ui'

import type { RegistroDoHistorico } from './consultas'
import { textoDaAcaoNoHistorico } from './rotulos'

interface Props {
  registros: RegistroDoHistorico[] | undefined
  erro: unknown
  aoTentar: () => void
}

// Uma falha só do histórico não esconde o pedido.
export function Historico({ registros, erro, aoTentar }: Props) {
  const conectado = useConectado()
  if (!registros && !erro) return null
  return (
    <Cartao testID="historico">
      <Texto variante="subtitulo" accessibilityRole="header">
        {TEXTOS.historicoTitulo}
      </Texto>
      {registros ? (
        <View>
          {registros.map((registro, indice) => (
            <Registro
              key={`${registro.acao}-${registro.criado_em}`}
              registro={registro}
              primeiro={indice === 0}
            />
          ))}
        </View>
      ) : (
        <>
          <Texto variante="erro">{mensagemDoErro(erro)}</Texto>
          <Botao
            rotulo={TEXTOS.tentarDeNovo}
            variante="secundario"
            aoTocar={aoTentar}
            desabilitado={!conectado}
          />
        </>
      )}
    </Cartao>
  )
}

function Registro({ registro, primeiro }: { registro: RegistroDoHistorico; primeiro: boolean }) {
  const { tema } = useMarca()
  const acao = textoDaAcaoNoHistorico(registro.acao)
  const quem = registro.ator?.nome ?? TEXTOS.sistema
  const quando = dataCurta(registro.criado_em)
  return (
    <View
      accessible
      accessibilityLabel={[acao, quem, quando, registro.justificativa].filter(Boolean).join(', ')}
      style={[estilos.registro, !primeiro && [estilos.divisoria, { borderTopColor: tema.cartaoBorda }]]}
    >
      <Texto>{acao}</Texto>
      <Texto variante="suave">{TEXTOS.quemEQuando(quem, semAno(quando))}</Texto>
      {registro.justificativa ? <Texto variante="suave">{registro.justificativa}</Texto> : null}
    </View>
  )
}

const estilos = StyleSheet.create({
  registro: { paddingVertical: 12, gap: 2 },
  divisoria: { borderTopWidth: 1 },
})
