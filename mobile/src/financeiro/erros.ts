// Mensagens de erro específicas das cobranças. NAO_PODE_CANCELAR existe nas aprovações e no financeiro
// com textos distintos, então a sobreposição fica só neste módulo sem afetar as solicitações.
import { mensagemDoErro, TEXTOS } from '@/textos'

const SOBREPOSICOES_COBRANCA: Record<string, string> = {
  NAO_PODE_CANCELAR: TEXTOS.erroNaoPodeCancelarCobranca,
}

export function mensagemDoErroDaCobranca(erro: unknown): string {
  return mensagemDoErro(erro, SOBREPOSICOES_COBRANCA)
}
