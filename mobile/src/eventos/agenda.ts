// O mês do calendário e o agrupamento por dia, só sobre texto e números (RNF-16): o dia e a hora de cada
// evento são recortados do início que a API devolve no fuso do clube, sem converter com `new Date(texto)`.
import { comMaiuscula, diaDaSemanaDe, type Mes } from '@/formatos/calendario'
import { TEXTOS } from '@/textos'

export { deslocarMes, diaDeHoje, mesParaApi, type Mes } from '@/formatos/calendario'

export interface EventoDoCalendario {
  id: string
  titulo: string
  inicio: string
  local: string
  categoria_nome: string
  situacao: string
}

/** O mês de uma data do aparelho: só para abrir o calendário. */
export function mesDaData(agora: Date): Mes {
  return { ano: agora.getFullYear(), mes: agora.getMonth() + 1 }
}

/** "dezembro de 2026", para o meio de uma frase. */
export function nomeDoMes({ ano, mes }: Mes): string {
  return TEXTOS.nomeDoMes(TEXTOS.meses[mes - 1] ?? String(mes), ano)
}

/** "Dezembro de 2026", para um título. */
export function tituloDoMes(mes: Mes): string {
  return comMaiuscula(nomeDoMes(mes))
}

/** O dia da semana de "AAAA-MM-DD", em UTC só com ano, mês e dia: não depende do fuso do aparelho. */
export function diaDaSemana(diaIso: string): string {
  return TEXTOS.diasDaSemana[diaDaSemanaDe(diaIso)] ?? ''
}

/** Os eventos agrupados pelo dia do início, na ordem em que a API os devolve. */
export function agruparPorDia<T extends { inicio: string }>(itens: T[]): { dia: string; itens: T[] }[] {
  const grupos: { dia: string; itens: T[] }[] = []
  for (const item of itens) {
    const dia = item.inicio.slice(0, 10)
    const ultimo = grupos.at(-1)
    if (ultimo && ultimo.dia === dia) ultimo.itens.push(item)
    else grupos.push({ dia, itens: [item] })
  }
  return grupos
}
