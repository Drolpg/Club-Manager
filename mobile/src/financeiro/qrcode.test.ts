import { lerQrCodeSvg } from './qrcode'

function montarSvg(tamanho: number, modulos: [number, number][]): string {
  const d = modulos.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tamanho} ${tamanho}" ` +
    'shape-rendering="crispEdges" role="img" aria-label="QR Code Pix">' +
    '<rect width="100%" height="100%" fill="#ffffff"/>' +
    `<path fill="#000000" d="${d}"/></svg>`
  )
}

describe('leitor puro do QR Code SVG da API', () => {
  it('funde módulos adjacentes na mesma linha em faixas horizontais', () => {
    const svg = montarSvg(29, [
      [4, 4],
      [5, 4],
      [6, 4],
      [8, 4],
      [4, 5],
      [10, 5],
      [11, 5],
    ])
    expect(lerQrCodeSvg(svg)).toEqual({
      tamanho: 29,
      faixas: [
        { x: 4, y: 4, largura: 3 },
        { x: 8, y: 4, largura: 1 },
        { x: 4, y: 5, largura: 1 },
        { x: 10, y: 5, largura: 2 },
      ],
    })
  })

  it('ordena módulos fora de ordem e suporta versões maiores (41x41)', () => {
    const svg = montarSvg(41, [
      [20, 10],
      [18, 10],
      [19, 10],
      [19, 10],
    ])
    expect(lerQrCodeSvg(svg)).toEqual({
      tamanho: 41,
      faixas: [{ x: 18, y: 10, largura: 3 }],
    })
  })

  it.each([
    ['vazio', ''],
    ['sem viewBox', '<svg><path fill="#000000" d="M0 0h1v1h-1z"/></svg>'],
    ['viewBox retangular', '<svg viewBox="0 0 29 30"><path fill="#000000" d="M0 0h1v1h-1z"/></svg>'],
    ['viewBox zero', '<svg viewBox="0 0 0 0"><path fill="#000000" d="M0 0h1v1h-1z"/></svg>'],
    ['sem path', '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'],
    ['path vazio', '<svg viewBox="0 0 10 10"><path fill="#000000" d=""/></svg>'],
    [
      'comando desconhecido no d',
      '<svg viewBox="0 0 10 10"><path fill="#000000" d="M0 0L5 5Z"/></svg>',
    ],
    [
      'marcação fora do padrão no d',
      '<svg viewBox="0 0 10 10"><path fill="#000000" d="M0 0h1v1h-1z<script>"/></svg>',
    ],
    [
      'coordenada fora dos limites',
      '<svg viewBox="0 0 4 4"><path fill="#000000" d="M4 0h1v1h-1z"/></svg>',
    ],
  ])('devolve null quando o SVG é inválido (%s)', (_caso, svg) => {
    expect(lerQrCodeSvg(svg)).toBeNull()
  })
})
