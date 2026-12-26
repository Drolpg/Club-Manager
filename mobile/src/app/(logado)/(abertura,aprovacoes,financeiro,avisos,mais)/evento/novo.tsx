import { useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useNavegarNoFoco } from '@/envio/useNavegarNoFoco'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { usePropor } from '@/eventos/comandos'
import { aoRecusarAcessoEventos, useReferenciasDoEvento } from '@/eventos/consultas'
import { CamposDoEvento, corpoDoEvento, useEstadoDoEvento } from '@/eventos/FormularioDoEvento'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, FalhaDaLista, ListaCarregando, Tela, Texto } from '@/ui'

// Propor um evento (RF-085): a tela aparece pelo botão que a API libera; o evento criado toma
// o lugar dela. O aprovador indicado só aparece quando a API exige (RF-035, RNF-16).
export default function ProporEventoTela() {
  const conectado = useConectado()
  const cliente = useQueryClient()
  const referencias = useReferenciasDoEvento()
  const estado = useEstadoDoEvento()
  const propor = usePropor()
  const [erro, definirErro] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const navegarNoFoco = useNavegarNoFoco()
  usePerguntarAntesDeDescartar(estado.preenchido && !propor.isPending && !propor.isSuccess)

  async function enviar() {
    definirErro(null)
    try {
      const exigida = referencias.data?.precisa_indicar_aprovador ?? false
      const criado = await propor.mutateAsync({
        corpo: corpoDoEvento(estado.dados),
        aprovadorIndicadoId: exigida ? estado.aprovadorId : null,
      })
      navegarNoFoco(() => router.replace({ pathname: '/evento/[id]', params: { id: criado.id } }))
    } catch (falha) {
      aoRecusarAcessoEventos(cliente, falha)
      definirErro(falha)
    }
  }

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.proporEvento} testID="propor-evento-voltar" semHistorico="/eventos" />
      {!referencias.data ? (
        <View style={estilos.conteudo}>
          {referencias.isError ? (
            <FalhaDaLista
              mensagem={mensagemDoErro(referencias.error)}
              aoTentar={() => void referencias.refetch()}
            />
          ) : (
            <ListaCarregando />
          )}
        </View>
      ) : (
        <ScrollView
          testID="propor-evento"
          contentContainerStyle={estilos.conteudo}
          keyboardShouldPersistTaps="handled"
        >
          <CamposDoEvento modo="propor" estado={estado} referencias={referencias.data} erro={erro} />
          {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
          <Botao
            rotulo={TEXTOS.proporEvento}
            aoTocar={() => void travar(enviar)}
            desabilitado={!conectado || propor.isPending}
            testID="propor-evento-enviar"
          />
        </ScrollView>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
