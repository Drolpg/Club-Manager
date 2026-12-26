import { Link, type LinkProps } from 'react-router'
import type { TamanhoDeBotao, VarianteDeBotao } from './Botao'

/** Um link com cara de botão: leva a outra tela, e por isso continua sendo link. */
export function LinkBotao({
  variante = 'secundario',
  tamanho = 'padrao',
  ...resto
}: Omit<LinkProps, 'className'> & { variante?: VarianteDeBotao; tamanho?: TamanhoDeBotao }) {
  return <Link className={`ds-botao ds-botao--${variante} ds-botao--${tamanho}`} {...resto} />
}
