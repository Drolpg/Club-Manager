// O que o build entrega ao app: o endereço público da API e se o pacote JavaScript é de desenvolvimento.
export function lerAmbiente(): { endereco: string | undefined; desenvolvimento: boolean } {
  return { endereco: process.env.EXPO_PUBLIC_API_URL, desenvolvimento: __DEV__ }
}
