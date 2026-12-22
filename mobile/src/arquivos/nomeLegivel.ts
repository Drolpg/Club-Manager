// Reconhece nomes técnicos gerados pelo aparelho (UUID ou sequência hexadecimal longa) para não
// exibi-los nem gravá-los como nome de anexo.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const HEX_LONGO = /^[0-9a-f]{24,}$/i

/** Verdadeiro quando o nome é vazio ou parece gerado automaticamente pelo sistema. */
export function eNomeGerado(nome: string | null | undefined): boolean {
  const limpo = (nome ?? '').trim()
  if (!limpo) return true
  const arquivo = limpo.split(/[/\\]/).pop() ?? ''
  if (!arquivo) return true
  const base = arquivo.replace(/\.[^./\\]+$/, '')
  if (!base) return true
  return UUID.test(base) || HEX_LONGO.test(base)
}

/** Devolve o nome limpo quando é legível por humanos, ou null quando deve ser omitido. */
export function nomeLegivelDoAnexo(nome: string | null | undefined): string | null {
  if (eNomeGerado(nome)) return null
  return (nome ?? '').trim()
}
