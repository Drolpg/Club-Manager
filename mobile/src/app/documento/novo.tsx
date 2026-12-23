import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { CamposDoArquivo } from '@/documentos/CamposDoArquivo'
import { useEnviarDocumento } from '@/documentos/comandos'
import { useReferenciasDaComunicacao } from '@/documentos/consultas'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useEscolhaDoComprovante } from '@/financeiro/EscolhaDeComprovante'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useFotoRecuperada } from '@/financeiro/fotoRecuperada'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Tela, Texto } from '@/ui'

// Os limites do domínio da API: com eles no campo, o erro de tamanho não chega a acontecer.
const LIMITE_DO_TITULO = 120
const LIMITE_DA_DESCRICAO = 1000

// Enviar um documento, sobre as abas (RF-139, RF-170): a tela aparece pelo botão que a API libera; o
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
  const campos = errosPorCampo(erro)
  const { aplicar } = arquivo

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
      router.replace({ pathname: '/documento/[id]', params: { id: criado.id } })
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
            <FalhaDaArea erro={referencias.error} aoTentar={() => void referencias.refetch()} />
          ) : (
            <Texto variante="suave">{TEXTOS.carregando}</Texto>
          )}
        </View>
      ) : (
        <ScrollView testID="enviar-documento" contentContainerStyle={estilos.conteudo}>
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
          <View style={estilos.grupo}>
            <Texto variante="forte">{TEXTOS.campoCategoriaDoDocumento}</Texto>
            {referencias.data.categorias.map((categoria) => (
              <ItemDeEscolha
                key={categoria.id}
                rotulo={categoria.nome}
                escolhido={categoriaId === categoria.id}
                aoEscolher={() => definirCategoriaId(categoria.id)}
                testID={`documento-categoria-${categoria.id}`}
              />
            ))}
            {(campos.categoria_id ?? []).map((mensagem) => (
              <Texto key={mensagem} variante="erro">
                {mensagem}
              </Texto>
            ))}
          </View>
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
  conteudo: { padding: 24, gap: 16 },
  grupo: { gap: 8 },
})
