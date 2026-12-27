import { router } from 'expo-router'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Linking, ScrollView, StyleSheet, View } from 'react-native'

import {
  apagarArquivo,
  escolherArquivo,
  escolherDaGaleria,
  recuperarFotoPendente,
  tirarFoto,
  type ComprovanteEscolhido,
  type ResultadoDaEscolha,
} from '@/arquivos/comprovantes'
import { useMontado } from '@/arquivos/montado'
import { useQuemPedeAFoto } from '@/arquivos/useQuemPedeAFoto'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { EnvioConfirmado } from '@/envio/EnvioConfirmado'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useRegistrarEntrada } from '@/financeiro/comandos'
import { useCategoriasEntrada } from '@/financeiro/consultas'
import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { dataDeHoje, dataParaApi } from '@/formatos/data'
import { valorParaApi } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, CampoDeData, CampoDeEscolha, ErrosDoCampo, Secao, Tela, Texto } from '@/ui'

// Registro de entrada sem devedor (RF-071). O comprovante é opcional e fica só em cache/envios/ até o
// envio, a troca, a remoção ou a saída da tela (RF-170, RNF-17).
export default function NovaEntradaTela() {
  const conectado = useConectado()
  const quemPede = useQuemPedeAFoto()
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
  const [registradaId, definirRegistradaId] = useState<string | null>(null)
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null)
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const campos = errosPorCampo(erroEnvio)
  const preenchido =
    Boolean(categoriaId || valorTexto || origem || evidencia || comprovante) || dataTexto !== dataDeHoje()
  usePerguntarAntesDeDescartar(preenchido && !registrar.isPending)

  const comprovanteRef = useRef<ComprovanteEscolhido | null>(null)
  comprovanteRef.current = comprovante
  const montado = useMontado()

  // Ao sair da tela, o arquivo escolhido e não enviado é apagado.
  useEffect(() => () => apagarArquivo(comprovanteRef.current?.uri), [])

  // O Android pode encerrar o app com a câmera aberta: a foto tirada volta aqui ao reabrir a tela.
  useEffect(() => {
    let ativo = true
    void recuperarFotoPendente(quemPede).then((resultado) => {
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
  }, [quemPede])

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
    definirRegistradaId(null)
    definirErroEnvio(null)
    const enviado = comprovante
    try {
      const registrada = await registrar.mutateAsync({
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
      comprovanteRef.current = null
      limparFormulario()
      definirRegistradaId(registrada.id)
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.novaEntrada} testID="nova-entrada-voltar" />
      <ScrollView
        ref={rolagem}
        testID="nova-entrada"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        {registradaId && (
          <EnvioConfirmado
            texto={TEXTOS.entradaRegistrada}
            rolagem={rolagem}
            ver={{
              rotulo: TEXTOS.verEntrada,
              aoTocar: () => router.push({ pathname: '/entrada/[id]', params: { id: registradaId } }),
            }}
            outra={{ rotulo: TEXTOS.registrarOutra, aoTocar: () => definirRegistradaId(null) }}
          />
        )}

        <CampoDeEscolha
          titulo={TEXTOS.campoCategoria}
          opcoes={categorias.data ?? []}
          escolhido={categoriaId}
          aoEscolher={definirCategoriaId}
          dica={TEXTOS.escolhaACategoria}
          erros={campos.categoria_id}
          prefixo="nova-entrada-categoria"
          emCartao
        >
          <EstadoDaLista consulta={categorias} />
        </CampoDeEscolha>

        <Secao titulo={TEXTOS.dadosDaEntrada}>
          <Campo
            rotulo={TEXTOS.campoValorReais}
            valor={valorTexto}
            aoMudar={definirValorTexto}
            keyboardType="decimal-pad"
            erros={campos.valor}
            testID="nova-entrada-valor"
          />
          <CampoDeData
            rotulo={TEXTOS.campoData}
            valor={dataTexto}
            aoMudar={definirDataTexto}
            erros={campos.data}
            limite="ate-hoje"
            testID="nova-entrada-data"
          />
          <Campo
            rotulo={TEXTOS.campoOrigem}
            informacao={TEXTOS.explicacoes.campos.origem}
            valor={origem}
            aoMudar={definirOrigem}
            maxLength={150}
            erros={campos.origem}
            testID="nova-entrada-origem"
          />
          <Campo
            rotulo={TEXTOS.campoEvidenciaTexto}
            informacao={TEXTOS.explicacoes.campos.evidencia}
            dica={TEXTOS.dicaDaEvidencia}
            valor={evidencia}
            aoMudar={definirEvidencia}
            multiline
            maxLength={1000}
            erros={campos.evidencia_texto}
            testID="nova-entrada-evidencia"
          />
        </Secao>

        <Secao titulo={TEXTOS.campoComprovanteOpcional}>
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
              <Texto variante="suave">{TEXTOS.avisoDoComprovante}</Texto>
              <Botao
                rotulo={TEXTOS.tirarFoto}
                variante="secundario"
                aoTocar={() => void tirarFoto(quemPede).then(aplicarEscolha)}
                testID="nova-entrada-tirar-foto"
              />
              <Botao
                rotulo={TEXTOS.escolherDaGaleria}
                variante="secundario"
                aoTocar={() => void escolherDaGaleria(quemPede).then(aplicarEscolha)}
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
        </Secao>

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
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
  grupo: { gap: 8 },
})
