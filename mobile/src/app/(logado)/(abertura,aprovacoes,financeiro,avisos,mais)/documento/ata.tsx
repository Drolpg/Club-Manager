import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet } from 'react-native'

import { CamposDoArquivo } from '@/documentos/CamposDoArquivo'
import { useRegistrarAta } from '@/documentos/comandos'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useNavegarNoFoco } from '@/envio/useNavegarNoFoco'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useEscolhaDoComprovante } from '@/financeiro/EscolhaDeComprovante'
import { useFotoRecuperada } from '@/financeiro/fotoRecuperada'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { dataOpcionalParaApi } from '@/formatos/data'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Secao, Tela, Texto } from '@/ui'

// Os limites do domínio da API: com eles no campo, o erro de tamanho não chega a acontecer.
const LIMITE_DO_TITULO = 120
const LIMITE_DA_DESCRICAO = 1000

// Registrar uma ata (RF-099, RF-170): a data vai em texto para a API, que confere se está
// presente e se não é futura; a ata criada toma o lugar desta tela.
export default function RegistrarAtaTela() {
  const conectado = useConectado()
  const registrar = useRegistrarAta()
  const arquivo = useEscolhaDoComprovante()
  const foto = useFotoRecuperada(true)
  const [titulo, definirTitulo] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [data, definirData] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const navegarNoFoco = useNavegarNoFoco()
  const campos = errosPorCampo(erro)
  const { aplicar } = arquivo
  const preenchido = Boolean(titulo || descricao || data || arquivo.comprovante)
  usePerguntarAntesDeDescartar(preenchido && !registrar.isPending && !registrar.isSuccess)

  useEffect(() => {
    if (foto?.comprovante) aplicar({ tipo: 'ok', comprovante: foto.comprovante })
    // A foto chega uma vez por tela.
  }, [foto])

  async function registrarAta() {
    definirErro(null)
    try {
      const criada = await registrar.mutateAsync({
        titulo,
        descricao,
        dataDaReuniao: dataOpcionalParaApi(data),
        arquivo: arquivo.comprovante,
      })
      arquivo.descartarEnviado()
      navegarNoFoco(() => router.replace({ pathname: '/documento/[id]', params: { id: criada.id } }))
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <Tela>
      <TopoComVoltar
        titulo={TEXTOS.registrarAta}
        testID="documento-ata-voltar"
        semHistorico="/documentos"
      />
      <ScrollView
        testID="registrar-ata"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        <Secao titulo={TEXTOS.sobreAAta}>
          <Campo
            rotulo={TEXTOS.campoTituloDoDocumento}
            valor={titulo}
            aoMudar={definirTitulo}
            maxLength={LIMITE_DO_TITULO}
            erros={campos.titulo}
            testID="ata-campo-titulo"
          />
          <Campo
            rotulo={TEXTOS.campoDescricaoOpcional}
            valor={descricao}
            aoMudar={definirDescricao}
            maxLength={LIMITE_DA_DESCRICAO}
            multiline
            erros={campos.descricao}
            testID="ata-campo-descricao"
          />
          <Campo
            rotulo={TEXTOS.campoDataDaReuniao}
            valor={data}
            aoMudar={definirData}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            erros={campos.data_da_reuniao}
            testID="ata-data"
          />
        </Secao>
        <CamposDoArquivo escolha={arquivo} erros={campos.arquivo} prefixo="ata-arquivo" />
        {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
        <Botao
          rotulo={TEXTOS.registrarAta}
          aoTocar={() => void travar(registrarAta)}
          desabilitado={!conectado || registrar.isPending}
          testID="ata-registrar"
        />
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
