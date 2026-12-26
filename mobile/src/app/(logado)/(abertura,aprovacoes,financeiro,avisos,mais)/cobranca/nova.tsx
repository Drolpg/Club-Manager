import { router } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import { ScrollView, StyleSheet } from 'react-native'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { EnvioConfirmado } from '@/envio/EnvioConfirmado'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useCriarCobranca } from '@/financeiro/comandos'
import { useCategoriasEntrada, useChavesPix, usePessoasEscolha } from '@/financeiro/consultas'
import { mensagemDoErroDaCobranca } from '@/financeiro/erros'
import { EstadoDaLista } from '@/financeiro/EstadoDaLista'
import { SeletorDePessoas } from '@/financeiro/SeletorDePessoas'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { dataParaApi } from '@/formatos/data'
import { valorParaApi } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, TEXTOS } from '@/textos'
import { Botao, Campo, CampoDeData, CampoDeEscolha, Secao, Tela, Texto } from '@/ui'

const LIMITE_SUGERIDO = '30'

export default function NovaCobrancaTela() {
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
  const [limiteTexto, definirLimiteTexto] = useState(LIMITE_SUGERIDO)
  const [chavePixId, definirChavePixId] = useState<string | null>(null)
  const [criadaId, definirCriadaId] = useState<string | null>(null)
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null)
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()

  const campos = errosPorCampo(erroEnvio)
  const preenchido =
    Boolean(devedorId || categoriaId || descricao || valorTexto || vencimentoTexto || chavePixId) ||
    limiteTexto !== LIMITE_SUGERIDO
  usePerguntarAntesDeDescartar(preenchido && !criar.isPending)

  async function enviar() {
    if (!devedorId || !categoriaId) return
    definirCriadaId(null)
    definirErroEnvio(null)
    const limiteLimpo = limiteTexto.trim()
    const limite =
      limiteLimpo === '' ? 30 : /^\d+$/.test(limiteLimpo) ? parseInt(limiteLimpo, 10) : 0
    try {
      const criada = await criar.mutateAsync({
        devedor_id: devedorId,
        categoria_id: categoriaId,
        descricao,
        valor: valorParaApi(valorTexto) ?? '',
        vencimento: dataParaApi(vencimentoTexto),
        limite_de_inadimplencia: limite,
        chave_pix_id: chavePixId,
      })
      definirCriadaId(criada.id)
      definirDevedorId(null)
      definirCategoriaId(null)
      definirDescricao('')
      definirValorTexto('')
      definirVencimentoTexto('')
      definirLimiteTexto(LIMITE_SUGERIDO)
      definirChavePixId(null)
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.novaCobranca} testID="nova-cobranca-voltar" />
      <ScrollView
        ref={rolagem}
        testID="nova-cobranca"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        {criadaId && (
          <EnvioConfirmado
            texto={TEXTOS.cobrancaCriada}
            rolagem={rolagem}
            ver={{
              rotulo: TEXTOS.verCobranca,
              aoTocar: () => router.push({ pathname: '/cobranca/[id]', params: { id: criadaId } }),
            }}
            outra={{ rotulo: TEXTOS.criarOutra, aoTocar: () => definirCriadaId(null) }}
          />
        )}

        <SeletorDePessoas
          modo="unico"
          rotulo={TEXTOS.campoDevedor}
          consulta={pessoas}
          selecionado={devedorId}
          aoMudar={definirDevedorId}
          erros={campos.devedor_id}
          testIDPrefixo="devedor"
          emCartao
        />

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
          <CampoDeData
            rotulo={TEXTOS.campoVencimento}
            valor={vencimentoTexto}
            aoMudar={definirVencimentoTexto}
            erros={campos.vencimento}
            limite="desde-hoje"
            testID="nova-cobranca-vencimento"
          />
          <Campo
            rotulo={TEXTOS.campoLimiteInadimplencia}
            informacao={TEXTOS.explicacoes.campos.limiteDeInadimplencia}
            valor={limiteTexto}
            aoMudar={definirLimiteTexto}
            keyboardType="number-pad"
            erros={campos.limite_de_inadimplencia}
            testID="nova-cobranca-limite"
          />
        </Secao>

        <CampoDeEscolha
          titulo={TEXTOS.campoChavePix}
          opcoes={[
            { id: null, nome: TEXTOS.chavePadraoDoClube, testID: 'chave-pix-padrao' },
            ...(chavesPix.data ?? []).map(({ id, chave, nome_recebedor, cidade }) => ({
              id,
              nome: TEXTOS.chavePixResumo(chave, nome_recebedor, cidade),
            })),
          ]}
          escolhido={chavePixId}
          aoEscolher={definirChavePixId}
          erros={campos.chave_pix_id}
          prefixo="chave-pix"
          emCartao
        >
          <EstadoDaLista consulta={chavesPix} />
        </CampoDeEscolha>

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
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
