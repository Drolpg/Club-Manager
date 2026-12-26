import { router } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { EnvioConfirmado } from '@/envio/EnvioConfirmado'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { ConfirmacaoNoCartao } from '@/financeiro/ConfirmacaoNoCartao'
import { useCriarLote } from '@/financeiro/comandos'
import { useCategoriasEntrada, usePessoasEscolha } from '@/financeiro/consultas'
import { mensagemDoErroDaCobranca } from '@/financeiro/erros'
import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { SeletorDePessoas } from '@/financeiro/SeletorDePessoas'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { dataParaApi } from '@/formatos/data'
import { reais, valorParaApi, vezes } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, TEXTOS } from '@/textos'
import {
  ALVO_MINIMO,
  Botao,
  Campo,
  CampoDeEscolha,
  Cartao,
  Interruptor,
  RolagemDaTela,
  Secao,
  Tela,
  Texto,
} from '@/ui'

export default function CobrancaEmLoteTela() {
  const conectado = useConectado()
  const pessoas = usePessoasEscolha('devedor')
  const categorias = useCategoriasEntrada()
  const criarLote = useCriarLote()

  const [todosComCargo, definirTodosComCargo] = useState(false)
  const [devedorIds, definirDevedorIds] = useState<string[]>([])
  const [categoriaId, definirCategoriaId] = useState<string | null>(null)
  const [descricao, definirDescricao] = useState('')
  const [valorTexto, definirValorTexto] = useState('')
  const [vencimentoTexto, definirVencimentoTexto] = useState('')
  const [aviso, definirAviso] = useState<string | null>(null)
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null)
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()

  // O lote que a pessoa pediu para conferir: mudou alguma coisa, a confirmação deixa de valer.
  const [aConferir, definirAConferir] = useState<string | null>(null)
  const lote = JSON.stringify([
    todosComCargo,
    devedorIds,
    categoriaId,
    descricao,
    valorTexto,
    vencimentoTexto,
  ])

  const campos = errosPorCampo(erroEnvio)
  const preenchido =
    todosComCargo ||
    devedorIds.length > 0 ||
    Boolean(categoriaId || descricao || valorTexto || vencimentoTexto)
  usePerguntarAntesDeDescartar(preenchido && !criarLote.isPending)

  async function enviar() {
    if (!categoriaId || (!todosComCargo && devedorIds.length === 0)) return
    definirAviso(null)
    definirErroEnvio(null)
    try {
      await criarLote.mutateAsync({
        todos_ativos_com_cargo: todosComCargo,
        devedor_ids: todosComCargo ? [] : devedorIds,
        categoria_id: categoriaId,
        descricao,
        valor: valorParaApi(valorTexto) ?? '',
        vencimento: dataParaApi(vencimentoTexto),
        limite_de_inadimplencia: 30,
      })
      definirAviso(TEXTOS.cobrancasCriadas)
      definirAConferir(null)
      definirTodosComCargo(false)
      definirDevedorIds([])
      definirCategoriaId(null)
      definirDescricao('')
      definirValorTexto('')
      definirVencimentoTexto('')
    } catch (erro) {
      definirErroEnvio(erro)
      definirAConferir(null)
    }
  }

  const cadaUma = valorParaApi(valorTexto) ?? ''
  const total = vezes(cadaUma, devedorIds.length)
  // Sem um valor na forma da API não há o que mostrar: ela o recusa no campo.
  const resumo = todosComCargo
    ? TEXTOS.loteDeTodos(total === null ? null : reais(cadaUma))
    : TEXTOS.loteDosEscolhidos(devedorIds.length, total === null ? null : [reais(cadaUma), reais(total)])

  const podeEnviar =
    conectado && !criarLote.isPending && Boolean(categoriaId) && (todosComCargo || devedorIds.length > 0)

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.cobrancaEmLote} testID="lote-cobrancas-voltar" />
      <ScrollView
        ref={rolagem}
        testID="lote-cobrancas"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        {aviso && (
          <EnvioConfirmado
            texto={aviso}
            rolagem={rolagem}
            ver={{
              rotulo: TEXTOS.verCobrancas,
              aoTocar: () => router.dismissTo({ pathname: '/financeiro', params: { opcao: 'gestao' } }),
            }}
            outra={{ rotulo: TEXTOS.criarOutras, aoTocar: () => definirAviso(null) }}
          />
        )}

        <Cartao>
          <View style={estilos.interruptor}>
            <Texto style={estilos.rotuloInterruptor}>{TEXTOS.todasAsPessoasComCargo}</Texto>
            <Interruptor
              rotulo={TEXTOS.todasAsPessoasComCargo}
              ligado={todosComCargo}
              aoMudar={definirTodosComCargo}
              testID="lote-todos-com-cargo"
            />
          </View>
        </Cartao>

        {!todosComCargo && (
          <SeletorDePessoas
            modo="multiplo"
            rotulo={TEXTOS.campoPessoas}
            consulta={pessoas}
            selecionados={devedorIds}
            aoMudar={definirDevedorIds}
            erros={campos.devedor_ids}
            testIDPrefixo="devedor"
            emCartao
          />
        )}

        <CampoDeEscolha
          titulo={TEXTOS.campoCategoria}
          opcoes={categorias.data ?? []}
          escolhido={categoriaId}
          aoEscolher={definirCategoriaId}
          dica={TEXTOS.escolhaACategoria}
          erros={campos.categoria_id}
          prefixo="categoria"
          emCartao
        >
          <EstadoDaLista consulta={categorias} />
        </CampoDeEscolha>

        <Secao titulo={TEXTOS.dadosDaCobranca}>
          <Campo
            rotulo={TEXTOS.campoDescricao}
            valor={descricao}
            aoMudar={definirDescricao}
            maxLength={200}
            erros={campos.descricao}
            testID="lote-descricao"
          />
          <Campo
            rotulo={TEXTOS.campoValorReais}
            valor={valorTexto}
            aoMudar={definirValorTexto}
            keyboardType="decimal-pad"
            erros={campos.valor}
            testID="lote-valor"
          />
          <Campo
            rotulo={TEXTOS.campoVencimento}
            valor={vencimentoTexto}
            aoMudar={definirVencimentoTexto}
            keyboardType="numbers-and-punctuation"
            placeholder={TEXTOS.dicaData}
            erros={campos.vencimento}
            testID="lote-vencimento"
          />
        </Secao>

        {erroEnvio !== null && <Texto variante="erro">{mensagemDoErroDaCobranca(erroEnvio)}</Texto>}

        {aConferir === lote ? (
          <RolagemDaTela value={() => rolagem.current}>
            <ConfirmacaoNoCartao
              aviso={resumo}
              ocupado={!podeEnviar}
              aoConfirmar={() => void travar(enviar)}
              aoFechar={() => definirAConferir(null)}
              prefixo="lote"
            />
          </RolagemDaTela>
        ) : (
          <Botao
            rotulo={TEXTOS.criarEmLote}
            aoTocar={() => definirAConferir(lote)}
            desabilitado={!podeEnviar}
            testID="lote-enviar"
          />
        )}
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
  interruptor: {
    minHeight: ALVO_MINIMO,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rotuloInterruptor: { flex: 1 },
})
