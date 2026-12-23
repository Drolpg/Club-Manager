import Constants from 'expo-constants'
import { router } from 'expo-router'
import { Alert, ScrollView, StyleSheet, View } from 'react-native'

import { TelefoneDaConta } from '@/acesso/TelefoneDaConta'
import {
  GERENCIAR_CONVITES,
  GERENCIAR_USUARIOS,
  useAcoesGeraisDoAcesso,
} from '@/administracao/acoesGerais'
import { useGerenciaMotivos } from '@/aprovacoes/acoesGerais'
import { useVeFeed } from '@/comunicados/acoesGerais'
import { useGerenciaCategoriasDeDocumento, useVeDocumentos } from '@/documentos/acoesGerais'
import { useGerenciaCategoriasDeEvento, useVeEventos } from '@/eventos/acoesGerais'
import {
  useGerenciaCategoriasFinanceiras,
  useGerenciaChavesPix,
} from '@/financeiro/acoesGerais'
import { useGerenciaMarca } from '@/marca/acoesGerais'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { SecaoDeNotificacoes } from '@/notificacoes/SecaoDeNotificacoes'
import {
  GERENCIAR_CARGOS,
  GERENCIAR_PERMISSOES,
  GERENCIAR_SETORES,
  useAcoesGeraisDePermissoes,
} from '@/permissoes/acoesGerais'
import type { NomeDoTema } from '@/sessao/armazenamento'
import { useSessao } from '@/sessao/ProvedorDeSessao'
import { TEXTOS } from '@/textos'
import { Botao, ItemDeEscolha, Linha, Secao, Tela, Texto } from '@/ui'

const TEMAS: readonly NomeDoTema[] = ['claro', 'escuro', 'neutro']

export default function Mais() {
  const { nomeDoTema, temaPadrao, escolherTema } = useMarca()
  const { usuario, sair } = useSessao()
  const acoes = useAcoesGeraisDoAcesso().data?.acoes ?? []
  const gerenciaUsuarios = acoes.includes(GERENCIAR_USUARIOS)
  const gerenciaConvites = acoes.includes(GERENCIAR_CONVITES)
  const acoesDePermissoes = useAcoesGeraisDePermissoes().data?.acoes ?? []
  const gerenciaCargos = acoesDePermissoes.includes(GERENCIAR_CARGOS)
  const gerenciaSetores = acoesDePermissoes.includes(GERENCIAR_SETORES)
  const gerenciaPermissoes = acoesDePermissoes.includes(GERENCIAR_PERMISSOES)
  const gerenciaMotivos = useGerenciaMotivos()
  const gerenciaCategoriasFinanceiras = useGerenciaCategoriasFinanceiras()
  const gerenciaCategoriasDeEvento = useGerenciaCategoriasDeEvento()
  const gerenciaCategoriasDeDocumento = useGerenciaCategoriasDeDocumento()
  const gerenciaChavesPix = useGerenciaChavesPix()
  const gerenciaMarca = useGerenciaMarca()
  const veEventos = useVeEventos()
  const veDocumentos = useVeDocumentos()
  const veFeed = useVeFeed()
  const administra = [
    gerenciaUsuarios,
    gerenciaConvites,
    gerenciaCargos,
    gerenciaSetores,
    gerenciaPermissoes,
    gerenciaMotivos,
    gerenciaCategoriasFinanceiras,
    gerenciaCategoriasDeEvento,
    gerenciaCategoriasDeDocumento,
    gerenciaChavesPix,
    gerenciaMarca,
  ].some(Boolean)

  function confirmarSaida() {
    Alert.alert(TEXTOS.confirmarSaidaTitulo, TEXTOS.confirmarSaidaTexto, [
      { text: TEXTOS.cancelar, style: 'cancel' },
      { text: TEXTOS.confirmarSair, style: 'destructive', onPress: () => void sair() },
    ])
  }

  return (
    <Tela>
      <ScrollView contentContainerStyle={estilos.conteudo}>
        {usuario && (
          <Secao titulo={TEXTOS.secaoConta}>
            <Linha rotulo={TEXTOS.rotuloNome} valor={usuario.nome} />
            <Linha rotulo={TEXTOS.rotuloNomeDeUsuario} valor={usuario.nome_de_usuario} />
            <Linha rotulo={TEXTOS.rotuloEmail} valor={usuario.email} />
            <TelefoneDaConta />
            <Botao
              rotulo={TEXTOS.perfil.titulo}
              variante="secundario"
              aoTocar={() => router.push('/perfil')}
              testID="mais-perfil"
            />
            <Botao
              rotulo={TEXTOS.relatorios.titulo}
              variante="secundario"
              aoTocar={() => router.push('/relatorios')}
              testID="mais-relatorios"
            />
            <Botao
              rotulo={TEXTOS.aparelhos.meus}
              variante="secundario"
              aoTocar={() => router.push('/aparelhos')}
              testID="mais-aparelhos"
            />
          </Secao>
        )}
        {(veEventos || veDocumentos || veFeed) && (
          <View testID="mais-clube">
            <Secao titulo={TEXTOS.secaoClube}>
              {veEventos && (
                <Botao
                  rotulo={TEXTOS.inicioEventos}
                  variante="secundario"
                  aoTocar={() => router.push('/eventos')}
                  testID="mais-eventos"
                />
              )}
              {veDocumentos && (
                <Botao
                  rotulo={TEXTOS.inicioDocumentos}
                  variante="secundario"
                  aoTocar={() => router.push('/documentos')}
                  testID="mais-documentos"
                />
              )}
              {veFeed && (
                <Botao
                  rotulo={TEXTOS.inicioFeed}
                  variante="secundario"
                  aoTocar={() => router.push('/feed')}
                  testID="mais-feed"
                />
              )}
            </Secao>
          </View>
        )}
        {administra && (
          <Secao titulo={TEXTOS.administracao.titulo}>
            {gerenciaUsuarios && (
              <Botao
                rotulo={TEXTOS.administracao.usuarios}
                variante="secundario"
                aoTocar={() => router.push('/usuarios')}
                testID="mais-usuarios"
              />
            )}
            {gerenciaConvites && (
              <Botao
                rotulo={TEXTOS.administracao.convites}
                variante="secundario"
                aoTocar={() => router.push('/convites')}
                testID="mais-convites"
              />
            )}
            {gerenciaCargos && (
              <Botao
                rotulo={TEXTOS.permissoes.itens.cargos.titulo}
                variante="secundario"
                aoTocar={() => router.push('/cargos')}
                testID="mais-cargos"
              />
            )}
            {gerenciaSetores && (
              <Botao
                rotulo={TEXTOS.permissoes.itens.setores.titulo}
                variante="secundario"
                aoTocar={() => router.push('/setores')}
                testID="mais-setores"
              />
            )}
            {gerenciaPermissoes && (
              <Botao
                rotulo={TEXTOS.permissoes.titulo}
                variante="secundario"
                aoTocar={() => router.push('/permissoes')}
                testID="mais-permissoes"
              />
            )}
            {gerenciaMotivos && (
              <Botao
                rotulo={TEXTOS.catalogos.motivos.titulo}
                variante="secundario"
                aoTocar={() => router.push('/motivos')}
                testID="mais-motivos"
              />
            )}
            {gerenciaCategoriasFinanceiras && (
              <Botao
                rotulo={TEXTOS.catalogos.financeiras.titulo}
                variante="secundario"
                aoTocar={() => router.push('/categorias-financeiras')}
                testID="mais-categorias-financeiras"
              />
            )}
            {gerenciaCategoriasDeEvento && (
              <Botao
                rotulo={TEXTOS.catalogos.simples.tipos.eventos.titulo}
                variante="secundario"
                aoTocar={() => router.push('/categorias-de-evento')}
                testID="mais-categorias-de-evento"
              />
            )}
            {gerenciaCategoriasDeDocumento && (
              <Botao
                rotulo={TEXTOS.catalogos.simples.tipos.documentos.titulo}
                variante="secundario"
                aoTocar={() => router.push('/categorias-de-documento')}
                testID="mais-categorias-de-documento"
              />
            )}
            {gerenciaChavesPix && (
              <Botao
                rotulo={TEXTOS.catalogos.pix.titulo}
                variante="secundario"
                aoTocar={() => router.push('/chaves-pix')}
                testID="mais-chaves-pix"
              />
            )}
            {gerenciaMarca && (
              <Botao
                rotulo={TEXTOS.marca.botao}
                variante="secundario"
                aoTocar={() => router.push('/marca')}
                testID="mais-marca"
              />
            )}
          </Secao>
        )}
        <Secao titulo={TEXTOS.secaoTema}>
          {TEMAS.map((nome) => (
            <ItemDeEscolha
              key={nome}
              rotulo={TEXTOS.temas[nome]}
              observacao={nome === temaPadrao ? TEXTOS.padraoDoClube : undefined}
              escolhido={nome === nomeDoTema}
              aoEscolher={() => void escolherTema(nome)}
              testID={`mais-tema-${nome}`}
            />
          ))}
        </Secao>
        <SecaoDeNotificacoes />
        <Secao titulo={TEXTOS.secaoSobre}>
          <Texto>{TEXTOS.versao(Constants.expoConfig?.version ?? '')}</Texto>
        </Secao>
        <Botao rotulo={TEXTOS.botaoSair} variante="secundario" aoTocar={confirmarSaida} testID="mais-sair" />
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 24 } })
