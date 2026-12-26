import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useNavegarNoFoco } from '@/envio/useNavegarNoFoco'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { useEditar } from '@/eventos/comandos'
import {
  aoRecusarAcessoEventos,
  useDetalheDoEvento,
  useReferenciasDoEvento,
  type DetalheDoEvento,
} from '@/eventos/consultas'
import {
  CamposDoEvento,
  corpoDoEvento,
  useEstadoDoEvento,
  type ReferenciasDoEvento,
} from '@/eventos/FormularioDoEvento'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { dataDoInicio, horaDoInicio } from '@/formatos/data'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, FalhaDaLista, ListaCarregando, Tela, Texto } from '@/ui'

function Formulario({ evento, referencias }: { evento: DetalheDoEvento; referencias: ReferenciasDoEvento }) {
  const conectado = useConectado()
  const cliente = useQueryClient()
  const editar = useEditar(evento.id)
  const estado = useEstadoDoEvento({
    titulo: evento.titulo,
    descricao: evento.descricao,
    data: dataDoInicio(evento.inicio),
    hora: horaDoInicio(evento.inicio),
    local: evento.local,
    categoriaId: evento.categoria_id,
    envolveCusto: evento.envolve_custo,
  })
  const [erro, definirErro] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const navegarNoFoco = useNavegarNoFoco()
  usePerguntarAntesDeDescartar(estado.preenchido && !editar.isPending && !editar.isSuccess)
  const semErroDeCampo = Object.keys(errosPorCampo(erro)).length === 0

  async function salvar() {
    definirErro(null)
    try {
      await editar.mutateAsync({ corpo: corpoDoEvento(estado.dados), justificativa: estado.justificativa })
      navegarNoFoco(() =>
        router.dismissTo({ pathname: '/evento/[id]', params: { id: evento.id, aviso: 'atualizado' } }),
      )
    } catch (falha) {
      aoRecusarAcessoEventos(cliente, falha)
      definirErro(falha)
    }
  }

  return (
    <ScrollView
      testID="editar-evento"
      contentContainerStyle={estilos.conteudo}
      keyboardShouldPersistTaps="handled"
    >
      <CamposDoEvento
        modo="editar"
        estado={estado}
        referencias={referencias}
        categoriaAtual={{ id: evento.categoria_id, nome: evento.categoria_nome }}
        erro={erro}
      />
      {erro !== null && semErroDeCampo && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
      <Botao
        rotulo={TEXTOS.salvarEdicao}
        aoTocar={() => void travar(salvar)}
        desabilitado={!conectado || editar.isPending}
        testID="editar-evento-salvar"
      />
    </ScrollView>
  )
}

// Editar o evento (RF-089): os dados atuais recortados do texto da API, sem aprovador
// indicado (a indicação vale para as versões seguintes) e com a justificativa, exigida pela API no recusado.
export default function EditarEventoTela() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const detalhe = useDetalheDoEvento(id)
  const referencias = useReferenciasDoEvento()
  const falha = detalhe.error ?? referencias.error

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.editarEventoTitulo} testID="editar-evento-voltar" semHistorico="/" />
      {detalhe.data && referencias.data ? (
        <Formulario evento={detalhe.data} referencias={referencias.data} />
      ) : (
        <View style={estilos.conteudo}>
          {falha ? (
            <FalhaDaLista
              mensagem={mensagemDoErro(falha)}
              aoTentar={() => {
                void detalhe.refetch()
                void referencias.refetch()
              }}
            />
          ) : (
            <ListaCarregando />
          )}
        </View>
      )}
    </Tela>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
