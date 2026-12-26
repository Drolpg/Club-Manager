import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { CamposDoArquivo } from '@/documentos/CamposDoArquivo'
import { useEnviarDocumento } from '@/documentos/comandos'
import { useReferenciasDaComunicacao } from '@/documentos/consultas'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useNavegarNoFoco } from '@/envio/useNavegarNoFoco'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useEscolhaDoComprovante } from '@/financeiro/EscolhaDeComprovante'
import { useFotoRecuperada } from '@/financeiro/fotoRecuperada'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import {
  Botao,
  Campo,
  CampoDeEscolha,
  FalhaDaLista,
  ListaCarregando,
  Secao,
  Tela,
  Texto,
} from '@/ui'

// Os limites do domínio da API: com eles no campo, o erro de tamanho não chega a acontecer.
const LIMITE_DO_TITULO = 120
const LIMITE_DA_DESCRICAO = 1000

// Enviar um documento (RF-139, RF-170): a tela aparece pelo botão que a API libera; o
// documento criado toma o lugar dela. Tipo e tamanho do arquivo são conferidos pela API.
export default function EnviarDocumentoTela() {
  const conectado = useConectado()
  const referencias = useReferenciasDaComunicacao(true)
  const enviar = useEnviarDocumento()
  const arquivo = useEscolhaDoComprovante()
  const foto = useFotoRecuperada(true)
  const [titulo, definirTitulo] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [categoriaId, definirCategoriaId] = useState<string | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const navegarNoFoco = useNavegarNoFoco()
  const campos = errosPorCampo(erro)
  const { aplicar } = arquivo
  const preenchido = Boolean(titulo || descricao || categoriaId || arquivo.comprovante)
  usePerguntarAntesDeDescartar(preenchido && !enviar.isPending && !enviar.isSuccess)

  useEffect(() => {
    if (foto?.comprovante) aplicar({ tipo: 'ok', comprovante: foto.comprovante })
    // A foto chega uma vez por tela.
  }, [foto])

  async function enviarDocumento() {
    definirErro(null)
    try {
      const criado = await enviar.mutateAsync({
        titulo,
        descricao,
        categoriaId,
        arquivo: arquivo.comprovante,
      })
      arquivo.descartarEnviado()
      navegarNoFoco(() => router.replace({ pathname: '/documento/[id]', params: { id: criado.id } }))
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <Tela>
      <TopoComVoltar
        titulo={TEXTOS.enviarDocumento}
        testID="documento-novo-voltar"
        semHistorico="/documentos"
      />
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
          testID="enviar-documento"
          contentContainerStyle={estilos.conteudo}
          keyboardShouldPersistTaps="handled"
        >
          <Secao titulo={TEXTOS.sobreODocumento}>
            <Campo
              rotulo={TEXTOS.campoTituloDoDocumento}
              valor={titulo}
              aoMudar={definirTitulo}
              maxLength={LIMITE_DO_TITULO}
              erros={campos.titulo}
              testID="documento-campo-titulo"
            />
            <Campo
              rotulo={TEXTOS.campoDescricaoOpcional}
              valor={descricao}
              aoMudar={definirDescricao}
              maxLength={LIMITE_DA_DESCRICAO}
              multiline
              erros={campos.descricao}
              testID="documento-campo-descricao"
            />
          </Secao>
          <CampoDeEscolha
            titulo={TEXTOS.campoCategoriaDoDocumento}
            opcoes={referencias.data.categorias}
            escolhido={categoriaId}
            aoEscolher={definirCategoriaId}
            erros={campos.categoria_id}
            prefixo="documento-categoria"
            emCartao
          />
          <CamposDoArquivo escolha={arquivo} erros={campos.arquivo} prefixo="documento-arquivo" />
          {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
          <Botao
            rotulo={TEXTOS.enviarDocumento}
            aoTocar={() => void travar(enviarDocumento)}
            desabilitado={!conectado || enviar.isPending}
            testID="documento-enviar"
          />
        </ScrollView>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
