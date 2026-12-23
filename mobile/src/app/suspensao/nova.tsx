import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useCriarSuspensao } from '@/financeiro/comandos'
import { usePessoasEscolha, useRecorrencias } from '@/financeiro/consultas'
import { SeletorDePessoas } from '@/financeiro/SeletorDePessoas'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { dataOpcionalParaApi, dataParaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Tela, Texto } from '@/ui'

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

// Nova suspensão (RF-064). As pessoas vêm da finalidade de suspensão e as recorrências, da própria API
// filtrada pela pessoa escolhida, sem regra local. Texto literal da API aparece como veio. "Voltar"
// descarta sem confirmação.
export default function NovaSuspensaoTela() {
  const conectado = useConectado()
  const pessoas = usePessoasEscolha('suspensao')
  const criar = useCriarSuspensao()
  const [pessoaId, definirPessoaId] = useState<string | null>(null)
  const [recorrenciaId, definirRecorrenciaId] = useState<string | null>(null)
  const [inicio, definirInicio] = useState('')
  const [fim, definirFim] = useState('')
  const [justificativa, definirJustificativa] = useState('')
  const [aviso, definirAviso] = useState<string | null>(null)
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const recorrencias = useRecorrencias({ todas: false, pessoaId }, pessoaId !== null)
  const campos = errosPorCampo(erroEnvio)

  function escolherPessoa(id: string) {
    definirPessoaId(id)
    definirRecorrenciaId(null)
  }

  async function enviar() {
    if (!pessoaId) return
    definirAviso(null)
    definirErroEnvio(null)
    try {
      await criar.mutateAsync({
        diretor_id: pessoaId,
        recorrencia_id: recorrenciaId,
        inicio: dataParaApi(inicio),
        fim: dataOpcionalParaApi(fim) ?? null,
        justificativa,
      })
      definirAviso(TEXTOS.suspensaoCriada)
      definirPessoaId(null)
      definirRecorrenciaId(null)
      definirInicio('')
      definirFim('')
      definirJustificativa('')
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  const completo = pessoaId !== null && justificativa.trim().length > 0

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.novaSuspensao} testID="nova-suspensao-voltar" />
      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        {aviso && <Texto variante="forte">{aviso}</Texto>}

        <SeletorDePessoas
          modo="unico"
          rotulo={TEXTOS.campoPessoa}
          pessoas={pessoas.data ?? []}
          carregando={pessoas.isLoading}
          selecionado={pessoaId}
          aoMudar={escolherPessoa}
          erros={campos.diretor_id}
          testIDPrefixo="suspensao-pessoa"
        />

        {pessoaId !== null && (
          <View style={estilos.grupo}>
            <Texto variante="forte">{TEXTOS.campoRecorrenciaOpcional}</Texto>
            <ItemDeEscolha
              rotulo={TEXTOS.todasAsRecorrenciasDaPessoa}
              escolhido={recorrenciaId === null}
              aoEscolher={() => definirRecorrenciaId(null)}
              testID="suspensao-recorrencia-todas"
            />
            {(recorrencias.data ?? []).map((item) => (
              <ItemDeEscolha
                key={item.id}
                rotulo={item.descricao}
                observacao={reais(item.valor)}
                escolhido={recorrenciaId === item.id}
                aoEscolher={() => definirRecorrenciaId(item.id)}
                testID={`suspensao-recorrencia-${item.id}`}
              />
            ))}
            {recorrencias.isError && <Texto variante="erro">{mensagemDoErro(recorrencias.error)}</Texto>}
            <ErrosDoCampo erros={campos.recorrencia_id} />
          </View>
        )}

        <Campo
          rotulo={TEXTOS.campoInicio}
          valor={inicio}
          aoMudar={definirInicio}
          keyboardType="numbers-and-punctuation"
          placeholder={TEXTOS.dicaData}
          erros={campos.inicio}
          testID="suspensao-inicio"
        />
        <Campo
          rotulo={TEXTOS.campoFimOpcional}
          valor={fim}
          aoMudar={definirFim}
          keyboardType="numbers-and-punctuation"
          placeholder={TEXTOS.dicaData}
          erros={campos.fim}
          testID="suspensao-fim"
        />
        <Campo
          rotulo={TEXTOS.campoJustificativa}
          valor={justificativa}
          aoMudar={definirJustificativa}
          multiline
          maxLength={1000}
          erros={campos.justificativa}
          testID="suspensao-justificativa"
        />

        {erroEnvio !== null && <Texto variante="erro">{mensagemDoErro(erroEnvio)}</Texto>}

        <Botao
          rotulo={TEXTOS.suspender}
          aoTocar={() => void travar(enviar)}
          desabilitado={!conectado || criar.isPending || !completo}
          testID="suspensao-enviar"
        />
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { padding: 16, gap: 16, paddingBottom: 32 },
  grupo: { gap: 6 },
})
