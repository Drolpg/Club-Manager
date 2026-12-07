// O aparelho como o login do app o informa à API: ID de instalação, plataforma e modelo. Nunca o nome que o
// dono deu ao aparelho nem identificador de hardware (regras da sessão do aplicativo, RNF-17).
import * as Crypto from 'expo-crypto'
import * as Device from 'expo-device'
import { Platform } from 'react-native'

import { lerOuCriarInstalacao } from './armazenamento'

const MODELO_PADRAO = 'Android'
const TAMANHO_MAXIMO = 80

export type Plataforma = 'ANDROID' | 'IOS'

export function plataforma(sistema: string = Platform.OS): Plataforma {
  return sistema === 'ios' ? 'IOS' : 'ANDROID'
}

// A API recusa modelo vazio, com caracteres de controle ou com mais de 80 caracteres.
export function modeloLimpo(bruto: string | null | undefined): string {
  const limpo = (bruto ?? '')
    .replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '')
    .replace(/\p{Zs}/gu, ' ')
    .trim()
    .slice(0, TAMANHO_MAXIMO)
    .trim()
  return limpo || MODELO_PADRAO
}

// Gerado na primeira abertura e guardado no armazenamento seguro (ADR-023).
export const garantirInstalacao = () => lerOuCriarInstalacao(() => Crypto.randomUUID())

export interface Aparelho {
  instalacao_id: string
  plataforma: Plataforma
  modelo: string
}

export async function dadosDoAparelho(): Promise<Aparelho> {
  const instalacao_id = await garantirInstalacao()
  return { instalacao_id, plataforma: plataforma(), modelo: modeloLimpo(Device.modelName) }
}
