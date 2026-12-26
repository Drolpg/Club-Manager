import { useEffect, useRef, useState } from 'react'

import { apagarArquivo, recuperarFotoPendente, type ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useQuemPedeAFoto } from '@/arquivos/useQuemPedeAFoto'
import { TEXTOS } from '@/textos'

export interface FotoRecuperada {
  comprovante: ComprovanteEscolhido | null
  erro: string | null
}

// O Android pode encerrar o app com a câmera aberta: a foto tirada volta ao reabrir a tela do formulário (o
// detalhe da saída, quando ele tem uma ação com arquivo, ou o pedido de gasto), sem nada gravado no aparelho.
export function useFotoRecuperada(temAcaoComComprovante: boolean): FotoRecuperada | null {
  const [foto, definirFoto] = useState<FotoRecuperada | null>(null)
  const conferiu = useRef(false)
  const quemPede = useQuemPedeAFoto()
  useEffect(() => {
    if (!temAcaoComComprovante || conferiu.current) return
    conferiu.current = true
    let ativo = true
    void recuperarFotoPendente(quemPede).then((resultado) => {
      if (!ativo) {
        if (resultado.tipo === 'ok') apagarArquivo(resultado.comprovante.uri)
        return
      }
      if (resultado.tipo === 'ok') definirFoto({ comprovante: resultado.comprovante, erro: null })
      else if (resultado.tipo === 'erro_sistema') definirFoto({ comprovante: null, erro: TEXTOS.fotoPerdida })
      else if (resultado.tipo === 'erro_preparo') {
        definirFoto({ comprovante: null, erro: TEXTOS.falhaPrepararFoto })
      }
    })
    return () => {
      ativo = false
    }
  }, [temAcaoComComprovante, quemPede])
  return foto
}
