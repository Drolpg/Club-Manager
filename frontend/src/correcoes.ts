/** As ações da API que o site abre em diálogo, com o texto do botão, que é também o título do diálogo. */
export const ROTULO_DA_CORRECAO = {
  corrigir_nome: 'Corrigir nome',
  trocar_email: 'Trocar e-mail',
} as const

export type Correcao = keyof typeof ROTULO_DA_CORRECAO

export const CORRECOES = Object.keys(ROTULO_DA_CORRECAO) as Correcao[]
