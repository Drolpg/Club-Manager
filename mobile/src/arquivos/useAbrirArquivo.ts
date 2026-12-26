import { useState } from 'react'

import { useApi } from '@/api/ProvedorDaApi'
import { mensagemDoErro, TEXTOS } from '@/textos'

import { abrirAnexo, AnexoNaoAbriu, SemVisualizador, vezDosAnexos } from './anexos'

export type Baixar = (api: ReturnType<typeof useApi>) => Promise<{ bytes: ArrayBuffer; tipo: string }>

/**
 * Baixa um arquivo com o token para o cache privado e o entrega ao visualizador do sistema (RNF-17, ADR-025).
 */
export function useAbrirArquivo(baixar: Baixar, textoDoErro: (erro: unknown) => string = mensagemDoErro) {
  const api = useApi()
  const [abrindo, definirAbrindo] = useState(false)
  const [erro, definirErro] = useState<string | null>(null)

  async function abrir() {
    definirErro(null)
    definirAbrindo(true)
    try {
      // Guardada antes do pedido: se a sessão acabar no meio, o arquivo não é aberto (ADR-025).
      const vez = vezDosAnexos()
      const { bytes, tipo } = await baixar(api)
      await abrirAnexo(bytes, tipo, vez)
    } catch (falha) {
      if (falha instanceof SemVisualizador) definirErro(TEXTOS.semVisualizador)
      else if (falha instanceof AnexoNaoAbriu) definirErro(TEXTOS.naoAbriuArquivo)
      else definirErro(textoDoErro(falha))
    } finally {
      definirAbrindo(false)
    }
  }

  return { abrindo, erro, abrir: () => void abrir() }
}
