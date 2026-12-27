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
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { dataDeHoje, dataParaApi } from '@/formatos/data'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, TEXTOS } from '@/textos'
import { Botao, CampoDeData, ItemDeEscolha, Secao, Texto } from '@/ui'

import { useComandoDaCobranca } from './comandos'
import { usePessoasEscolha } from './consultas'
import { mensagemDoErroDaCobranca } from './erros'
import { textoDaAcaoDaCobranca } from './rotulos'
import { SeletorDePessoas } from './SeletorDePessoas'

type Forma = 'COMPROVANTE' | 'EM_MAO'

export function FormularioDePagamento({
  cobrancaId,
  comprovanteInicial = null,
  erroInicial = null,
  aoFechar,
  aoConcluir,
}: {
  cobrancaId: string
  comprovanteInicial?: ComprovanteEscolhido | null
  erroInicial?: string | null
  aoFechar: () => void
  aoConcluir: () => void
}) {
  const conectado = useConectado()
  const quemPede = useQuemPedeAFoto()
  const comando = useComandoDaCobranca(cobrancaId)
  const [forma, definirForma] = useState<Forma>('COMPROVANTE')
  const [dataTexto, definirDataTexto] = useState<string>(() => dataDeHoje())
  const [comprovante, definirComprovante] = useState<ComprovanteEscolhido | null>(comprovanteInicial)
  const [trocando, definirTrocando] = useState(false)
  const [semPermissaoCamera, definirSemPermissaoCamera] = useState(false)
  const [erroMidia, definirErroMidia] = useState<string | null>(erroInicial)
  const [recebedorId, definirRecebedorId] = useState<string | null>(null)
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()

  const comprovanteRef = useRef<ComprovanteEscolhido | null>(comprovanteInicial)
  comprovanteRef.current = comprovante
  const montado = useMontado()

  useEffect(() => {
    return () => {
      apagarArquivo(comprovanteRef.current?.uri)
    }
  }, [])

  const pessoas = usePessoasEscolha('recebedor', forma === 'EM_MAO')
  const campos = errosPorCampo(erroEnvio)
  const preenchido = Boolean(comprovante || recebedorId) || dataTexto !== dataDeHoje()
  usePerguntarAntesDeDescartar(preenchido && !comando.isPending)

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

  async function confirmar() {
    definirErroEnvio(null)
    const dataPagamento = dataParaApi(dataTexto)
    try {
      if (forma === 'COMPROVANTE') {
        if (!comprovante) return
        const enviado = comprovante
        await comando.mutateAsync({
          acao: 'registrar_pagamento',
          forma: 'COMPROVANTE',
          data_pagamento: dataPagamento,
          comprovante: enviado,
        })
        apagarArquivo(enviado.uri)
        comprovanteRef.current = null
        definirComprovante(null)
      } else {
        if (!recebedorId) return
        await comando.mutateAsync({
          acao: 'registrar_pagamento',
          forma: 'EM_MAO',
          data_pagamento: dataPagamento,
          recebedor_id: recebedorId,
        })
      }
      aoConcluir()
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  const podeConfirmar =
    conectado && !comando.isPending && (forma === 'COMPROVANTE' ? Boolean(comprovante) : Boolean(recebedorId))

  return (
    <Secao titulo={textoDaAcaoDaCobranca('registrar_pagamento')}>
      <View style={estilos.grupo}>
        <Texto variante="forte">{TEXTOS.campoForma}</Texto>
        <ItemDeEscolha
          rotulo={TEXTOS.formaComprovante}
          escolhido={forma === 'COMPROVANTE'}
          aoEscolher={() => definirForma('COMPROVANTE')}
          testID="pagamento-forma-comprovante"
        />
        <ItemDeEscolha
          rotulo={TEXTOS.formaEmMao}
          escolhido={forma === 'EM_MAO'}
          aoEscolher={() => definirForma('EM_MAO')}
          testID="pagamento-forma-em-mao"
        />
      </View>

      <CampoDeData
        rotulo={TEXTOS.campoDataPagamento}
        valor={dataTexto}
        aoMudar={definirDataTexto}
        erros={campos.data_pagamento}
        limite="ate-hoje"
        testID="pagamento-data"
      />

      {forma === 'COMPROVANTE' ? (
        <View style={estilos.grupo}>
          {comprovante && (
            <View style={estilos.escolhido}>
              <Texto variante="forte">{TEXTOS.comprovanteEscolhido(comprovante.nome)}</Texto>
              <View style={estilos.linhaBotoes}>
                <Botao
                  rotulo={TEXTOS.trocar}
                  variante="secundario"
                  aoTocar={() => definirTrocando(true)}
                  testID="pagamento-trocar-comprovante"
                />
                <Botao
                  rotulo={TEXTOS.remover}
                  variante="secundario"
                  aoTocar={removerComprovante}
                  testID="pagamento-remover-comprovante"
                />
              </View>
            </View>
          )}

          {(!comprovante || trocando) && (
            <View style={estilos.grupo}>
              <Texto variante="suave">{TEXTOS.avisoDoComprovante}</Texto>
              <Botao
                rotulo={TEXTOS.tirarFoto}
                variante="secundario"
                aoTocar={() => void tirarFoto(quemPede).then(aplicarEscolha)}
                testID="pagamento-tirar-foto"
              />
              <Botao
                rotulo={TEXTOS.escolherDaGaleria}
                variante="secundario"
                aoTocar={() => void escolherDaGaleria(quemPede).then(aplicarEscolha)}
                testID="pagamento-escolher-galeria"
              />
              <Botao
                rotulo={TEXTOS.escolherArquivo}
                variante="secundario"
                aoTocar={() => void escolherArquivo().then(aplicarEscolha)}
                testID="pagamento-escolher-arquivo"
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
                testID="pagamento-abrir-configuracoes"
              />
            </View>
          )}

          {erroMidia && <Texto variante="erro">{erroMidia}</Texto>}
          {(campos.comprovante ?? []).map((erro) => (
            <Texto key={erro} variante="erro">
              {erro}
            </Texto>
          ))}
        </View>
      ) : (
        <SeletorDePessoas
          modo="unico"
          rotulo={TEXTOS.campoRecebedor}
          consulta={pessoas}
          selecionado={recebedorId}
          aoMudar={definirRecebedorId}
          erros={campos.recebedor_id}
          testIDPrefixo="recebedor"
        />
      )}

      {erroEnvio !== null && <Texto variante="erro">{mensagemDoErroDaCobranca(erroEnvio)}</Texto>}

      <View style={estilos.grupo}>
        <Botao
          rotulo={TEXTOS.confirmar}
          aoTocar={() => void travar(confirmar)}
          desabilitado={!podeConfirmar}
          testID="pagamento-confirmar"
        />
        <Botao
          rotulo={TEXTOS.fechar}
          variante="secundario"
          aoTocar={aoFechar}
          testID="pagamento-fechar"
        />
      </View>
    </Secao>
  )
}

const estilos = StyleSheet.create({
  grupo: { gap: 8 },
  escolhido: { gap: 8 },
  linhaBotoes: { gap: 8 },
})
