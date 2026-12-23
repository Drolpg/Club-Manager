import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import type { ConsultaDoPainel } from './consultas'
import { PainelBasico } from './PainelBasico'
import { PainelCompleto } from './PainelCompleto'

// O erro e o carregamento ficam no bloco do painel: o resto do "Início" continua (RF-168, RF-171).
export function Painel({ consulta, atalhos }: { consulta: ConsultaDoPainel; atalhos: ReactNode }) {
  const conectado = useConectado()
  const { dados, erro } = consulta
  // Sem rede e sem painel, só o aviso de que ele aparece depois, sem texto de erro.
  const mostraErro = erro !== null && (dados !== undefined || conectado)

  return (
    <View style={estilos.painel}>
      {mostraErro && (
        <View style={estilos.erro}>
          <Texto variante="erro">{TEXTOS.painel.erroAoCarregar(mensagemDoErro(erro))}</Texto>
          <Botao rotulo={TEXTOS.tentarDeNovo} aoTocar={consulta.atualizar} desabilitado={!conectado} />
        </View>
      )}
      {!dados && atalhos}
      {dados?.tipo === 'COMPLETO' && (
        <>
          {atalhos}
          <PainelCompleto painel={dados} aoTrocarMes={consulta.trocarMes} />
        </>
      )}
      {dados?.tipo === 'BASICO' && <PainelBasico painel={dados} atalhos={atalhos} />}
      {!dados && !conectado && <Texto>{TEXTOS.painel.semPainelSemRede}</Texto>}
      {!dados && conectado && !mostraErro && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
    </View>
  )
}

const estilos = StyleSheet.create({
  painel: { alignSelf: 'stretch', gap: 16 },
  erro: { gap: 8 },
})
