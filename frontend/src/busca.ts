function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/** Se o texto contém o termo, sem contar maiúsculas, acentos e espaços das pontas. É a regra do aplicativo. */
export function correspondeBusca(texto: string, termo: string): boolean {
  return normalizar(texto).includes(normalizar(termo))
}
