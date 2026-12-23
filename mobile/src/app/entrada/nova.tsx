import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import {
  apagarArquivo,
  apagarEnvios,
  escolherArquivo,
  escolherDaGaleria,
  recuperarFotoPendente,
  tirarFoto,
  type ComprovanteEscolhido,
  type ResultadoDaEscolha,
} from '@/arquivos/comprovantes'
import { useMontado } from '@/arquivos/montado'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useRegistrarEntrada } from '@/financeiro/comandos'
import { useCategoriasEntrada } from '@/financeiro/consultas'
import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { dataDeHoje, dataParaApi } from '@/formatos/data'
import { valorParaApi } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Botao, Campo, ItemDeEscolha, Tela, Texto } from '@/ui'

function voltar() {
  if (router.canGoBack()) router.back()
  else router.navigate('/financeiro')
}

function ErrosDoCampo({ erros }: { erros: string[] | undefined }) {
  return (
    <>
      {(erros ?? []).map((erro) => (
        <Texto key={erro} variante="erro">
          {erro}
        </Texto>
      ))}
    </>
  )
}

// Registro de entrada sem devedor (RF-071). O comprovante é opcional e fica só em cache/envios/ até o
// envio, a troca, a remoção ou a saída da tela; "Voltar" descarta tudo sem confirmação (RF-170, RNF-17).
export default function NovaEntradaTela() {
  const { tema } = useMarca()
  const conectado = useConectado()
  const categorias = useCategoriasEntrada()
  const registrar = useRegistrarEntrada()

  const [categoriaId, definirCategoriaId] = useState<string | null>(null)
  const [valorTexto, definirValorTexto] = useState('')
  const [dataTexto, definirDataTexto] = useState(() => dataDeHoje())
  const [origem, definirOrigem] = useState('')
  const [evidencia, definirEvidencia] = useState('')
  const [comprovante, definirComprovante] = useState<ComprovanteEscolhido | null>(null)
  const [trocando, definirTrocando] = useState(false)
  const [semPermissaoCamera, definirSemPermissaoCamera] = useState(false)
  const [erroMidia, definirErroMidia] = useState<string | null>(null)
  const [aviso, definirAviso] = useState<string | null>(null)
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const campos = errosPorCampo(erroEnvio)

  const comprovanteRef = useRef<ComprovanteEscolhido | null>(null)
  comprovanteRef.current = comprovante
  const montado = useMontado()

  // Ao sair da tela, o arquivo escolhido e não enviado é apagado.
  useEffect(() => () => apagarArquivo(comprovanteRef.current?.uri), [])

  // O Android pode encerrar o app com a câmera aberta: a foto tirada volta aqui ao reabrir a tela.
  useEffect(() => {
    let ativo = true
    void recuperarFotoPendente().then((resultado) => {
      if (!ativo) {
        if (resultado.tipo === 'ok') apagarArquivo(resultado.comprovante.uri)
        return
      }
      if (resultado.tipo === 'ok') definirComprovante(resultado.comprovante)
      else if (resultado.tipo === 'erro_sistema') definirErroMidia(TEXTOS.fotoPerdida)
      else if (resultado.tipo === 'erro_preparo') definirErroMidia(TEXTOS.falhaPrepararFoto)
    })
    return () => {
      ativo = false
    }
  }, [])

  function aplicarEscolha(resultado: ResultadoDaEscolha) {
    if (!montado.current) {
      if (resultado.tipo === 'ok') apagarArquivo(resultado.comprovante.uri)
      return
    }
    definirSemPermissaoCamera(false)
    definirErroMidia(null)
    if (resultado.tipo === 'sem_permissao') {
      definirSemPermissaoCamera(true)
      return
    }
    if (resultado.tipo === 'erro') {
      definirErroMidia(TEXTOS.falhaPrepararFoto)
      return
    }
    if (resultado.tipo === 'ok') {
      if (comprovanteRef.current && comprovanteRef.current.uri !== resultado.comprovante.uri) {
        apagarArquivo(comprovanteRef.current.uri)
      }
      definirComprovante(resultado.comprovante)
      definirTrocando(false)
    }
  }

  function removerComprovante() {
    apagarArquivo(comprovanteRef.current?.uri)
    definirComprovante(null)
    definirTrocando(false)
  }

  function limparFormulario() {
    definirCategoriaId(null)
    definirValorTexto('')
    definirDataTexto(dataDeHoje())
    definirOrigem('')
    definirEvidencia('')
    definirComprovante(null)
    definirTrocando(false)
  }

  async function enviar() {
    if (!categoriaId) return
    definirAviso(null)
    definirErroEnvio(null)
    const enviado = comprovante
    try {
      await registrar.mutateAsync({
        corpo: {
          categoria_id: categoriaId,
          valor: valorParaApi(valorTexto) ?? '',
          data: dataParaApi(dataTexto),
          origem,
          evidencia_texto: evidencia,
        },
        comprovante: enviado,
      })
      apagarArquivo(enviado?.uri)
      apagarEnvios()
      comprovanteRef.current = null
      limparFormulario()
      definirAviso(TEXTOS.entradaRegistrada)
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  return (
    <Tela>
      <View style={estilos.topo}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={TEXTOS.voltar}
          onPress={voltar}
          style={estilos.voltar}
          testID="nova-entrada-voltar"
        >
          <Ionicons name="arrow-back" size={24} color={tema.texto} />
        </Pressable>
        <Texto variante="titulo" accessibilityRole="header" style={estilos.titulo}>
          {TEXTOS.novaEntrada}
        </Texto>
      </View>

      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        {aviso && <Texto variante="forte">{aviso}</Texto>}

        <View style={estilos.grupo}>
          <Texto variante="forte">{TEXTOS.campoCategoria}</Texto>
          {categorias.data && !categoriaId && (
            <Texto variante="suave">{TEXTOS.escolhaACategoria}</Texto>
          )}
          <EstadoDaLista consulta={categorias} />
          {(categorias.data ?? []).map((categoria) => (
            <ItemDeEscolha
              key={categoria.id}
              rotulo={categoria.nome}
              escolhido={categoriaId === categoria.id}
              aoEscolher={() => definirCategoriaId(categoria.id)}
              testID={`nova-entrada-categoria-${categoria.id}`}
            />
          ))}
          <ErrosDoCampo erros={campos.categoria_id} />
        </View>

        <Campo
          rotulo={TEXTOS.campoValorReais}
          valor={valorTexto}
          aoMudar={definirValorTexto}
          keyboardType="decimal-pad"
          erros={campos.valor}
          testID="nova-entrada-valor"
        />
        <Campo
          rotulo={TEXTOS.campoData}
          valor={dataTexto}
          aoMudar={definirDataTexto}
          keyboardType="numbers-and-punctuation"
          placeholder={TEXTOS.dicaData}
          erros={campos.data}
          testID="nova-entrada-data"
        />
        <Campo
          rotulo={TEXTOS.campoOrigem}
          valor={origem}
          aoMudar={definirOrigem}
          maxLength={150}
          erros={campos.origem}
          testID="nova-entrada-origem"
        />
        <Campo
          rotulo={TEXTOS.campoEvidenciaTexto}
          valor={evidencia}
          aoMudar={definirEvidencia}
          multiline
          maxLength={1000}
          erros={campos.evidencia_texto}
          testID="nova-entrada-evidencia"
        />

        <View style={estilos.grupo}>
          <Texto variante="forte">{TEXTOS.campoComprovanteOpcional}</Texto>
          {comprovante && (
            <View style={estilos.grupo}>
              <Texto>{TEXTOS.comprovanteEscolhido(comprovante.nome)}</Texto>
              <Botao
                rotulo={TEXTOS.trocar}
                variante="secundario"
                aoTocar={() => definirTrocando(true)}
                testID="nova-entrada-trocar"
              />
              <Botao
                rotulo={TEXTOS.remover}
                variante="secundario"
                aoTocar={removerComprovante}
                testID="nova-entrada-remover"
              />
            </View>
          )}
          {(!comprovante || trocando) && (
            <View style={estilos.grupo}>
              <Botao
                rotulo={TEXTOS.tirarFoto}
                variante="secundario"
                aoTocar={() => void tirarFoto().then(aplicarEscolha)}
                testID="nova-entrada-tirar-foto"
              />
              <Botao
                rotulo={TEXTOS.escolherDaGaleria}
                variante="secundario"
                aoTocar={() => void escolherDaGaleria().then(aplicarEscolha)}
                testID="nova-entrada-galeria"
              />
              <Botao
                rotulo={TEXTOS.escolherArquivo}
                variante="secundario"
                aoTocar={() => void escolherArquivo().then(aplicarEscolha)}
                testID="nova-entrada-arquivo"
              />
            </View>
          )}
          {semPermissaoCamera && (
            <View style={estilos.grupo}>
              <Texto variante="erro">{TEXTOS.semPermissaoCamera}</Texto>
              <Botao
                rotulo={TEXTOS.abrirConfiguracoes}
                variante="secundario"
                aoTocar={() => void Linking.openSettings()}
                testID="nova-entrada-abrir-configuracoes"
              />
            </View>
          )}
          {erroMidia && <Texto variante="erro">{erroMidia}</Texto>}
          <ErrosDoCampo erros={campos.comprovante} />
        </View>

        {erroEnvio !== null && <Texto variante="erro">{mensagemDoErro(erroEnvio)}</Texto>}

        <Botao
          rotulo={TEXTOS.registrarEntrada}
          aoTocar={() => void travar(enviar)}
          desabilitado={!conectado || registrar.isPending || !categoriaId}
          testID="nova-entrada-enviar"
        />
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 16 },
  voltar: { minWidth: ALVO_MINIMO, minHeight: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1 },
  conteudo: { padding: 16, gap: 16, paddingBottom: 32 },
  grupo: { gap: 8 },
})
