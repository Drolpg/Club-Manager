import { useEffect, useRef, useState } from 'react'
import { Linking, StyleSheet, View } from 'react-native'

import {
  apagarArquivo,
  escolherArquivo,
  escolherDaGaleria,
  tirarFoto,
  type ComprovanteEscolhido,
  type ResultadoDaEscolha,
} from '@/arquivos/comprovantes'
import { useMontado } from '@/arquivos/montado'
import { useQuemPedeAFoto } from '@/arquivos/useQuemPedeAFoto'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, GrupoDoFormulario, Texto } from '@/ui'

export interface EscolhaDoComprovante {
  comprovante: ComprovanteEscolhido | null
  trocando: boolean
  semPermissaoCamera: boolean
  erroMidia: string | null
  aplicar: (resultado: ResultadoDaEscolha) => void
  trocar: () => void
  remover: () => void
  /** Depois do envio aceito: apaga a cópia e esquece o comprovante. */
  descartarEnviado: () => void
}

// A cópia do comprovante fica só em cache/envios/ e é apagada ao trocar, ao remover, depois do envio e ao
// desmontar o formulário (fechar ou sair da tela), como no A5 (RF-170, RNF-17, ADR-025).
export function useEscolhaDoComprovante(
  inicial: ComprovanteEscolhido | null = null,
  erroInicial: string | null = null,
): EscolhaDoComprovante {
  const [comprovante, definirComprovante] = useState<ComprovanteEscolhido | null>(inicial)
  const [trocando, definirTrocando] = useState(false)
  const [semPermissaoCamera, definirSemPermissaoCamera] = useState(false)
  const [erroMidia, definirErroMidia] = useState<string | null>(erroInicial)
  const atual = useRef<ComprovanteEscolhido | null>(inicial)
  atual.current = comprovante
  const montado = useMontado()

  useEffect(() => () => apagarArquivo(atual.current?.uri), [])

  function aplicar(resultado: ResultadoDaEscolha) {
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
      if (atual.current && atual.current.uri !== resultado.comprovante.uri) apagarArquivo(atual.current.uri)
      atual.current = resultado.comprovante
      definirComprovante(resultado.comprovante)
      definirTrocando(false)
    }
  }

  function remover() {
    apagarArquivo(atual.current?.uri)
    atual.current = null
    definirComprovante(null)
    definirTrocando(false)
  }

  return {
    comprovante,
    trocando,
    semPermissaoCamera,
    erroMidia,
    aplicar,
    trocar: () => definirTrocando(true),
    remover,
    descartarEnviado: remover,
  }
}

/** Escolha do comprovante ou da cotação com câmera, galeria e arquivo, nos formulários do financeiro. */
export function EscolhaDeComprovante({
  escolha,
  rotulo,
  erros,
  prefixo,
  textoEscolhido = TEXTOS.comprovanteEscolhido,
  emCartao,
  comAviso = false,
}: {
  escolha: EscolhaDoComprovante
  rotulo: string
  erros: string[] | undefined
  prefixo: string
  textoEscolhido?: (nome: string) => string
  emCartao?: boolean
  /** O aviso para cobrir CPF, agência e conta. Só em comprovante: cotação e documento também passam aqui. */
  comAviso?: boolean
}) {
  const conectado = useConectado()
  const quemPede = useQuemPedeAFoto()
  const { comprovante } = escolha
  return (
    <GrupoDoFormulario titulo={rotulo} emCartao={emCartao} testID={`${prefixo}-comprovante`}>
      {comprovante && (
        <View style={estilos.grupo}>
          <Texto>{textoEscolhido(comprovante.nome)}</Texto>
          <View style={estilos.linha}>
            <Botao
              rotulo={TEXTOS.trocar}
              variante="secundario"
              aoTocar={escolha.trocar}
              testID={`${prefixo}-trocar`}
            />
            <Botao
              rotulo={TEXTOS.remover}
              variante="secundario"
              aoTocar={escolha.remover}
              testID={`${prefixo}-remover`}
            />
          </View>
        </View>
      )}
      {(!comprovante || escolha.trocando) && (
        <View style={estilos.grupo}>
          {comAviso && <Texto variante="suave">{TEXTOS.avisoDoComprovante}</Texto>}
          <Botao
            rotulo={TEXTOS.tirarFoto}
            variante="secundario"
            aoTocar={() => void tirarFoto(quemPede).then(escolha.aplicar)}
            desabilitado={!conectado}
            testID={`${prefixo}-tirar-foto`}
          />
          <Botao
            rotulo={TEXTOS.escolherDaGaleria}
            variante="secundario"
            aoTocar={() => void escolherDaGaleria(quemPede).then(escolha.aplicar)}
            desabilitado={!conectado}
            testID={`${prefixo}-galeria`}
          />
          <Botao
            rotulo={TEXTOS.escolherArquivo}
            variante="secundario"
            aoTocar={() => void escolherArquivo().then(escolha.aplicar)}
            desabilitado={!conectado}
            testID={`${prefixo}-arquivo`}
          />
        </View>
      )}
      {escolha.semPermissaoCamera && (
        <View style={estilos.grupo}>
          <Texto variante="erro">{TEXTOS.semPermissaoCamera}</Texto>
          <Botao
            rotulo={TEXTOS.abrirConfiguracoes}
            variante="secundario"
            aoTocar={() => void Linking.openSettings()}
            testID={`${prefixo}-abrir-configuracoes`}
          />
        </View>
      )}
      {escolha.erroMidia && <Texto variante="erro">{escolha.erroMidia}</Texto>}
      {(erros ?? []).map((erro) => (
        <Texto key={erro} variante="erro">
          {erro}
        </Texto>
      ))}
    </GrupoDoFormulario>
  )
}

const estilos = StyleSheet.create({
  grupo: { gap: 8 },
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})
