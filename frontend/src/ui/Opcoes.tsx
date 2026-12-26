export interface Opcao<T extends string> {
  valor: T
  rotulo: string
}

/** Uma vale por vez, e a escolha se aplica na hora. Sem `valor`, nenhuma está marcada. */
export function Opcoes<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoEscolher,
}: {
  rotulo: string
  opcoes: readonly Opcao<T>[]
  valor?: string
  aoEscolher: (valor: T) => void
}) {
  return (
    <div role="group" aria-label={rotulo} className="ds-opcoes">
      {opcoes.map((opcao) => (
        <button
          key={opcao.valor}
          type="button"
          aria-pressed={opcao.valor === valor}
          onClick={() => aoEscolher(opcao.valor)}
        >
          {opcao.rotulo}
        </button>
      ))}
    </div>
  )
}
