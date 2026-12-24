import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Secao, Texto } from '@/ui'

import { useComentar } from './comandos'
import { useComentarios, type Comunicado } from './consultas'
import { ItemDoComentario } from './ItemDoComentario'

const LIMITE_DO_COMENTARIO = 2000

// Os comentários, do mais antigo ao mais novo, e o campo para comentar quando `comentar` vem em `acoes`
// (RNF-16). Depois de comentar a lista é consultada de novo: o novo entra na ordem certa e, havendo mais
// páginas, só aparece quando a página dele é carregada.
export function ComentariosDoComunicado({ comunicado }: { comunicado: Comunicado }) {
  const conectado = useConectado()
  const lista = useComentarios(comunicado.id)
  const comentar = useComentar(comunicado.id)
  const [texto, definirTexto] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const campos = errosPorCampo(erro)
  usePerguntarAntesDeDescartar(texto !== '' && !comentar.isPending)
  const temErroDeCampo = Object.keys(campos).length > 0
  const comentarios = lista.data?.pages.flatMap((pagina) => pagina.itens) ?? []

  async function enviar() {
    definirErro(null)
    try {
      await comentar.mutateAsync(texto)
      definirTexto('')
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <Secao titulo={TEXTOS.comentariosTitulo}>
      {lista.isError && !lista.data && <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto>}
      {lista.data && comentarios.length === 0 && <Texto>{TEXTOS.nenhumComentario}</Texto>}
      {comentarios.map((comentario) => (
        <ItemDoComentario key={comentario.id} comunicadoId={comunicado.id} comentario={comentario} />
      ))}
      {lista.isFetchNextPageError && <Texto variante="erro">{mensagemDoErro(lista.error)}</Texto>}
      {lista.hasNextPage && (
        <Botao
          rotulo={TEXTOS.carregarMaisComentarios}
          variante="secundario"
          aoTocar={() => void lista.fetchNextPage()}
          desabilitado={!conectado || lista.isFetchingNextPage}
          testID="comunicado-comentarios-mais"
        />
      )}
      {comunicado.acoes.includes('comentar') && (
        <View style={estilos.novo}>
          <Campo
            rotulo={TEXTOS.campoSeuComentario}
            valor={texto}
            aoMudar={definirTexto}
            maxLength={LIMITE_DO_COMENTARIO}
            multiline
            erros={campos.texto}
            testID="comunicado-campo-comentario"
          />
          {erro !== null && !temErroDeCampo && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
          <Botao
            rotulo={TEXTOS.comentar}
            aoTocar={() => void enviar()}
            desabilitado={!conectado || comentar.isPending}
            testID="comunicado-comentar"
          />
        </View>
      )}
    </Secao>
  )
}

const estilos = StyleSheet.create({ novo: { gap: 12 } })
