// Parser puro do SVG de QR Code gerado pela API (sem HTML, WebView ou react-native-svg).
// Valida o viewBox e o caminho `d` e funde módulos escuros adjacentes em faixas horizontais.

export interface FaixaQr {
  x: number
  y: number
  largura: number
}

export interface GeometriaQr {
  tamanho: number
  faixas: FaixaQr[]
}

const VIEWBOX = /viewBox=["']\s*0\s+0\s+(\d+)\s+(\d+)\s*["']/
const CAMINHO = /<path\b[^>]*\bd=["']([^"']+)["'][^>]*\/?>/
const CARACTERES_CAMINHO = /^[Mhvz0-9\s-]+$/
const MODULO = /M(\d+)\s+(\d+)h1v1h-1z/g

export function lerQrCodeSvg(svg: string): GeometriaQr | null {
  const vb = VIEWBOX.exec(svg)
  if (!vb) return null
  const largura = Number.parseInt(vb[1] ?? '', 10)
  const altura = Number.parseInt(vb[2] ?? '', 10)
  if (!Number.isInteger(largura) || largura <= 0 || largura !== altura) return null

  const caminho = CAMINHO.exec(svg)?.[1]
  if (!caminho || !CARACTERES_CAMINHO.test(caminho)) return null

  const linhas = new Map<number, Set<number>>()
  let consumido = 0
  let match: RegExpExecArray | null
  MODULO.lastIndex = 0
  while ((match = MODULO.exec(caminho)) !== null) {
    if (match.index !== consumido) return null
    consumido = match.index + match[0].length
    const x = Number.parseInt(match[1] ?? '', 10)
    const y = Number.parseInt(match[2] ?? '', 10)
    if (x < 0 || x >= largura || y < 0 || y >= largura) return null
    let colunas = linhas.get(y)
    if (!colunas) {
      colunas = new Set<number>()
      linhas.set(y, colunas)
    }
    colunas.add(x)
  }

  if (consumido !== caminho.length || linhas.size === 0) return null

  const faixas: FaixaQr[] = []
  const ys = [...linhas.keys()].sort((a, b) => a - b)
  for (const y of ys) {
    const xs = [...(linhas.get(y) ?? [])].sort((a, b) => a - b)
    let inicio = xs[0]
    let fim = xs[0]
    if (inicio === undefined || fim === undefined) continue
    for (let i = 1; i < xs.length; i += 1) {
      const atual = xs[i]
      if (atual === undefined) continue
      if (atual === fim + 1) {
        fim = atual
      } else {
        faixas.push({ x: inicio, y, largura: fim - inicio + 1 })
        inicio = atual
        fim = atual
      }
    }
    faixas.push({ x: inicio, y, largura: fim - inicio + 1 })
  }

  return { tamanho: largura, faixas }
}
