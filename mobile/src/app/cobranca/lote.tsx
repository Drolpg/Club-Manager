import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native'

import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useCriarLote } from '@/financeiro/comandos'
import { useCategoriasEntrada, usePessoasEscolha } from '@/financeiro/consultas'
import { mensagemDoErroDaCobranca } from '@/financeiro/erros'
import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { SeletorDePessoas } from '@/financeiro/SeletorDePessoas'
import { dataParaApi } from '@/formatos/data'
import { valorParaApi } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Botao, Campo, ItemDeEscolha, Tela, Texto } from '@/ui'

function voltar() {
  if (router.canGoBack()) router.back()
  else router.navigate('/financeiro')
}

export default function CobrancaEmLoteTela() {
  const { tema } = useMarca()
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
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()

  const campos = errosPorCampo(erroEnvio)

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
      definirTodosComCargo(false)
      definirDevedorIds([])
      definirCategoriaId(null)
      definirDescricao('')
      definirValorTexto('')
      definirVencimentoTexto('')
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  const podeEnviar =
    conectado && !criarLote.isPending && Boolean(categoriaId) && (todosComCargo || devedorIds.length > 0)

  return (
    <Tela>
      <View style={estilos.topo}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={TEXTOS.voltar}
          onPress={voltar}
          style={estilos.voltar}
          testID="lote-cobrancas-voltar"
        >
          <Ionicons name="arrow-back" size={24} color={tema.texto} />
        </Pressable>
        <Texto variante="titulo" accessibilityRole="header" style={estilos.titulo}>
          {TEXTOS.cobrancaEmLote}
        </Texto>
      </View>

      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        {aviso && <Texto variante="forte">{aviso}</Texto>}

        <View style={estilos.interruptor}>
          <Texto style={estilos.rotuloInterruptor}>{TEXTOS.todasAsPessoasComCargo}</Texto>
          <Switch
            value={todosComCargo}
            onValueChange={definirTodosComCargo}
            accessibilityRole="switch"
            accessibilityLabel={TEXTOS.todasAsPessoasComCargo}
            testID="lote-todos-com-cargo"
          />
        </View>

        {!todosComCargo && (
          <SeletorDePessoas
            modo="multiplo"
            rotulo={TEXTOS.campoPessoas}
            consulta={pessoas}
            selecionados={devedorIds}
            aoMudar={definirDevedorIds}
            erros={campos.devedor_ids}
            testIDPrefixo="devedor"
          />
        )}

        <View style={estilos.grupo}>
          <Texto variante="forte">{TEXTOS.campoCategoria}</Texto>
          {categorias.data && !categoriaId && (
            <Texto variante="suave">{TEXTOS.escolhaACategoria}</Texto>
          )}
          <EstadoDaLista consulta={categorias} />
          {(categorias.data ?? []).map((cat) => (
            <ItemDeEscolha
              key={cat.id}
              rotulo={cat.nome}
              escolhido={categoriaId === cat.id}
              aoEscolher={() => definirCategoriaId(cat.id)}
              testID={`categoria-${cat.id}`}
            />
          ))}
          {(campos.categoria_id ?? []).map((erro) => (
            <Texto key={erro} variante="erro">
              {erro}
            </Texto>
          ))}
        </View>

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

        {erroEnvio !== null && <Texto variante="erro">{mensagemDoErroDaCobranca(erroEnvio)}</Texto>}

        <Botao
          rotulo={TEXTOS.criarEmLote}
          aoTocar={() => void travar(enviar)}
          desabilitado={!podeEnviar}
          testID="lote-enviar"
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
  grupo: { gap: 6 },
  interruptor: {
    minHeight: ALVO_MINIMO,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rotuloInterruptor: { flex: 1 },
})
