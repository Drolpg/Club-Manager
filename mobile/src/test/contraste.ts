// O contraste WCAG entre duas cores, só para os testes: no app, quem garante a cor é a API (ADR-025).
function luminancia(cor: string): number {
  const [r, g, b] = [1, 3, 5].map((inicio) => {
    const canal = Number.parseInt(cor.slice(inicio, inicio + 2), 16) / 255
    return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contraste(uma: string, outra: string): number {
  const [clara, escura] = [luminancia(uma), luminancia(outra)].sort((a, b) => b - a) as [number, number]
  return (clara + 0.05) / (escura + 0.05)
}

/** As cores do estado atual de um interruptor, nos nomes que o Android dá a elas. */
export function coresDaChave(chave: { props: Record<string, unknown> }): { trilho: string; botao: string } {
  const { trackTintColor, thumbTintColor } = chave.props
  return { trilho: String(trackTintColor), botao: String(thumbTintColor) }
}
