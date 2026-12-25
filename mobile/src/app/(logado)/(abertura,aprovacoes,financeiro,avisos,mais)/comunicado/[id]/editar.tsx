import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { useEditarComunicado } from '@/comunicados/comandos'
import { useDetalheDoComunicado, type Comunicado } from '@/comunicados/consultas'
import { FormularioDoComunicado, type ValoresDoComunicado } from '@/comunicados/FormularioDoComunicado'
import { mudou, usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useNavegarNoFoco } from '@/envio/useNavegarNoFoco'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, FalhaDaLista, ListaCarregando, Tela, Texto } from '@/ui'

function Formulario({ comunicado }: { comunicado: Comunicado }) {
  const conectado = useConectado()
  const editar = useEditarComunicado(comunicado.id)
  // Os dados entram uma vez: uma nova consulta do comunicado não apaga o que foi digitado.
  const [iniciais] = useState<ValoresDoComunicado>({
    tipo: comunicado.tipo,
    titulo: comunicado.titulo,
    texto: comunicado.texto,
    documentosIds: comunicado.documentos.map((documento) => documento.id),
  })
  const [valores, definirValores] = useState(iniciais)
  const [jaLigados] = useState(comunicado.documentos)
  const [erro, definirErro] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const navegarNoFoco = useNavegarNoFoco()
  const campos = errosPorCampo(erro)
  const temErroDeCampo = Object.keys(campos).length > 0
  usePerguntarAntesDeDescartar(mudou(valores, iniciais) && !editar.isPending && !editar.isSuccess)

  async function salvar() {
    definirErro(null)
    try {
      await editar.mutateAsync({
        titulo: valores.titulo,
        texto: valores.texto,
        documentosIds: valores.documentosIds,
      })
      navegarNoFoco(() =>
        router.dismissTo({
          pathname: '/comunicado/[id]',
          params: { id: comunicado.id, aviso: 'atualizado' },
        }),
      )
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <ScrollView
      testID="editar-comunicado"
      contentContainerStyle={estilos.conteudo}
      keyboardShouldPersistTaps="handled"
    >
      <FormularioDoComunicado
        modo="editar"
        valores={valores}
        aoMudar={definirValores}
        erros={campos}
        jaLigados={jaLigados}
      />
      {erro !== null && !temErroDeCampo && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
      <Botao
        rotulo={TEXTOS.salvarEdicao}
        aoTocar={() => void travar(salvar)}
        desabilitado={!conectado || editar.isPending}
        testID="comunicado-salvar-edicao"
      />
    </ScrollView>
  )
}

// Editar o comunicado (RF-135): título, texto e documentos; o tipo não muda.
export default function EditarComunicadoTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const detalhe = useDetalheDoComunicado(id)

  return (
    <Tela>
      <TopoComVoltar
        titulo={TEXTOS.editarComunicado}
        testID="comunicado-editar-voltar"
        semHistorico="/"
      />
      {detalhe.data ? (
        <Formulario comunicado={detalhe.data} />
      ) : (
        <View style={estilos.conteudo}>
          {detalhe.error ? (
            <FalhaDaLista
              mensagem={mensagemDoErro(detalhe.error)}
              aoTentar={() => void detalhe.refetch()}
            />
          ) : (
            <ListaCarregando />
          )}
        </View>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
