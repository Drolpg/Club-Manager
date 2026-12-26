import { Alerta } from './componentes'
import { mensagemDoErro } from './mensagens'
import { Botao } from './ui'

/** O botão da página seguinte, com a falha dela ao lado: no alto da lista, ninguém a veria. */
export function MaisDaLista({
  temMais,
  carregando,
  falha,
  aoCarregar,
  rotulo = 'Carregar mais',
  pequeno = false,
}: {
  temMais: boolean
  carregando: boolean
  falha: unknown
  aoCarregar: () => void
  rotulo?: string
  pequeno?: boolean
}) {
  if (!temMais) return null
  return (
    <div className="grupo-opcoes">
      <Alerta>{falha ? mensagemDoErro(falha) : null}</Alerta>
      <Botao
        type="button"
        tamanho={pequeno ? 'pequeno' : undefined}
        disabled={carregando}
        onClick={aoCarregar}
      >
        {rotulo}
      </Botao>
    </div>
  )
}
