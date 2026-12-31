import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { useAoRecusar } from '@/administracao/acoesGerais'
import {
  CORRECOES,
  CorrecaoDaConta,
  ROTULO_DA_CORRECAO,
  type Correcao,
} from '@/administracao/CorrecaoDaConta'
import { usePendente } from '@/administracao/cadastroPendente'
import { confirmar, useEnvio } from '@/administracao/envio'
import { EsperaDaConsulta } from '@/administracao/gestao'
import { chaveDoHistorico, Historico } from '@/administracao/Historico'
import { rotulosDoUsuario } from '@/administracao/ResumoDoUsuario'
import { CHAVE_DOS_USUARIOS, useComandosDeUsuario, useUsuarios, type Usuario } from '@/administracao/usuarios'
import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'
import { chaveDosAparelhos } from '@/aparelhos/consultas'
import { ListaDeAparelhos } from '@/aparelhos/ListaDeAparelhos'
import { useAntesDeFecharAcao } from '@/envio/descarte'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { chaveDoDetalhe } from '@/permissoes/detalheDoUsuario'
import { CHAVE_DAS_REFERENCIAS } from '@/permissoes/referencias'
import { SecoesDePermissoesDoUsuario } from '@/permissoes/SecoesDePermissoesDoUsuario'
import { mensagemDoErro, TEXTOS } from '@/textos'
import {
  acoesEmLinhas,
  Botao,
  Cartao,
  Confirmacao,
  DestaqueDoDetalhe,
  DetalheComAcoes,
  Linha,
  Secao,
  Tela,
  Texto,
} from '@/ui'

// Um usuário, aberto da lista ou de um aviso. Não há rota de um só: a tela carrega a lista e procura o ID.
// O parâmetro é entrada externa: só serve para achar o item.
export default function TelaDoUsuario() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const lista = useUsuarios()
  // Excluído o cadastro, a pessoa sai da lista, e a tela diz isso no lugar dela.
  const [excluido, definirExcluido] = useState(false)
  const aoRecusar = useAoRecusar()
  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])
  const usuario = lista.data?.find((item) => item.id === id)
  // Só o cadastro pendente sai do sistema: quem estava nesta tela e sumiu da lista foi excluído ou descartado.
  const [visto, definirVisto] = useState<string | null>(null)
  if (usuario && visto !== usuario.id) definirVisto(usuario.id)
  const jaSaiu = !usuario && visto === id && lista.data !== undefined && !lista.isError
  const textos = TEXTOS.administracao.cadastroPendente

  return (
    <Tela>
      <TopoComVoltar
        titulo={usuario && !excluido ? undefined : TEXTOS.administracao.usuarios}
        testID="usuario-voltar"
        semHistorico="/mais"
      />
      {excluido || jaSaiu ? (
        <View style={estilos.conteudo}>
          {excluido ? (
            <Confirmacao texto={textos.excluido} testID="cadastro-excluido" />
          ) : (
            <Cartao>
              <Texto variante="erro" accessibilityRole="alert">
                {textos.jaSaiu}
              </Texto>
            </Cartao>
          )}
          <Botao
            rotulo={textos.irAosConvites}
            aoTocar={() => router.replace('/convites')}
            testID="cadastro-excluido-convites"
          />
        </View>
      ) : usuario ? (
        <DadosDoUsuario
          usuario={usuario}
          aoExcluir={() => definirExcluido(true)}
          falha={lista.isError && <EsperaDaConsulta consulta={lista} />}
          atualizando={lista.isRefetching}
          aoAtualizar={() => void lista.refetch()}
        />
      ) : (
        <View style={estilos.conteudo}>
          <EsperaDaConsulta consulta={lista} />
          {lista.data && !lista.isError && (
            <Cartao>
              <Texto variante="erro">{TEXTOS.algoDeuErrado}</Texto>
            </Cartao>
          )}
        </View>
      )}
    </Tela>
  )
}

const ACOES = ['desativar', 'reativar', 'tornar_admin', 'remover_admin'] as const
const VARIANTES = {
  desativar: 'perigo',
  reativar: 'principal',
  tornar_admin: 'secundario',
  remover_admin: 'perigo',
} as const

interface Props {
  usuario: Usuario
  /** O cadastro que aguardava verificação saiu do sistema. */
  aoExcluir: () => void
  /** A recarga que não deu certo: os dados na tela podem estar velhos. */
  falha: ReactNode
  atualizando: boolean
  aoAtualizar: () => void
}

function DadosDoUsuario({ usuario, aoExcluir, falha, atualizando, aoAtualizar }: Props) {
  const cliente = useQueryClient()
  const comandos = useComandosDeUsuario(usuario.id)
  const api = useApi()
  const doUsuario = { params: { path: { usuario_id: usuario.id } } }
  const { enviar, erro, bloqueado } = useEnvio()
  const [aviso, definirAviso] = useState<string | null>(null)
  const [aberta, definirAberta] = useState<Correcao | null>(null)
  const antesDeFechar = useAntesDeFecharAcao()
  const textos = TEXTOS.administracao
  const { situacao, tom, papelECargo } = rotulosDoUsuario(usuario)

  // A resposta já traz o usuário como ficou: a tela reflete antes de a lista ser recarregada.
  function mostrar(atualizado: Usuario) {
    cliente.setQueryData<Usuario[]>(CHAVE_DOS_USUARIOS, (atual) =>
      atual?.map((item) => (item.id === atualizado.id ? atualizado : item)),
    )
  }

  async function executar(acao: (typeof ACOES)[number]) {
    mostrar(await comandos[acao]())
    definirAviso(TEXTOS.alteracaoSalva)
  }

  // A situação e o papel mudam o que se pode fazer com a classificação e quem entra nas referências.
  // Desativar encerra as sessões no servidor: a lista de aparelhos também é recarregada.
  function aRecarregar(acao: (typeof ACOES)[number]) {
    const chaves = [
      CHAVE_DOS_USUARIOS,
      chaveDoHistorico(usuario.id),
      chaveDoDetalhe(usuario.id),
      CHAVE_DAS_REFERENCIAS,
    ]
    return acao === 'desativar' ? [...chaves, chaveDosAparelhos({ usuarioId: usuario.id })] : chaves
  }

  const botoes = ACOES.filter((acao) => usuario.acoes.includes(acao)).map((acao) => {
    const { rotulo, confirmacao } = textos.acoesDoUsuario[acao]
    return {
      acao,
      rotulo,
      variante: VARIANTES[acao],
      aoTocar: () =>
        confirmar(
          rotulo,
          confirmacao(usuario.nome),
          () => {
            definirAviso(null)
            void enviar(() => executar(acao), aRecarregar(acao))
          },
        ),
      desabilitado: bloqueado,
      testID: `usuario-${acao}`,
    }
  })
  const pendente = usePendente({
    usuario,
    enviar,
    bloqueado,
    antes: () => definirAviso(null),
    aoReenviar: definirAviso,
    aoExcluir,
  })
  const correcoes = CORRECOES.filter((correcao) => usuario.acoes.includes(correcao))
  const atual = correcoes.find((correcao) => correcao === aberta) ?? null
  const botoesDeCorrecao = correcoes.map((correcao) => ({
    acao: correcao,
    rotulo: ROTULO_DA_CORRECAO[correcao],
    variante: 'secundario' as const,
    aoTocar: () => {
      // Com o formulário já aberto, tocar de novo não é trocar de ação.
      if (correcao === atual) return
      antesDeFechar(() => {
        definirAviso(null)
        definirAberta(correcao)
      })
    },
    testID: `usuario-${correcao}`,
  }))

  return (
    <DetalheComAcoes
      testID="usuario-rolagem"
      atualizando={atualizando}
      aoAtualizar={aoAtualizar}
      destaque={
        <DestaqueDoDetalhe
          testID="destaque-do-usuario"
          selos={[{ texto: situacao, tom }]}
          titulo={usuario.nome}
          detalhes={[papelECargo]}
        />
      }
      aviso={aviso}
      chaveDoFormulario={atual}
      // O usuário mudou com o formulário aberto: ele não serve mais, e a pessoa precisa saber por quê.
      naoValeMais={aberta !== null && atual === null ? TEXTOS.acaoDoItemNaoValeMais : null}
      formulario={
        atual && (
          <CorrecaoDaConta
            key={atual}
            correcao={atual}
            usuario={usuario}
            aoFechar={() => antesDeFechar(() => definirAberta(null))}
            aoConcluir={(texto, atualizado) => {
              if (atualizado) mostrar(atualizado)
              definirAberta(null)
              definirAviso(texto)
            }}
          />
        )
      }
      linhas={acoesEmLinhas([...pendente.botoes, ...botoesDeCorrecao, ...botoes])}
      testIDDaBarra="acoes-do-usuario"
      // Junto dos botões: a recusa fica à vista de quem acabou de tocar.
      notaDaBarra={
        erro !== null && (
          <Texto variante="erro" accessibilityRole="alert">
            {mensagemDoErro(erro, pendente.recusas)}
          </Texto>
        )
      }
    >
      {falha}
      <Secao titulo={textos.cadastro}>
        <Linha rotulo={TEXTOS.rotuloNomeDeUsuario} valor={usuario.nome_de_usuario} />
        {/* O da conta anonimizada é um marcador, e não um endereço. */}
        {!usuario.anonimizado && <Linha rotulo={TEXTOS.rotuloEmail} valor={usuario.email} />}
        {pendente.prazo !== null && (
          <Linha rotulo={textos.cadastroPendente.prazo} valor={pendente.prazo} />
        )}
      </Secao>
      <SecoesDePermissoesDoUsuario usuarioId={usuario.id} usuarioNome={usuario.nome} />
      <ListaDeAparelhos
        titulo={TEXTOS.aparelhos.titulo}
        dono={{ usuarioId: usuario.id }}
        nomeDoDono={usuario.nome}
      />
      <Botao
        rotulo={TEXTOS.perfil.verPerfil}
        variante="secundario"
        aoTocar={() => router.push({ pathname: '/usuario/[id]/perfil', params: { id: usuario.id } })}
        testID="usuario-ver-perfil"
      />
      <Historico
        id={usuario.id}
        consultar={() =>
          resultado(api.logada.GET('/api/v1/acesso/usuarios/{usuario_id}/historico/', doUsuario))
        }
        testID="usuario-historico"
      />
    </DetalheComAcoes>
  )
}

const estilos = StyleSheet.create({ conteudo: { paddingHorizontal: 16, paddingTop: 4, gap: 14 } })
