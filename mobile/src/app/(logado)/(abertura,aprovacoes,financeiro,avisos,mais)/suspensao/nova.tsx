import { router } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import { ScrollView, StyleSheet } from 'react-native'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { EnvioConfirmado } from '@/envio/EnvioConfirmado'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useCriarSuspensao } from '@/financeiro/comandos'
import { usePessoasEscolha, useRecorrencias } from '@/financeiro/consultas'
import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { SeletorDePessoas } from '@/financeiro/SeletorDePessoas'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { dataOpcionalParaApi, dataParaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, CampoDeEscolha, Secao, Tela, Texto } from '@/ui'

// Nova suspensão (RF-064). As pessoas vêm da finalidade de suspensão e as recorrências, da própria API
// filtrada pela pessoa escolhida, sem regra local. Texto literal da API aparece como veio.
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
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null)
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const recorrencias = useRecorrencias({ todas: false, pessoaId }, pessoaId !== null)
  const campos = errosPorCampo(erroEnvio)
  usePerguntarAntesDeDescartar(Boolean(pessoaId || inicio || fim || justificativa) && !criar.isPending)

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
      <ScrollView
        ref={rolagem}
        testID="nova-suspensao"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        {aviso && (
          <EnvioConfirmado
            texto={aviso}
            rolagem={rolagem}
            ver={{
              rotulo: TEXTOS.verSuspensoes,
              aoTocar: () => router.dismissTo({ pathname: '/financeiro', params: { opcao: 'suspensoes' } }),
            }}
            outra={{ rotulo: TEXTOS.criarOutra, aoTocar: () => definirAviso(null) }}
          />
        )}

        <SeletorDePessoas
          modo="unico"
          rotulo={TEXTOS.campoPessoa}
          consulta={pessoas}
          selecionado={pessoaId}
          aoMudar={escolherPessoa}
          erros={campos.diretor_id}
          testIDPrefixo="suspensao-pessoa"
          emCartao
        />

        {pessoaId !== null && (
          <CampoDeEscolha
            titulo={TEXTOS.campoRecorrenciaOpcional}
            opcoes={[
              {
                id: null,
                nome: TEXTOS.todasAsRecorrenciasDaPessoa,
                testID: 'suspensao-recorrencia-todas',
              },
              ...(recorrencias.data ?? []).map((item) => ({
                id: item.id,
                nome: item.descricao,
                observacao: reais(item.valor),
              })),
            ]}
            escolhido={recorrenciaId}
            aoEscolher={definirRecorrenciaId}
            erros={campos.recorrencia_id}
            prefixo="suspensao-recorrencia"
            emCartao
          >
            <EstadoDaLista consulta={recorrencias} />
          </CampoDeEscolha>
        )}

        <Secao titulo={TEXTOS.periodoEMotivo}>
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
        </Secao>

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
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
