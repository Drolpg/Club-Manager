// Gancho do Expo Router, e não uma rota: todo endereço que vem do sistema passa por aqui antes de ser aberto.
import { enderecoDaAbertura, linkComAppAberto } from '@/links/abertura'

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  return initial ? enderecoDaAbertura(path) : linkComAppAberto(path)
}
