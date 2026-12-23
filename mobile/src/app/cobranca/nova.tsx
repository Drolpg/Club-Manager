import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useCriarCobranca } from '@/financeiro/comandos'
import { useCategoriasEntrada, useChavesPix, usePessoasEscolha } from '@/financeiro/consultas'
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

export default function NovaCobrancaTela() {
  const { tema } = useMarca()
  const conectado = useConectado()
  const pessoas = usePessoasEscolha('devedor')
  const categorias = useCategoriasEntrada()
  const chavesPix = useChavesPix()
  const criar = useCriarCobranca()

  const [devedorId, definirDevedorId] = useState<string | null>(null)
  const [categoriaId, definirCategoriaId] = useState<string | null>(null)
  const [descricao, definirDescricao] = useState('')
  const [valorTexto, definirValorTexto] = useState('')
  const [vencimentoTexto, definirVencimentoTexto] = useState('')
  const [limiteTexto, definirLimiteTexto] = useState('30')
  const [chavePixId, definirChavePixId] = useState<string | null>(null)
  const [aviso, definirAviso] = useState<string | null>(null)
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()

  const campos = errosPorCampo(erroEnvio)

  async function enviar() {
    if (!devedorId || !categoriaId) return
    definirAviso(null)
    definirErroEnvio(null)
    const limiteLimpo = limiteTexto.trim()
    const limite =
      limiteLimpo === '' ? 30 : /^\d+$/.test(limiteLimpo) ? parseInt(limiteLimpo, 10) : 0
    try {
      await criar.mutateAsync({
        devedor_id: devedorId,
        categoria_id: categoriaId,
        descricao,
        valor: valorParaApi(valorTexto) ?? '',
        vencimento: dataParaApi(vencimentoTexto),
        limite_de_inadimplencia: limite,
        chave_pix_id: chavePixId,
      })
      definirAviso(TEXTOS.cobrancaCriada)
      definirDevedorId(null)
      definirCategoriaId(null)
      definirDescricao('')
      definirValorTexto('')
      definirVencimentoTexto('')
      definirLimiteTexto('30')
      definirChavePixId(null)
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
          testID="nova-cobranca-voltar"
        >
          <Ionicons name="arrow-back" size={24} color={tema.texto} />
        </Pressable>
        <Texto variante="titulo" accessibilityRole="header" style={estilos.titulo}>
          {TEXTOS.novaCobranca}
        </Texto>
      </View>

      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        {aviso && <Texto variante="forte">{aviso}</Texto>}

        <SeletorDePessoas
          modo="unico"
          rotulo={TEXTOS.campoDevedor}
          consulta={pessoas}
          selecionado={devedorId}
          aoMudar={definirDevedorId}
          erros={campos.devedor_id}
          testIDPrefixo="devedor"
        />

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
          testID="nova-cobranca-descricao"
        />

        <Campo
          rotulo={TEXTOS.campoValorReais}
          valor={valorTexto}
          aoMudar={definirValorTexto}
          keyboardType="decimal-pad"
          erros={campos.valor}
          testID="nova-cobranca-valor"
        />

        <Campo
          rotulo={TEXTOS.campoVencimento}
          valor={vencimentoTexto}
          aoMudar={definirVencimentoTexto}
          keyboardType="numbers-and-punctuation"
          placeholder={TEXTOS.dicaData}
          erros={campos.vencimento}
          testID="nova-cobranca-vencimento"
        />

        <Campo
          rotulo={TEXTOS.campoLimiteInadimplencia}
          valor={limiteTexto}
          aoMudar={definirLimiteTexto}
          keyboardType="number-pad"
          erros={campos.limite_de_inadimplencia}
          testID="nova-cobranca-limite"
        />

        <View style={estilos.grupo}>
          <Texto variante="forte">{TEXTOS.campoChavePix}</Texto>
          <ItemDeEscolha
            rotulo={TEXTOS.chavePadraoDoClube}
            escolhido={chavePixId === null}
            aoEscolher={() => definirChavePixId(null)}
            testID="chave-pix-padrao"
          />
          <EstadoDaLista consulta={chavesPix} />
          {(chavesPix.data ?? []).map((chave) => (
            <ItemDeEscolha
              key={chave.id}
              rotulo={TEXTOS.chavePixResumo(chave.chave, chave.nome_recebedor, chave.cidade)}
              escolhido={chavePixId === chave.id}
              aoEscolher={() => definirChavePixId(chave.id)}
              testID={`chave-pix-${chave.id}`}
            />
          ))}
          {(campos.chave_pix_id ?? []).map((erro) => (
            <Texto key={erro} variante="erro">
              {erro}
            </Texto>
          ))}
        </View>

        {erroEnvio !== null && <Texto variante="erro">{mensagemDoErroDaCobranca(erroEnvio)}</Texto>}

        <Botao
          rotulo={TEXTOS.criarCobranca}
          aoTocar={() => void travar(enviar)}
          desabilitado={!conectado || criar.isPending || !devedorId || !categoriaId}
          testID="nova-cobranca-enviar"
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
})
