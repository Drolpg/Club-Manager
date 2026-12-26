// O tamanho de um arquivo como a API o informa, para mostrar nas versões: só aritmética de inteiros, com o
// décimo de megabyte truncado (nunca arredondado), sem ponto flutuante na exibição.
const KB = 1024
const MB = 1024 * 1024

export function tamanhoDoArquivo(bytes: number): string {
  if (bytes < MB) return `${Math.max(1, Math.round(bytes / KB))} KB`
  const inteiro = Math.floor(bytes / MB)
  const decimo = Math.floor(((bytes % MB) * 10) / MB)
  return `${inteiro},${decimo} MB`
}
