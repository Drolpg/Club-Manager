import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet } from 'react-native'

import { usePublicar } from '@/comunicados/comandos'
import { FormularioDoComunicado, type ValoresDoComunicado } from '@/comunicados/FormularioDoComunicado'
import { mudou, usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useNavegarNoFoco } from '@/envio/useNavegarNoFoco'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Tela, Texto } from '@/ui'

const VALORES_INICIAIS: ValoresDoComunicado = { tipo: 'COMUNICADO', titulo: '', texto: '', documentosIds: [] }

// Publicar comunicado ou pauta (RF-132, RF-133): a tela aparece pelo botão que a API libera;
// o comunicado criado toma o lugar dela, e "Voltar" leva ao feed.
export default function PublicarComunicadoTela() {
  const conectado = useConectado()
  const publicar = usePublicar()
  const [valores, definirValores] = useState(VALORES_INICIAIS)
  const [erro, definirErro] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const navegarNoFoco = useNavegarNoFoco()
  const campos = errosPorCampo(erro)
  const temErroDeCampo = Object.keys(campos).length > 0
  usePerguntarAntesDeDescartar(
    mudou(valores, VALORES_INICIAIS) && !publicar.isPending && !publicar.isSuccess,
  )

  async function enviar() {
    definirErro(null)
    try {
      const criado = await publicar.mutateAsync(valores)
      navegarNoFoco(() => router.replace({ pathname: '/comunicado/[id]', params: { id: criado.id } }))
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <Tela>
      <TopoComVoltar
        titulo={TEXTOS.publicarComunicado}
        testID="comunicado-novo-voltar"
        semHistorico="/feed"
      />
      <ScrollView
        testID="publicar-comunicado"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        <FormularioDoComunicado modo="publicar" valores={valores} aoMudar={definirValores} erros={campos} />
        {erro !== null && !temErroDeCampo && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
        <Botao
          rotulo={TEXTOS.publicar}
          aoTocar={() => void travar(enviar)}
          desabilitado={!conectado || publicar.isPending}
          testID="comunicado-publicar"
        />
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
