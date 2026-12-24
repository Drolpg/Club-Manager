import { useFocusEffect } from 'expo-router'
import { Linking, StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Botao, Interruptor, Secao, Texto } from '@/ui'

import {
  useAlterarPreferencia,
  usePreferencias,
  useRefazerPreferenciasSeFalharam,
  type ChaveDaPreferencia,
} from './caixa'
import { useNotificacoes } from './ProvedorDeNotificacoes'
import { pushDisponivel } from './sistema'

// As preferências de alerta e o estado da permissão deste aparelho. O aviso na tela é do site e não aparece.
export function SecaoDeNotificacoes() {
  const preferencias = usePreferencias()
  const alterar = useAlterarPreferencia()
  const conectado = useConectado()

  // A leitura que falhou é refeita só quando "Mais" ganha o foco de novo, sem texto de erro. O efeito de
  // foco não depende do resultado, para não rodar de novo quando a leitura falha com a tela já em foco.
  useFocusEffect(useRefazerPreferenciasSeFalharam())

  function alternar(chave: ChaveDaPreferencia, valor: boolean) {
    alterar.mutate({ chave, valor })
  }

  return (
    <Secao titulo={TEXTOS.secaoNotificacoes}>
      {preferencias.data && (
        <>
          <Chave
            rotulo={TEXTOS.pushNoCelular}
            ajuda={TEXTOS.pushNoCelularAjuda}
            ligada={preferencias.data.push}
            aoMudar={(valor) => alternar('push', valor)}
            desabilitada={!conectado}
            testID="mais-push"
          />
          <Chave
            rotulo={TEXTOS.emailInformativos}
            ajuda={TEXTOS.emailInformativosAjuda}
            ligada={preferencias.data.email_informativos}
            aoMudar={(valor) => alternar('email_informativos', valor)}
            desabilitada={!conectado}
            testID="mais-email-informativos"
          />
          {alterar.isError && <Texto variante="erro">{mensagemDoErro(alterar.error)}</Texto>}
        </>
      )}
      <EstadoDaPermissao />
    </Secao>
  )
}

function EstadoDaPermissao() {
  const { permissao, pedir } = useNotificacoes()
  if (!pushDisponivel()) return <Texto variante="suave">{TEXTOS.pushIndisponivel}</Texto>
  if (permissao === null || permissao === 'concedida') return null
  return (
    <View style={estilos.permissao}>
      <Texto>{TEXTOS.notificacoesBloqueadas}</Texto>
      {permissao === 'pode_pedir' ? (
        <Botao
          rotulo={TEXTOS.permitirNotificacoes}
          variante="secundario"
          aoTocar={() => void pedir()}
          testID="mais-permitir-notificacoes"
        />
      ) : (
        <Botao
          rotulo={TEXTOS.abrirConfiguracoes}
          variante="secundario"
          aoTocar={() => void Linking.openSettings()}
          testID="mais-abrir-configuracoes"
        />
      )}
    </View>
  )
}

interface PropsDaChave {
  rotulo: string
  ajuda: string
  ligada: boolean
  aoMudar: (valor: boolean) => void
  desabilitada: boolean
  testID: string
}

function Chave({ rotulo, ajuda, ligada, aoMudar, desabilitada, testID }: PropsDaChave) {
  return (
    <View style={estilos.chave}>
      <View style={estilos.textos}>
        <Texto>{rotulo}</Texto>
        <Texto variante="suave">{ajuda}</Texto>
      </View>
      <Interruptor
        rotulo={rotulo}
        ligado={ligada}
        aoMudar={aoMudar}
        desabilitado={desabilitada}
        testID={testID}
      />
    </View>
  )
}

const estilos = StyleSheet.create({
  chave: { minHeight: ALVO_MINIMO, flexDirection: 'row', alignItems: 'center', gap: 12 },
  textos: { flex: 1, gap: 2 },
  permissao: { gap: 8 },
})
