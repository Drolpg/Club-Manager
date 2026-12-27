// A mesma conta da API (`backend/marca/domain/cores.py`), só para a pré-visualização da marca, que mostra a
// cor como foi digitada. No resto do site, a cor da letra já vem calculada nos tokens do tema.
const LETRA_CLARA = '#FFFFFF'
const LETRA_ESCURA = '#0F172A'

function luminancia(cor: string): number {
  const [r, g, b] = [1, 3, 5].map((inicio) => {
    const canal = parseInt(cor.slice(inicio, inicio + 2), 16) / 255
    return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contraste(uma: string, outra: string): number {
  const [clara, escura] = [luminancia(uma), luminancia(outra)].sort((a, b) => b - a)
  return (clara + 0.05) / (escura + 0.05)
}

/** A letra que mais se lê sobre a cor `#RRGGBB`: a clara ou a escura. */
export function letraSobre(fundo: string): string {
  return contraste(fundo, LETRA_CLARA) >= contraste(fundo, LETRA_ESCURA) ? LETRA_CLARA : LETRA_ESCURA
}
