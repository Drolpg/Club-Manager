// O que o app faz com as notificações do sistema enquanto está montado: canais, comportamento com o app
// aberto e o toque que abriu o app fechado. Fica dentro da sessão e observa o estado dela; a sessão não
// conhece este provedor.
import { useEffect, useRef, type ReactNode } from 'react'
import { Platform } from 'react-native'

import { criarCanais, estadoDaPermissao, naoMostrarComAppAberto, ultimoToque } from './sistema'

// Android 13: a partir dele, a permissão de notificação é pedida, e o canal tem de existir antes do pedido.
const ANDROID_COM_PERMISSAO = 33

// Os canais precisam existir antes do primeiro push. No Android 12 ou anterior a permissão já vem dada; no 13
// ou mais, sem a permissão, eles nascem logo antes do pedido.
async function prepararCanais(): Promise<void> {
  if (Number(Platform.Version) < ANDROID_COM_PERMISSAO || (await estadoDaPermissao()) === 'concedida') {
    await criarCanais()
  }
}

export function ProvedorDeNotificacoes({ children }: { children: ReactNode }) {
  // O toque que abriu o app fechado, só em memória, à espera da sessão confirmada.
  const toqueEmEspera = useRef<string | null>(null)

  useEffect(() => {
    naoMostrarComAppAberto()
    prepararCanais().catch(() => undefined)
    ultimoToque()
      .then((id) => {
        if (id) toqueEmEspera.current = id
      })
      .catch(() => undefined)
  }, [])

  return children
}
