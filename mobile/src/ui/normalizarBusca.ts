// Normalização local para busca em listas já carregadas da API, sem regra de negócio (RNF-16).
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/** Verdadeiro quando o texto contém o termo, ignorando maiúsculas, acentos e espaços extremos. */
export function correspondeBusca(texto: string, termo: string): boolean {
  const busca = normalizar(termo)
  if (!busca) return true
  return normalizar(texto).includes(busca)
}
