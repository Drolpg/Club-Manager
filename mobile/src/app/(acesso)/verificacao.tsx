import { Redirect } from 'expo-router'
import { useState } from 'react'

import { useTokenDo } from '@/acesso/fluxo'
import { TelaDoFluxo } from '@/acesso/TelaDoFluxo'
import { TEXTOS } from '@/textos'

// Nenhuma tela do fluxo lê parâmetro de rota: o token vem só do link colado, em memória. Aberta sem ele (por
// exemplo, pelo esquema do app), a tela volta a "Abrir um link" sem nenhum pedido (RNF-17).
export default function Verificacao() {
  const token = useTokenDo('verificacao')
  const [semLink] = useState(() => token === null)
  if (semLink) return <Redirect href="/abrir-link" />
  return <TelaDoFluxo titulo={TEXTOS.verificacaoTitulo} />
}
