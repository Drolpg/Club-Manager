// Endereço da API fixado no build (ADR-025). Fora do pacote de desenvolvimento, só HTTPS (RNF-22).

export const ENDERECO_DO_DESENVOLVIMENTO = 'http://localhost:8000'

export type Configuracao = { valida: true; endereco: string } | { valida: false }

// Só esquema e servidor (com porta opcional e uma barra final); nada de caminho, consulta ou fragmento.
const SO_SERVIDOR = /^(https?):\/\/([^/?#\s]+)\/?$/

export function validarConfiguracao({
  endereco,
  desenvolvimento,
}: {
  endereco: string | undefined
  desenvolvimento: boolean
}): Configuracao {
  if (!endereco) {
    return desenvolvimento ? { valida: true, endereco: ENDERECO_DO_DESENVOLVIMENTO } : { valida: false }
  }
  const partes = SO_SERVIDOR.exec(endereco)
  if (!partes) return { valida: false }
  if (partes[1] === 'http' && !desenvolvimento) return { valida: false }
  return { valida: true, endereco: `${partes[1]}://${partes[2]}` }
}
