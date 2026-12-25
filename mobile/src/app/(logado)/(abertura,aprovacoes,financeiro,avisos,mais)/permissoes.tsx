import { useEffect, useRef, useState } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'

import { dataEHora } from '@/administracao/datas'
import { confirmar, useEnvio } from '@/administracao/envio'
import { FaixaDaGestao, LinhaDaGestao } from '@/administracao/gestao'
import { chaveDoHistorico } from '@/administracao/Historico'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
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
import {
  Botao,
  Confirmacao,
  FalhaDaLista,
  LinhaDeItem,
  ListaCarregando,
  ListaVazia,
  Secao,
  SeletorDeOpcao,
  Tela,
  Texto,
} from '@/ui'

const TIPOS: readonly TipoDeAlvo[] = ['CARGO', 'SETOR', 'USUARIO']
const ICONES = {
  CARGO: 'briefcase-outline',
  SETOR: 'business-outline',
  USUARIO: 'person-outline',
} as const
// O catálogo e o formulário tomam a primeira tela: as concessões começam depois dela.
const PRIMEIRAS_CONCESSOES = 5
const TELAS_PRONTAS = 7

const DO_DETALHE = ['permissoes', 'usuario'] as const

/** Catálogo, concessão e concessões ativas (RF-169), aberta de "Mais". */
export default function Permissoes() {
  const catalogo = useCatalogo()
  const concessoes = useConcessoes()
  const referencias = useReferenciasDePermissoes(true)
  const comandos = useComandosDeConcessao()
  const aoRecusar = useAoRecusarDePermissoes()
  const { enviar, erro, bloqueado } = useEnvio(aoRecusar)
  const [permissao, definirPermissao] = useState('')
  const [tipo, definirTipo] = useState<TipoDeAlvo>('CARGO')
  const [alvoId, definirAlvoId] = useState('')
  const [jaExistia, definirJaExistia] = useState(false)
  const [salva, definirSalva] = useState(false)
  const lista = useRef<FlatList<Concessao>>(null)
  const posicaoConceder = useRef(0)
  const textos = TEXTOS.permissoes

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
      definirSalva(false)
      void enviar(
        async () => {
          const resposta = await comandos.conceder(codigo, tipo, destino.id)
          const naLista = concessoes.data?.some((item) => item.id === resposta.concessao.id) ?? false
          const repetida = !resposta.criada || naLista
          definirJaExistia(repetida)
          definirSalva(!repetida)
        },
        chavesAoMudar(tipo, destino.id),
      )
    })
  }

  function revogar(concessao: Concessao) {
    const texto = textos.confirmarRevogar(nomeDaPermissao(concessao.permissao))
    confirmar(textos.revogar, texto, () => {
      definirJaExistia(false)
      definirSalva(false)
      void enviar(
        async () => {
          await comandos.revogar(concessao.id)
          definirSalva(true)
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
        <Texto variante="erro" accessibilityRole="alert" style={estilos.mensagem}>
          {mensagemDoErro(erro)}
        </Texto>
      )}
      {/* A concessão nova entra no fim da lista, longe de "Conceder". */}
      {salva && <Confirmacao texto={TEXTOS.alteracaoSalva} style={estilos.mensagem} />}
      <FlatList
        ref={lista}
        testID="permissoes-rolagem"
        data={concessoes.data ?? []}
        keyExtractor={(concessao) => concessao.id}
        initialNumToRender={PRIMEIRAS_CONCESSOES}
        windowSize={TELAS_PRONTAS}
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={estilos.cabecalho}>
            {falha && (
              <FalhaDaLista
                mensagem={mensagemDoErro(falha.error)}
                aoTentar={() => {
                  for (const consulta of [catalogo, concessoes, referencias]) {
                    if (consulta.isError) void consulta.refetch()
                  }
                }}
              />
            )}
            {!falha && !(catalogo.data && concessoes.data) && <ListaCarregando />}
            {catalogo.data && (
              <Secao titulo={textos.catalogo} tipo="linhas">
                {catalogo.data.map((item) => (
                  <LinhaDeItem
                    key={item.codigo}
                    icone="key-outline"
                    titulo={item.nome}
                    detalhe={item.descricao}
                  />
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
                      // Ao recolher uma lista longa, volta a rolagem para o alvo escolhido e o botão
                      // Conceder.
                      requestAnimationFrame(() => {
                        lista.current?.scrollToOffset({ offset: posicaoConceder.current, animated: true })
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
              <Texto variante="subtitulo" accessibilityRole="header">
                {textos.concessoesAtivas}
              </Texto>
            )}
          </View>
        }
        ListEmptyComponent={concessoes.data ? <ListaVazia texto={textos.nenhumaConcessao} /> : undefined}
        renderItem={({ item: concessao, index }) => {
          const nome = nomeDaPermissao(concessao.permissao)
          const alvoDela = `${textos.rotuloDoAlvo[concessao.alvo_tipo]}: ${concessao.alvo.nome}`
          return (
            <FaixaDaGestao primeira={index === 0} ultima={index === (concessoes.data?.length ?? 0) - 1}>
              <LinhaDaGestao
                testID={`concessao-${concessao.id}`}
                icone={ICONES[concessao.alvo_tipo as TipoDeAlvo] ?? 'key-outline'}
                titulo={nome}
                detalhes={[alvoDela, textos.desde, dataEHora(concessao.concedida_em)]}
                item={`${nome}, ${alvoDela}`}
                acoes={[
                  {
                    rotulo: textos.revogar,
                    visivel: concessao.acoes.includes('revogar'),
                    aoTocar: () => revogar(concessao),
                    perigo: true,
                    desabilitado: bloqueado,
                  },
                ]}
              />
            </FaixaDaGestao>
          )
        }}
      />
    </Tela>
  )
}

const estilos = StyleSheet.create({
  mensagem: { paddingHorizontal: 16, paddingBottom: 10 },
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24 },
  cabecalho: { gap: 14, paddingBottom: 10 },
})
