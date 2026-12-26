import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'

import { useAoRecusar } from '@/administracao/acoesGerais'
import { dataEHora } from '@/administracao/datas'
import { confirmar, confirmarSimples, useEnvio } from '@/administracao/envio'
import { ItensDaGestao, LinhaDaGestao } from '@/administracao/gestao'
import { useSessao } from '@/sessao/ProvedorDeSessao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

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
export function ListaDeAparelhos({
  titulo,
  dono,
  nomeDoDono,
}: {
  titulo?: string
  dono: DonoDosAparelhos
  nomeDoDono?: string
}) {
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
      {titulo !== undefined && (
        <Texto variante="subtitulo" accessibilityRole="header">
          {titulo}
        </Texto>
      )}
      {erro !== null && (
        <Texto variante="erro" accessibilityRole="alert">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      <ItensDaGestao
        consulta={consulta}
        vazio={textos.nenhum}
        testID="aparelhos-lista"
        desenhar={(aparelho) => (
          <LinhaDaGestao
            key={aparelho.id}
            testID={`aparelho-${aparelho.id}`}
            icone="phone-portrait-outline"
            titulo={`${aparelho.modelo} · ${textos.plataforma(aparelho.plataforma)}`}
            selos={aparelho.atual ? [{ texto: textos.esteAparelho, tom: 'ok' }] : []}
            detalhes={[
              textos.entrouEm(dataEHora(aparelho.criada_em)),
              textos.ultimoUsoEm(dataEHora(aparelho.ultimo_uso_em)),
            ]}
            acoes={[
              {
                rotulo: textos.encerrar,
                visivel: true,
                aoTocar: () => encerrar(aparelho),
                desabilitado: bloqueado,
                testID: `aparelho-encerrar-${aparelho.id}`,
              },
            ]}
          />
        )}
      />
      {(consulta.data?.length ?? 0) > 0 && (
        <Botao
          rotulo={rotuloDeTodas}
          variante="perigo"
          aoTocar={encerrarTodas}
          desabilitado={bloqueado}
          testID="aparelhos-encerrar-todas"
        />
      )}
    </View>
  )
}

const estilos = StyleSheet.create({ lista: { gap: 10 } })
