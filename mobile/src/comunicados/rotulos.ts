// Rótulos e linhas de resumo do feed e dos comunicados. Datas recortadas do texto da API, sem `Date`
// (RNF-16), e códigos desconhecidos devolvidos como vieram.
import { dataDoInicio, horaDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'

export const REACOES = ['CIENTE', 'DE_ACORDO', 'DUVIDA', 'COMEMORACAO'] as const
export type TipoDeReacao = (typeof REACOES)[number]

export const textoDoTipoDeComunicado = (tipo: string): string => TEXTOS.tiposDeComunicado[tipo] ?? tipo

export const textoDaReacao = (tipo: string): string => TEXTOS.reacoes[tipo] ?? tipo

interface ResumoDoComunicado {
  tipo: string
  autor: { nome: string }
  publicado_em: string
  editado: boolean
  fixado: boolean
}

export function linhaDoComunicado(item: ResumoDoComunicado): string {
  const data = dataDoInicio(item.publicado_em)
  const hora = horaDoInicio(item.publicado_em)
  const dataHora = [data, hora].filter(Boolean).join(' ')
  return TEXTOS.linhaDoComunicado(
    textoDoTipoDeComunicado(item.tipo),
    item.autor.nome,
    dataHora,
    item.editado,
    item.fixado,
  )
}

interface ResumoDoComentario {
  autor: { nome: string }
  criado_em: string
  editado: boolean
}

export function linhaDoComentario(comentario: ResumoDoComentario): string {
  const dataHora = [dataDoInicio(comentario.criado_em), horaDoInicio(comentario.criado_em)]
    .filter(Boolean)
    .join(' ')
  return TEXTOS.linhaDoComentario(comentario.autor.nome, dataHora, comentario.editado)
}

export function linhaDasContagens(contagem: Record<string, number>): string {
  return TEXTOS.contagensDeReacao(
    REACOES.map((tipo) => TEXTOS.reacaoComContagem(textoDaReacao(tipo), contagem[tipo] ?? 0)),
  )
}

export function totalDeComentarios(quantidade: number): string {
  return TEXTOS.comentarios(quantidade)
}

/** Só escolhe a forma do botão "Ocultar" quando `acoes` já traz `ocultar_comentario` (RNF-16, ADR-026). */
export function ocultaSemMotivo(
  comentario: { autor: { id: string } },
  usuarioId: string | null | undefined,
): boolean {
  return Boolean(usuarioId) && comentario.autor.id === usuarioId
}
