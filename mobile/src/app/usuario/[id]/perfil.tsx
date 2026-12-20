import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet } from 'react-native'

import { useAoRecusar } from '@/administracao/acoesGerais'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { Cadastro } from '@/perfil/Cadastro'
import { usePerfil } from '@/perfil/consultas'
import { EventosRelacionados } from '@/perfil/EventosRelacionados'
import { HistoricoDePagamentos } from '@/perfil/HistoricoDePagamentos'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Tela, Texto } from '@/ui'

// O perfil de outro usuário (RF-101, RF-142). A consulta fica registrada na auditoria, então o aviso vem
// antes de qualquer pedido. O parâmetro é entrada externa: a API confere o ID e a permissão.
export default function PerfilDeUsuario() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [confirmado, definirConfirmado] = useState(false)
  const perfil = usePerfil({ usuarioId: id }, confirmado)
  const conectado = useConectado()
  const aoRecusar = useAoRecusar()
  useEffect(() => aoRecusar(perfil.error), [aoRecusar, perfil.error])
  const semHistorico = { pathname: '/usuario/[id]', params: { id } } as const
  // O que sobrou de uma consulta anterior na memória também não aparece antes do aviso.
  const dados = confirmado ? perfil.data : undefined

  return (
    <Tela>
      <TopoComVoltar
        titulo={dados?.dados.nome ?? TEXTOS.perfil.tituloDeOutro}
        testID="perfil-de-outro-voltar"
        semHistorico={semHistorico}
      />
      <ScrollView testID="perfil-de-outro-rolagem" contentContainerStyle={estilos.conteudo}>
        {!confirmado && (
          <>
            <Texto>{TEXTOS.perfil.avisoDeAuditoria}</Texto>
            <Botao
              rotulo={TEXTOS.perfil.verPerfil}
              aoTocar={() => definirConfirmado(true)}
              desabilitado={!conectado}
              testID="perfil-de-outro-confirmar"
            />
            <Botao
              rotulo={TEXTOS.cancelar}
              variante="secundario"
              aoTocar={() => (router.canGoBack() ? router.back() : router.replace(semHistorico))}
              testID="perfil-de-outro-cancelar"
            />
          </>
        )}
        {confirmado && !dados && !conectado && <Texto>{TEXTOS.perfil.semRede}</Texto>}
        {perfil.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
        {confirmado && !dados && perfil.isError && (
          <FalhaDaArea erro={perfil.error} aoTentar={() => void perfil.refetch()} />
        )}
        {dados && (
          <>
            <Cadastro dados={dados.dados} comContato />
            <HistoricoDePagamentos de={{ usuarioId: id }} primeira={dados.cobrancas} />
            <EventosRelacionados de={{ usuarioId: id }} primeira={dados.eventos} />
          </>
        )}
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 24 } })
