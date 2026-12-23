import { type ComponentRef, useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { dataEHora } from '@/administracao/datas'
import { confirmar, useEnvio } from '@/administracao/envio'
import { chaveDoHistorico } from '@/administracao/Historico'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useAoRecusarDePermissoes } from '@/permissoes/acoesGerais'
import {
  CHAVE_DAS_CONCESSOES,
  useCatalogo,
  useComandosDeConcessao,
  useConcessoes,
  type Concessao,
  type TipoDeAlvo,
} from '@/permissoes/concessoes'
import { useReferenciasDePermissoes } from '@/permissoes/referencias'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Linha, Secao, SeletorDeOpcao, Tela, Texto } from '@/ui'

const TIPOS: readonly TipoDeAlvo[] = ['CARGO', 'SETOR', 'USUARIO']
const DO_DETALHE = ['permissoes', 'usuario'] as const

/** Catálogo, concessão e concessões ativas (RF-169), sobre as abas, aberta de "Mais". */
export default function Permissoes() {
  const catalogo = useCatalogo()
  const concessoes = useConcessoes()
  const referencias = useReferenciasDePermissoes(true)
  const comandos = useComandosDeConcessao()
  const aoRecusar = useAoRecusarDePermissoes()
  const { enviar, erro, bloqueado } = useEnvio(aoRecusar)
  const { tema } = useMarca()
  const [permissao, definirPermissao] = useState('')
  const [tipo, definirTipo] = useState<TipoDeAlvo>('CARGO')
  const [alvoId, definirAlvoId] = useState('')
  const [jaExistia, definirJaExistia] = useState(false)
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const posicaoConceder = useRef(0)
  const textos = TEXTOS.permissoes
  const cartao = [estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]

  useEffect(() => {
    for (const falha of [catalogo.error, concessoes.error, referencias.error]) aoRecusar(falha)
  }, [aoRecusar, catalogo.error, concessoes.error, referencias.error])

  const alvos = referencias.data
    ? { CARGO: referencias.data.cargos, SETOR: referencias.data.setores, USUARIO: referencias.data.usuarios }[
        tipo
      ]
    : []
  const permissaoEscolhida = catalogo.data?.find((item) => item.codigo === permissao)
  const alvo = alvos.find((opcao) => opcao.id === alvoId)

  const nomeDaPermissao = (codigo: string) =>
    catalogo.data?.find((item) => item.codigo === codigo)?.nome ?? codigo

  // Uma concessão a uma pessoa aparece também no histórico dela.
  const chavesAoMudar = (alvoTipo: string, id: string) => [
    CHAVE_DAS_CONCESSOES,
    DO_DETALHE,
    ...(alvoTipo === 'USUARIO' ? [chaveDoHistorico(id)] : []),
  ]

  function conceder(codigo: string, nome: string, destino: { id: string; nome: string }) {
    confirmar(textos.conceder, textos.confirmarConceder(nome, destino.nome), () => {
      definirJaExistia(false)
      void enviar(
        async () => {
          const resposta = await comandos.conceder(codigo, tipo, destino.id)
          const naLista = concessoes.data?.some((item) => item.id === resposta.concessao.id) ?? false
          definirJaExistia(!resposta.criada || naLista)
        },
        chavesAoMudar(tipo, destino.id),
      )
    })
  }

  function revogar(concessao: Concessao) {
    const texto = textos.confirmarRevogar(nomeDaPermissao(concessao.permissao))
    confirmar(textos.revogar, texto, () => {
      definirJaExistia(false)
      void enviar(
        async () => {
          await comandos.revogar(concessao.id)
        },
        chavesAoMudar(concessao.alvo_tipo, concessao.alvo.id),
      )
    })
  }

  const falha = [catalogo, concessoes, referencias].find((consulta) => consulta.isError)

  return (
    <Tela>
      <TopoComVoltar titulo={textos.titulo} testID="permissoes-voltar" semHistorico="/mais" />
      {/* Fora da rolagem: a recusa de uma ação no fim da lista continua à vista. */}
      {erro !== null && (
        <Texto variante="erro" accessibilityRole="alert" style={estilos.erro}>
          {mensagemDoErro(erro)}
        </Texto>
      )}
      <ScrollView
        ref={scrollRef}
        testID="permissoes-rolagem"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        {falha && (
          <FalhaDaArea
            erro={falha.error}
            aoTentar={() => {
              for (const consulta of [catalogo, concessoes, referencias]) {
                if (consulta.isError) void consulta.refetch()
              }
            }}
          />
        )}
        {(catalogo.isLoading || concessoes.isLoading) && (
          <Texto variante="suave">{TEXTOS.carregando}</Texto>
        )}
        {catalogo.data && (
          <Secao titulo={textos.catalogo}>
            {catalogo.data.map((item) => (
              <View key={item.codigo}>
                <Texto variante="forte">{item.nome}</Texto>
                <Texto variante="suave">{item.descricao}</Texto>
              </View>
            ))}
          </Secao>
        )}
        {catalogo.data && referencias.data && (
          <View
            testID="permissoes-secao-conceder"
            onLayout={(evento) => {
              posicaoConceder.current = evento.nativeEvent.layout.y
            }}
          >
            <Secao titulo={textos.concederTitulo}>
              <SeletorDeOpcao
                rotulo={textos.permissao}
                opcoes={catalogo.data.map((item) => ({ valor: item.codigo, nome: item.nome }))}
                valor={permissao}
                aoEscolher={definirPermissao}
              />
              <SeletorDeOpcao
                rotulo={textos.concederA}
                opcoes={TIPOS.map((valor) => ({ valor, nome: textos.alvos[valor] }))}
                valor={tipo}
                aoEscolher={(valor) => {
                  definirTipo(valor as TipoDeAlvo)
                  definirAlvoId('')
                }}
              />
              <SeletorDeOpcao
                // A chave fecha a lista aberta quando o tipo do alvo muda.
                key={tipo}
                rotulo={textos.rotuloDoAlvo[tipo] as string}
                opcoes={alvos.map((opcao) => ({ valor: opcao.id, nome: opcao.nome }))}
                valor={alvoId}
                pesquisavel={tipo === 'USUARIO'}
                rotuloDaBusca={TEXTOS.buscarPessoa}
                testIDBusca="permissoes-alvo-busca"
                aoEscolher={(id) => {
                  definirAlvoId(id)
                  // Ao recolher uma lista longa, volta a rolagem para o alvo escolhido e o botão Conceder.
                  requestAnimationFrame(() => {
                    scrollRef.current?.scrollTo({ y: posicaoConceder.current, animated: true })
                  })
                }}
              />
              {jaExistia && <Texto>{textos.jaExistia}</Texto>}
              <Botao
                rotulo={textos.conceder}
                aoTocar={() => {
                  if (permissaoEscolhida && alvo) {
                    conceder(permissaoEscolhida.codigo, permissaoEscolhida.nome, alvo)
                  }
                }}
                desabilitado={bloqueado || !permissaoEscolhida || !alvo}
                testID="permissoes-conceder"
              />
            </Secao>
          </View>
        )}
        {concessoes.data && (
          <View style={estilos.lista}>
            <Texto variante="subtitulo" accessibilityRole="header">
              {textos.concessoesAtivas}
            </Texto>
            {concessoes.data.length === 0 && <Texto>{textos.nenhumaConcessao}</Texto>}
            {concessoes.data.map((concessao) => (
              <View key={concessao.id} testID={`concessao-${concessao.id}`} style={cartao}>
                <Texto variante="forte">{nomeDaPermissao(concessao.permissao)}</Texto>
                <Texto>
                  {`${textos.rotuloDoAlvo[concessao.alvo_tipo]}: ${concessao.alvo.nome}`}
                </Texto>
                <Linha rotulo={textos.desde} valor={dataEHora(concessao.concedida_em)} />
                {concessao.acoes.includes('revogar') && (
                  <Botao
                    rotulo={textos.revogar}
                    variante="secundario"
                    aoTocar={() => revogar(concessao)}
                    desabilitado={bloqueado}
                  />
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  erro: { paddingHorizontal: 24, paddingTop: 12 },
  conteudo: { padding: 24, gap: 24 },
  lista: { gap: 16 },
  cartao: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
})
