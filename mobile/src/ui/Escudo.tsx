import { Image } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'

// O escudo padrão é uma imagem do próprio projeto, sem identidade de clube (RNF-12).
const ESCUDO_PADRAO = require('../../assets/escudo-padrao.png')

// A imagem do escudo é pública: o pedido vai sem o token, direto ao endereço da API.
export function Escudo({ tamanho }: { tamanho: number }) {
  const { escudoUrl } = useMarca()
  return (
    <Image
      accessibilityLabel={TEXTOS.escudoDoClube}
      accessible
      source={escudoUrl ? { uri: escudoUrl } : ESCUDO_PADRAO}
      style={{ width: tamanho, height: tamanho }}
      resizeMode="contain"
    />
  )
}
