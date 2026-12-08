import { Redirect } from 'expo-router'

// Endereço sem tela, inclusive um caminho do site aberto pelo esquema do app: volta ao início sem mostrar o
// endereço recebido, que pode trazer um token (RNF-17). Fora da sessão, o guarda leva à entrada.
export default function RotaInexistente() {
  return <Redirect href="/" />
}
