import { useEffect, useRef, useState } from 'react'
import { Image } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'

// O escudo padrão é uma imagem do próprio projeto, sem identidade de clube (RNF-12).
const ESCUDO_PADRAO = require('../../assets/escudo-padrao.png')
// Quanto esperar antes de cada nova tentativa. Depois da última, só a volta da conexão recomeça.
const ESPERAS_MS = [1000, 3000, 10_000, 30_000]

// O Android pede a imagem uma vez só: se ela falha, o lugar fica vazio até a tela ser montada de novo.
function useNovaTentativa(url: string | null) {
  const conectado = useConectado()
  const [queFalhou, definirQueFalhou] = useState<string | null>(null)
  const tentativas = useRef(0)
  const falhou = url !== null && queFalhou === url

  // Antes do efeito que tenta, para ele já encontrar a conta zerada.
  useEffect(() => {
    tentativas.current = 0
  }, [url, conectado])

  useEffect(() => {
    if (!falhou || !conectado) return
    let espera: ReturnType<typeof setTimeout> | undefined
    let parou = false
    const tentar = () => {
      const ms = ESPERAS_MS[tentativas.current]
      if (ms === undefined) return
      espera = setTimeout(() => {
        tentativas.current += 1
        // Só busca: a imagem volta à tela quando já está no aparelho.
        Image.prefetch(url).then(
          () => !parou && definirQueFalhou(null),
          () => !parou && tentar(),
        )
      }, ms)
    }
    tentar()
    return () => {
      parou = true
      clearTimeout(espera)
    }
  }, [falhou, conectado, url])

  return { falhou, aoFalhar: () => definirQueFalhou(url) }
}

// A imagem do escudo é pública: o pedido vai sem o token, direto ao endereço da API.
export function Escudo({ tamanho }: { tamanho: number }) {
  const { escudoUrl } = useMarca()
  const { falhou, aoFalhar } = useNovaTentativa(escudoUrl)
  return (
    <Image
      accessibilityLabel={TEXTOS.escudoDoClube}
      accessible
      source={escudoUrl && !falhou ? { uri: escudoUrl } : ESCUDO_PADRAO}
      onError={aoFalhar}
      style={{ width: tamanho, height: tamanho }}
      resizeMode="contain"
    />
  )
}
