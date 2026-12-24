import { router } from 'expo-router'

import { useVeSolicitacoes } from '@/aprovacoes/acoesGerais'
import { useVeFeed } from '@/comunicados/acoesGerais'
import { useVeDocumentos } from '@/documentos/acoesGerais'
import { useVeEventos } from '@/eventos/acoesGerais'
import { usePedeGasto } from '@/financeiro/acoesGerais'
import { TEXTOS } from '@/textos'
import type { Atalho } from '@/ui'

const MAXIMO = 4
const MINIMO = 2

// Os atalhos do "Início", em ordem fixa e só pelo que a API informa nas ações gerais (ADR-026, RNF-16).
// "Relatórios" é de toda pessoa logada; "Cobranças" só entra quando sobraria um atalho sozinho.
export function useAtalhos(): Atalho[] {
  const veSolicitacoes = useVeSolicitacoes()
  const pedeGasto = usePedeGasto()
  const veEventos = useVeEventos()
  const veDocumentos = useVeDocumentos()
  const veFeed = useVeFeed()

  const candidatos: (Atalho | false)[] = [
    veSolicitacoes && {
      chave: 'decidir',
      rotulo: TEXTOS.atalhos.decidir,
      icone: 'checkbox-outline',
      aoTocar: () => router.dismissTo({ pathname: '/aprovacoes', params: { opcao: 'pendencias' } }),
    },
    pedeGasto && {
      chave: 'pedir-gasto',
      rotulo: TEXTOS.pedirGasto,
      icone: 'receipt-outline',
      aoTocar: () => router.push('/gasto/novo'),
    },
    veEventos && {
      chave: 'eventos',
      rotulo: TEXTOS.inicioEventos,
      icone: 'calendar-outline',
      aoTocar: () => router.push('/eventos'),
    },
    veDocumentos && {
      chave: 'documentos',
      rotulo: TEXTOS.inicioDocumentos,
      icone: 'document-text-outline',
      aoTocar: () => router.push('/documentos'),
    },
    veFeed && {
      chave: 'feed',
      rotulo: TEXTOS.inicioFeed,
      icone: 'megaphone-outline',
      aoTocar: () => router.push('/feed'),
    },
    {
      chave: 'relatorios',
      rotulo: TEXTOS.relatorios.titulo,
      icone: 'bar-chart-outline',
      aoTocar: () => router.push('/relatorios'),
    },
  ]
  const permitidos = candidatos.filter((atalho): atalho is Atalho => atalho !== false).slice(0, MAXIMO)
  if (permitidos.length >= MINIMO) return permitidos
  const cobrancas: Atalho = {
    chave: 'cobrancas',
    rotulo: TEXTOS.atalhos.cobrancas,
    icone: 'wallet-outline',
    aoTocar: () => router.dismissTo({ pathname: '/financeiro', params: { opcao: 'minhas' } }),
  }
  return [cobrancas, ...permitidos]
}
