import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'

import { useAoRecusar } from '@/administracao/acoesGerais'
import { dataEHora } from '@/administracao/datas'
import { confirmar, confirmarSimples, useEnvio } from '@/administracao/envio'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useSessao } from '@/sessao/ProvedorDeSessao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Selo, Texto } from '@/ui'

import {
  chaveDosAparelhos,
  useAparelhos,
  useComandosDeAparelho,
  type Aparelho,
  type DonoDosAparelhos,
} from './consultas'

// As sessões ativas do aplicativo, com o encerramento de uma ou de todas. Encerrar a sessão em uso tira a
// pessoa do app, como "Sair" (RF-151, RF-152). "nomeDoDono" só existe na lista de um usuário. Encerrar as
// próprias sessões é como "Sair"; as de outra pessoa pedem a confirmação do aparelho (ADR-027).
export function ListaDeAparelhos({ dono, nomeDoDono }: { dono: DonoDosAparelhos; nomeDoDono?: string }) {
  const consulta = useAparelhos(dono)
  const comandos = useComandosDeAparelho(dono)
  const { sair, sairDesteAparelho } = useSessao()
  const { enviar, erro, bloqueado } = useEnvio()
  const aoRecusar = useAoRecusar()
  useEffect(() => aoRecusar(consulta.error), [aoRecusar, consulta.error])
  const textos = TEXTOS.aparelhos
  const pedirConfirmacao = dono === 'proprios' ? confirmarSimples : confirmar
  const chave = chaveDosAparelhos(dono)
  const temAtual = consulta.data?.some((aparelho) => aparelho.atual) ?? false
  const rotuloDeTodas = dono === 'proprios' ? textos.sairDeTodos : textos.encerrarTodas

  function encerrar(aparelho: Aparelho) {
    const texto = aparelho.atual ? textos.confirmarEsteAparelho : textos.confirmarEncerrar
    pedirConfirmacao(textos.encerrar, texto, () => {
      if (aparelho.atual) void sair()
      else void enviar(() => comandos.encerrar(aparelho.id), [chave])
    })
  }

  function encerrarTodas() {
    const texto =
      nomeDoDono === undefined ? textos.confirmarEsteAparelho : textos.confirmarTodos(nomeDoDono)
    pedirConfirmacao(rotuloDeTodas, texto, () => {
      // Com a sessão em uso na lista, o token já não vale depois do pedido: só o aparelho é limpo, sem
      // recarregar nada. Se o pedido falhar, nada local é apagado.
      void enviar(
        async () => {
          await comandos.encerrarTodas()
          if (temAtual) await sairDesteAparelho()
        },
        temAtual ? [] : [chave],
      )
    })
  }

  return (
    <View style={estilos.lista}>
      {consulta.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
      {consulta.isError && <FalhaDaArea erro={consulta.error} aoTentar={() => void consulta.refetch()} />}
      {erro !== null && (
        <Texto variante="erro" accessibilityRole="alert">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      {consulta.data?.length === 0 && <Texto>{textos.nenhum}</Texto>}
      {consulta.data?.map((aparelho) => (
        <View key={aparelho.id} style={estilos.aparelho}>
          <Texto variante="forte">{`${aparelho.modelo} · ${textos.plataforma(aparelho.plataforma)}`}</Texto>
          {aparelho.atual && <Selo texto={textos.esteAparelho} tom="ok" />}
          <Texto variante="suave">{textos.entrouEm(dataEHora(aparelho.criada_em))}</Texto>
          <Texto variante="suave">{textos.ultimoUsoEm(dataEHora(aparelho.ultimo_uso_em))}</Texto>
          <Botao
            rotulo={textos.encerrar}
            variante="secundario"
            aoTocar={() => encerrar(aparelho)}
            desabilitado={bloqueado}
            testID={`aparelho-encerrar-${aparelho.id}`}
          />
        </View>
      ))}
      {(consulta.data?.length ?? 0) > 0 && (
        <Botao
          rotulo={rotuloDeTodas}
          variante="secundario"
          aoTocar={encerrarTodas}
          desabilitado={bloqueado}
          testID="aparelhos-encerrar-todas"
        />
      )}
    </View>
  )
}

const estilos = StyleSheet.create({ lista: { gap: 16 }, aparelho: { gap: 4 } })
