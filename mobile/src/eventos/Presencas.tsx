import { StyleSheet, View } from 'react-native'

import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { ItemDeEscolha, Secao, Texto } from '@/ui'

import { useResponderPresenca, type RespostaDePresenca } from './comandos'
import type { DetalheDoEvento } from './consultas'

const nomes = (pessoas: { nome: string }[]) =>
  pessoas.length ? pessoas.map((pessoa) => pessoa.nome).join(', ') : TEXTOS.ninguem

// Quem vai, quem não vai e quem não respondeu, como a API devolve (RF-129). A seção só aparece no evento
// publicado ou realizado (antes disso, todos estariam sem resposta); os botões, só com `responder_presenca`.
export function Presencas({ evento }: { evento: DetalheDoEvento }) {
  const conectado = useConectado()
  const responder = useResponderPresenca(evento.id)
  if (evento.situacao !== 'PUBLICADO' && evento.situacao !== 'REALIZADO') return null
  const { vou, nao_vou, sem_resposta, minha } = evento.presencas
  const podeResponder = evento.acoes.includes('responder_presenca')

  function escolher(resposta: RespostaDePresenca) {
    // Tocar na resposta que já é a sua não envia nada: a API gravaria outra resposta igual na auditoria.
    if (resposta === minha || !conectado || responder.isPending) return
    responder.mutate(resposta)
  }

  return (
    <View testID="evento-presencas">
      <Secao titulo={TEXTOS.presencasTitulo}>
        <Texto>{TEXTOS.vao(nomes(vou))}</Texto>
        <Texto>{TEXTOS.naoVao(nomes(nao_vou))}</Texto>
        <Texto>{TEXTOS.naoResponderam(nomes(sem_resposta))}</Texto>
        {podeResponder && (
          <View style={estilos.respostas}>
            <ItemDeEscolha
              rotulo={TEXTOS.vou}
              escolhido={minha === 'VOU'}
              aoEscolher={() => escolher('VOU')}
              desabilitado={!conectado}
              testID="evento-presenca-vou"
            />
            <ItemDeEscolha
              rotulo={TEXTOS.naoVou}
              escolhido={minha === 'NAO_VOU'}
              aoEscolher={() => escolher('NAO_VOU')}
              desabilitado={!conectado}
              testID="evento-presenca-nao_vou"
            />
          </View>
        )}
        {responder.isError && <Texto variante="erro">{mensagemDoErro(responder.error)}</Texto>}
      </Secao>
    </View>
  )
}

const estilos = StyleSheet.create({ respostas: { gap: 4 } })
