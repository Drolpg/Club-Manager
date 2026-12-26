import { Texto } from './Texto'

export function ErrosDoCampo({ erros = [] }: { erros?: readonly string[] | undefined }) {
  return erros.map((erro) => (
    <Texto key={erro} variante="erro">
      {erro}
    </Texto>
  ))
}
