// Abre o app inteiro (todas as rotas de src/app) com as fronteiras falsas: API, armazenamento e Google.
import { renderRouter } from 'expo-router/testing-library'

import type { apiFalsa } from './apiFalsa'

export async function abrirApp(api: ReturnType<typeof apiFalsa>) {
  jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => api.fetch(entrada as Request))
  return renderRouter('./src/app')
}
