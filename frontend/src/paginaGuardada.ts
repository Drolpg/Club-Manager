/**
 * O navegador guarda uma cópia da página ao sair dela e a mostra no "voltar", mesmo depois de a pessoa sair ou
 * de outra entrar. A cópia sai escondida e, ao voltar, a página é carregada de novo com a sessão atual.
 */
export function naoReaproveitarPagina(recarregar = () => window.location.reload()): () => void {
  const raiz = document.documentElement
  const aoSair = (evento: PageTransitionEvent) => {
    if (evento.persisted) raiz.style.visibility = 'hidden'
  }
  const aoVoltar = (evento: PageTransitionEvent) => {
    if (evento.persisted) recarregar()
  }
  window.addEventListener('pagehide', aoSair)
  window.addEventListener('pageshow', aoVoltar)
  return () => {
    window.removeEventListener('pagehide', aoSair)
    window.removeEventListener('pageshow', aoVoltar)
    raiz.style.visibility = ''
  }
}
