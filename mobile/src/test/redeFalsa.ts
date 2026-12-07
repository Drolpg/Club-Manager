// Fronteira falsa do NetInfo: avisa os ouvintes na hora em que se inscrevem e a cada mudança.
type Ouvinte = (estado: { isConnected: boolean | null }) => void

const ouvintes = new Set<Ouvinte>()
let conectado = true

export const netInfoFalso = {
  __esModule: true,
  default: {
    addEventListener: (ouvinte: Ouvinte) => {
      ouvintes.add(ouvinte)
      ouvinte({ isConnected: conectado })
      return () => ouvintes.delete(ouvinte)
    },
  },
}

export function definirRede(novo: boolean) {
  conectado = novo
  for (const ouvinte of ouvintes) ouvinte({ isConnected: novo })
}
