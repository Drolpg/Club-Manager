const INICIO = '/'

/** As telas de quem não entrou: não servem de destino, e o link delas leva um token. */
const TELAS_DE_ACESSO = [
  'entrar',
  'convite',
  'verificar',
  'recuperar-senha',
  'redefinir-senha',
  'confirmar-email',
]

// Espaço, controle, barra invertida e tudo o que não é ASCII visível: num endereço de verdade, vêm escapados.
const FORA_DE_UM_ENDERECO = /[^!-~]|\\/

/**
 * Para onde ir depois de entrar: o endereço pedido, se for um caminho deste site, ou o Início. Recusa as
 * telas de acesso e o que o navegador poderia ler como outro site (`//`, esquema, barra invertida, também
 * escapados).
 */
export function destinoInterno(pedido: unknown): string {
  if (typeof pedido !== 'string' || !pedido.startsWith('/') || FORA_DE_UM_ENDERECO.test(pedido)) return INICIO
  try {
    const { origin, pathname, search, hash } = new URL(pedido, window.location.origin)
    // Lido pelo navegador, precisa continuar o mesmo: "/.//x" e "/a/../entrar" mudam.
    if (origin !== window.location.origin || pathname + search + hash !== pedido) return INICIO
    const caminho = decodeURIComponent(pathname)
    if (caminho.includes('//') || caminho.includes('\\')) return INICIO
    return TELAS_DE_ACESSO.includes(caminho.split('/')[1].toLowerCase()) ? INICIO : pedido
  } catch {
    return INICIO
  }
}
