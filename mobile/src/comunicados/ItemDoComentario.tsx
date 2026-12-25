import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useConectado } from '@/rede/conexao'
import { useSessao } from '@/sessao/ProvedorDeSessao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, GrupoDeBotoes, Selo, Texto } from '@/ui'

import { useEditarComentario, useOcultarComentario, useReexibirComentario } from './comandos'
import type { ComentarioDoComunicado } from './consultas'
import { linhaDoComentario, ocultaSemMotivo } from './rotulos'
import { TextoLivre } from './TextoLivre'

const LIMITE_DO_COMENTARIO = 2000
const LIMITE_DO_MOTIVO = 500

// As ações do comentário que o app conhece, na ordem em que a API as devolve em `acoes` (RNF-16).
const ACOES_DO_COMENTARIO = ['editar_comentario', 'ocultar_comentario', 'reexibir_comentario']
const SUFIXO: Record<string, string> = {
  editar_comentario: 'editar',
  ocultar_comentario: 'ocultar',
  reexibir_comentario: 'reexibir',
}
const ROTULO: Record<string, string> = {
  editar_comentario: TEXTOS.editar,
  ocultar_comentario: TEXTOS.ocultar,
  reexibir_comentario: TEXTOS.reexibir,
}

// Um comentário como a API devolve: autor, data, "editado", o selo "Oculto" com o motivo e o texto, só como
// texto (RNF-07). Os botões vêm só do `acoes` do comentário; um comentário oculto só chega ao autor e a quem
// gerencia, e a API decide.
export function ItemDoComentario({
  comunicadoId,
  comentario,
}: {
  comunicadoId: string
  comentario: ComentarioDoComunicado
}) {
  const conectado = useConectado()
  const { usuario } = useSessao()
  const editar = useEditarComentario(comunicadoId, comentario.id)
  const ocultar = useOcultarComentario(comunicadoId, comentario.id)
  const reexibir = useReexibirComentario(comunicadoId, comentario.id)
  const [forma, definirForma] = useState<'editar' | 'ocultar' | null>(null)
  const [texto, definirTexto] = useState(comentario.texto)
  const [motivo, definirMotivo] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const campos = errosPorCampo(erro)
  const temErroDeCampo = Object.keys(campos).length > 0
  const oculto = comentario.situacao === 'OCULTO'
  const motivoDaOcultacao = comentario.oculto?.motivo ?? ''
  const acoes = comentario.acoes.filter((acao) => ACOES_DO_COMENTARIO.includes(acao))
  const pendente = editar.isPending || ocultar.isPending || reexibir.isPending
  const mudado = forma === 'editar' ? texto !== comentario.texto : forma === 'ocultar' && motivo !== ''
  usePerguntarAntesDeDescartar(mudado && !pendente, { avulso: true })

  async function executar(comando: () => Promise<unknown>, concluir: () => void = () => undefined) {
    definirErro(null)
    try {
      await comando()
      concluir()
    } catch (falha) {
      definirErro(falha)
    }
  }

  function fechar() {
    definirForma(null)
    definirErro(null)
  }

  function tocar(acao: string) {
    if (acao === 'editar_comentario') {
      definirTexto(comentario.texto)
      definirErro(null)
      definirForma('editar')
    } else if (acao === 'reexibir_comentario') {
      void executar(() => reexibir.mutateAsync())
    } else if (ocultaSemMotivo(comentario, usuario?.id)) {
      // Só a forma do botão: ele só existe porque `acoes` traz `ocultar_comentario`.
      void executar(() => ocultar.mutateAsync(null))
    } else {
      definirMotivo('')
      definirErro(null)
      definirForma('ocultar')
    }
  }

  return (
    <View style={estilos.item} testID={`comentario-${comentario.id}`}>
      <Texto variante="suave">{linhaDoComentario(comentario)}</Texto>
      {oculto && <Selo texto={TEXTOS.oculto} tom="aviso" />}
      {forma === 'editar' ? (
        <View style={estilos.formulario}>
          <Campo
            rotulo={TEXTOS.editarComentario}
            valor={texto}
            aoMudar={definirTexto}
            maxLength={LIMITE_DO_COMENTARIO}
            multiline
            erros={campos.texto}
            testID={`comentario-${comentario.id}-campo-texto`}
          />
          {erro !== null && !temErroDeCampo && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
          <Botao
            rotulo={TEXTOS.salvar}
            aoTocar={() => void executar(() => editar.mutateAsync(texto), fechar)}
            desabilitado={!conectado || pendente}
            testID={`comentario-${comentario.id}-salvar`}
          />
          <Botao
            rotulo={TEXTOS.cancelar}
            variante="secundario"
            aoTocar={fechar}
            testID={`comentario-${comentario.id}-cancelar-editar`}
          />
        </View>
      ) : (
        <TextoLivre>{comentario.texto}</TextoLivre>
      )}
      {oculto && motivoDaOcultacao !== '' && (
        <TextoLivre variante="suave">{TEXTOS.motivoDoComentario(motivoDaOcultacao)}</TextoLivre>
      )}
      {forma === 'ocultar' ? (
        <View style={estilos.formulario}>
          <Campo
            rotulo={TEXTOS.campoMotivoDaOcultacao}
            valor={motivo}
            aoMudar={definirMotivo}
            maxLength={LIMITE_DO_MOTIVO}
            multiline
            erros={campos.motivo}
            testID={`comentario-${comentario.id}-campo-motivo`}
          />
          {erro !== null && !temErroDeCampo && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
          <Botao
            rotulo={TEXTOS.ocultar}
            aoTocar={() => void executar(() => ocultar.mutateAsync(motivo), fechar)}
            desabilitado={!conectado || pendente}
            testID={`comentario-${comentario.id}-confirmar-ocultar`}
          />
          <Botao
            rotulo={TEXTOS.cancelar}
            variante="secundario"
            aoTocar={fechar}
            testID={`comentario-${comentario.id}-cancelar-ocultar`}
          />
        </View>
      ) : (
        forma === null && (
          <View style={estilos.acoes}>
            <GrupoDeBotoes>
              {acoes.map((acao) => (
                <Botao
                  key={acao}
                  rotulo={ROTULO[acao] ?? acao}
                  doItem={linhaDoComentario(comentario)}
                  variante="secundario"
                  aoTocar={() => tocar(acao)}
                  desabilitado={acao === 'editar_comentario' ? pendente : !conectado || pendente}
                  testID={`comentario-${comentario.id}-${SUFIXO[acao]}`}
                />
              ))}
            </GrupoDeBotoes>
            {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
          </View>
        )
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  item: { gap: 4 },
  acoes: { gap: 8 },
  formulario: { gap: 8 },
})
