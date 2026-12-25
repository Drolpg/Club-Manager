import { Campo } from './Campo'
import { MAXIMO_DA_BUSCA } from './useBuscaDigitada'

interface Props {
  /** Diz onde a API procura. */
  rotulo: string
  valor: string
  aoMudar: (valor: string) => void
  testID: string
}

// O campo de busca de uma lista, sempre à vista acima dela. O que se procura pode ser o nome ou o e-mail de
// alguém: o preenchimento automático do sistema não o guarda.
export function CampoDeBusca({ aoMudar, ...resto }: Props) {
  return (
    <Campo
      {...resto}
      aoMudar={aoMudar}
      aoLimpar={() => aoMudar('')}
      maxLength={MAXIMO_DA_BUSCA}
      returnKeyType="search"
      autoComplete="off"
      importantForAutofill="no"
    />
  )
}
