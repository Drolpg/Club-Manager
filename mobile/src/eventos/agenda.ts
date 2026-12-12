// O mês do calendário e o agrupamento por dia, só sobre texto e números (RNF-16): o dia e a hora de cada
// evento são recortados do início que a API devolve no fuso do clube, sem converter com `new Date(texto)`.
import { TEXTOS } from '@/textos'

export interface Mes {
  ano: number
  // De 1 a 12.
  mes: number
}

export interface EventoDoCalendario {
  id: string
  titulo: string
  inicio: string
  local: string
  categoria_nome: string
  situacao: string
}

const doisDigitos = (valor: number) => String(valor).padStart(2, '0')

/** O mês de uma data do aparelho: só para abrir o calendário. */
export function mesDaData(agora: Date): Mes {
  return { ano: agora.getFullYear(), mes: agora.getMonth() + 1 }
}

export function deslocarMes({ ano, mes }: Mes, quanto: number): Mes {
  const indice = ano * 12 + (mes - 1) + quanto
  return { ano: Math.floor(indice / 12), mes: (indice % 12) + 1 }
}

export function mesParaApi({ ano, mes }: Mes): string {
  return `${ano}-${doisDigitos(mes)}`
}

export function nomeDoMes({ ano, mes }: Mes): string {
  return TEXTOS.nomeDoMes(TEXTOS.meses[mes - 1] ?? String(mes), ano)
}

/** O dia da semana de "AAAA-MM-DD", em UTC só com ano, mês e dia: não depende do fuso do aparelho. */
export function diaDaSemana(diaIso: string): string {
  const [ano, mes, dia] = diaIso.split('-').map((parte) => Number.parseInt(parte, 10))
  const indice = new Date(Date.UTC(ano ?? 0, (mes ?? 1) - 1, dia ?? 1)).getUTCDay()
  return TEXTOS.diasDaSemana[indice] ?? ''
}

/** "AAAA-MM-DD" do dia do aparelho, para o selo "Hoje". */
export function diaDeHoje(agora: Date): string {
  return `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`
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
