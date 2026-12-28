// Único ponto que toca o armazenamento seguro do aparelho (Keystore). Só o token, o ID de instalação, o
// tema ou estilo escolhido, o código da versão do app que a pessoa adiou e, depois de uma saída que a API
// não confirmou, o token a encerrar ficam no aparelho (RNF-17, ADR-023); nada da pessoa nem da API.
import * as SecureStore from 'expo-secure-store'

export type NomeDoTema = 'claro' | 'escuro' | 'neutro'
/** O tema em que um estilo do clube se apoia: o neutro não leva a cor do clube. */
export type BaseDoEstilo = Exclude<NomeDoTema, 'neutro'>

/** O fundo vai junto do ID: sem rede, ou com o estilo desativado, é ele que vale. */
export interface EscolhaDeEstilo {
  id: string
  base: BaseDoEstilo
}

export type Escolha = NomeDoTema | EscolhaDeEstilo

const TEMAS: readonly NomeDoTema[] = ['claro', 'escuro', 'neutro']
const CHAVES = {
  token: 'cm.token',
  instalacao: 'cm.instalacao',
  tema: 'cm.tema',
  encerramento: 'cm.encerramento',
  versaoAdiada: 'cm.versaoAdiada',
} as const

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

// O token de uma sessão que saiu sem a API confirmar, guardado só para repetir o encerramento (RN-029).
export const lerEncerramentoPendente = () => ler(CHAVES.encerramento)
export const gravarEncerramentoPendente = (token: string) =>
  SecureStore.setItemAsync(CHAVES.encerramento, token)
export const apagarEncerramentoPendente = () => apagar(CHAVES.encerramento)

// O tema fica pelo nome; o estilo, como "estilo:<id>:<fundo>". Qualquer outra coisa é "sem escolha".
const ESTILO = /^estilo:([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}):(claro|escuro)$/

export async function lerTema(): Promise<Escolha | null> {
  const guardado = await ler(CHAVES.tema)
  const [, id, base] = ESTILO.exec(guardado ?? '') ?? []
  if (id) return { id, base: base as BaseDoEstilo }
  return TEMAS.find((nome) => nome === guardado) ?? null
}

export const gravarTema = (escolha: Escolha) =>
  SecureStore.setItemAsync(
    CHAVES.tema,
    typeof escolha === 'string' ? escolha : `estilo:${escolha.id}:${escolha.base}`,
  )

export async function lerOuCriarInstalacao(gerar: () => string): Promise<string> {
  const atual = await ler(CHAVES.instalacao)
  if (atual) return atual
  const nova = gerar()
  await SecureStore.setItemAsync(CHAVES.instalacao, nova)
  return nova
}

// O código da versão que a pessoa deixou para depois. O aviso do "Início" só volta com um maior (RF-202).
export async function lerVersaoAdiada(): Promise<number | null> {
  const guardada = await ler(CHAVES.versaoAdiada)
  return guardada && /^\d{1,10}$/.test(guardada) ? Number(guardada) : null
}

export const gravarVersaoAdiada = (codigo: number) =>
  SecureStore.setItemAsync(CHAVES.versaoAdiada, String(codigo))
