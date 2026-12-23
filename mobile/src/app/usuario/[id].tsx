import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { ScrollView, StyleSheet } from 'react-native'

import { useAoRecusar } from '@/administracao/acoesGerais'
import { confirmar, useEnvio } from '@/administracao/envio'
import { chaveDoHistorico, Historico } from '@/administracao/Historico'
import { ResumoDoUsuario } from '@/administracao/ResumoDoUsuario'
import { CHAVE_DOS_USUARIOS, useComandosDeUsuario, useUsuarios, type Usuario } from '@/administracao/usuarios'
import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'
import { chaveDosAparelhos } from '@/aparelhos/consultas'
import { ListaDeAparelhos } from '@/aparelhos/ListaDeAparelhos'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { chaveDoDetalhe } from '@/permissoes/detalheDoUsuario'
import { CHAVE_DAS_REFERENCIAS } from '@/permissoes/referencias'
import { SecoesDePermissoesDoUsuario } from '@/permissoes/SecoesDePermissoesDoUsuario'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Linha, Secao, Tela, Texto } from '@/ui'

// Um usuário, aberto da lista ou de um aviso. Não há rota de um só: a tela carrega a lista e procura o ID.
// O parâmetro é entrada externa: só serve para achar o item.
export default function TelaDoUsuario() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const lista = useUsuarios()
  const aoRecusar = useAoRecusar()
  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])
  const usuario = lista.data?.find((item) => item.id === id)

  return (
    <Tela>
      <TopoComVoltar
        titulo={usuario?.nome ?? TEXTOS.administracao.usuarios}
        testID="usuario-voltar"
        semHistorico="/mais"
      />
      <ScrollView contentContainerStyle={estilos.conteudo}>
        {lista.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
        {lista.isError && <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />}
        {lista.data && !usuario && <Texto variante="erro">{TEXTOS.algoDeuErrado}</Texto>}
        {usuario && <DadosDoUsuario usuario={usuario} />}
      </ScrollView>
    </Tela>
  )
}

const ACOES = ['desativar', 'reativar', 'tornar_admin', 'remover_admin'] as const

function DadosDoUsuario({ usuario }: { usuario: Usuario }) {
  const cliente = useQueryClient()
  const comandos = useComandosDeUsuario(usuario.id)
  const api = useApi()
  const doUsuario = { params: { path: { usuario_id: usuario.id } } }
  const { enviar, erro, bloqueado } = useEnvio()
  const textos = TEXTOS.administracao

  // A resposta já traz o usuário como ficou: a tela reflete antes de a lista ser recarregada.
  async function executar(acao: (typeof ACOES)[number]) {
    const atualizado = await comandos[acao]()
    cliente.setQueryData<Usuario[]>(CHAVE_DOS_USUARIOS, (atual) =>
      atual?.map((item) => (item.id === atualizado.id ? atualizado : item)),
    )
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

  return (
    <>
      <Secao titulo={textos.cadastro}>
        <Linha rotulo={TEXTOS.rotuloNomeDeUsuario} valor={usuario.nome_de_usuario} />
        <Linha rotulo={TEXTOS.rotuloEmail} valor={usuario.email} />
        <ResumoDoUsuario usuario={usuario} />
      </Secao>
      {erro !== null && (
        <Texto variante="erro" accessibilityRole="alert">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      {ACOES.filter((acao) => usuario.acoes.includes(acao)).map((acao) => {
        const { rotulo, confirmacao } = textos.acoesDoUsuario[acao]
        return (
          <Botao
            key={acao}
            rotulo={rotulo}
            variante="secundario"
            aoTocar={() =>
              confirmar(
                rotulo,
                confirmacao(usuario.nome),
                () =>
                  void enviar(() => executar(acao), aRecarregar(acao)),
              )
            }
            desabilitado={bloqueado}
            testID={`usuario-${acao}`}
          />
        )
      })}
      <SecoesDePermissoesDoUsuario usuarioId={usuario.id} usuarioNome={usuario.nome} />
      <Secao titulo={TEXTOS.aparelhos.titulo}>
        <ListaDeAparelhos dono={{ usuarioId: usuario.id }} nomeDoDono={usuario.nome} />
      </Secao>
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
    </>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 16 } })
