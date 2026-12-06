// Único ponto que toca o armazenamento seguro do aparelho (Keystore). Só o token, o ID de instalação e o
// tema escolhido ficam no aparelho (RNF-17, ADR-023); nada da pessoa nem da API.
import * as SecureStore from 'expo-secure-store'

export type NomeDoTema = 'claro' | 'escuro' | 'neutro'

const TEMAS: readonly NomeDoTema[] = ['claro', 'escuro', 'neutro']
const CHAVES = { token: 'cm.token', instalacao: 'cm.instalacao', tema: 'cm.tema' } as const

async function apagar(chave: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(chave)
  } catch {
    // Apagar o que já não se lê não pode impedir o app de seguir.
  }
}

// Uma leitura que falha (por exemplo, chave do sistema trocada depois de uma restauração) vale como vazia.
async function ler(chave: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(chave)
  } catch {
    await apagar(chave)
    return null
  }
}

export const lerToken = () => ler(CHAVES.token)
export const gravarToken = (token: string) => SecureStore.setItemAsync(CHAVES.token, token)
export const apagarToken = () => apagar(CHAVES.token)

export async function lerTema(): Promise<NomeDoTema | null> {
  const tema = await ler(CHAVES.tema)
  return TEMAS.find((nome) => nome === tema) ?? null
}

export const gravarTema = (tema: NomeDoTema) => SecureStore.setItemAsync(CHAVES.tema, tema)

export async function lerOuCriarInstalacao(gerar: () => string): Promise<string> {
  const atual = await ler(CHAVES.instalacao)
  if (atual) return atual
  const nova = gerar()
  await SecureStore.setItemAsync(CHAVES.instalacao, nova)
  return nova
}
