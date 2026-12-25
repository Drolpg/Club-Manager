import { useRoutePath } from 'expo-router'

/** O endereço da tela que pede a foto: se o Android encerrar o app, só ela recebe a foto de volta. */
export function useQuemPedeAFoto(): string {
  return useRoutePath().split('?')[0] ?? ''
}
