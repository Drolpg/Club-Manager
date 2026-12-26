import type { ButtonHTMLAttributes, Ref } from 'react'

export type VarianteDeBotao = 'primario' | 'secundario' | 'fantasma' | 'perigo'
export type TamanhoDeBotao = 'padrao' | 'pequeno'

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteDeBotao
  tamanho?: TamanhoDeBotao
  bloco?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function Botao({
  variante = 'secundario',
  tamanho = 'padrao',
  bloco = false,
  type = 'button',
  className,
  children,
  ...resto
}: BotaoProps) {
  const classes = ['ds-botao', `ds-botao--${variante}`, `ds-botao--${tamanho}`]
  if (bloco) classes.push('ds-botao--bloco')
  if (className) classes.push(className)
  return (
    <button type={type} className={classes.join(' ')} {...resto}>
      {children}
    </button>
  )
}
