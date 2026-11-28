import type { ButtonHTMLAttributes } from 'react'

export type VarianteDeBotao = 'primario' | 'secundario' | 'fantasma' | 'perigo'
export type TamanhoDeBotao = 'padrao' | 'pequeno'

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteDeBotao
  tamanho?: TamanhoDeBotao
}

export function Botao({
  variante = 'secundario',
  tamanho = 'padrao',
  type = 'button',
  className,
  children,
  ...resto
}: BotaoProps) {
  const classes = ['ds-botao', `ds-botao--${variante}`, `ds-botao--${tamanho}`]
  if (className) classes.push(className)
  return (
    <button type={type} className={classes.join(' ')} {...resto}>
      {children}
    </button>
  )
}
