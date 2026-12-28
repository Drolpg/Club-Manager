// Gancho do Expo Router, e não uma rota: todo endereço que vem do sistema passa por aqui antes de ser aberto.
import { receberDoSite } from '@/acesso/linkRecebido'
import { enderecoDaAbertura, esquecerUltimoLink, linkComAppAberto } from '@/links/abertura'

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  if (initial) {
    const endereco = enderecoDaAbertura(path)
    return receberDoSite(endereco) ? '/' : endereco
  }
  if (!receberDoSite(path)) return linkComAppAberto(path)
  esquecerUltimoLink()
  return ''
}
