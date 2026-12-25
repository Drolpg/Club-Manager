import { useCallback, useEffect, useRef, useState } from 'react'
import { notificacoes, POR_PAGINA, type Notificacao } from './api/notificacoes'
import { useCarregarMais } from './useCarregarMais'

/**
 * A lista da caixa: a primeira página ao abrir, "carregar mais" pelo ID da última recebida, abrir uma
 * notificação e marcar todas como lidas. `aoMudar` avisa o sino de que a quantidade de não lidas mudou. Com
 * `soNaoLidas`, a API manda só essas, e a que é lida aqui continua à vista até a caixa ser aberta de novo.
 */
export function useCaixa(aoMudar: () => void, soNaoLidas: boolean) {
  const [itens, definirItens] = useState<Notificacao[]>([])
  const [temMais, definirTemMais] = useState(false)
  const [carregando, definirCarregando] = useState(true)
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    let ativo = true
    notificacoes
      .caixa(undefined, POR_PAGINA, soNaoLidas)
      .then((pagina) => {
        if (!ativo) return
        definirErro(null)
        definirItens(pagina.itens)
        definirTemMais(pagina.tem_mais)
      })
      .catch((falha) => ativo && definirErro(falha))
      .finally(() => ativo && definirCarregando(false))
    return () => {
      ativo = false
      // A lista na tela ainda é a do outro filtro: o cursor dela não serve à consulta nova.
      definirTemMais(false)
      definirCarregando(true)
    }
  }, [soNaoLidas])

  const mais = useCarregarMais(String(soNaoLidas))

  function carregarMais() {
    const ultima = itens.at(-1)
    if (!ultima) return
    definirErro(null)
    mais.carregarMais(
      () => notificacoes.caixa(ultima.id, POR_PAGINA, soNaoLidas),
      (pagina) => {
        definirItens((atuais) => [...atuais, ...pagina.itens])
        definirTemMais(pagina.tem_mais)
      },
    )
  }

  /** Marca como lida. Devolve se deu certo; se falhar, o erro fica na caixa e nada mais acontece. */
  const ler = useCallback(
    async (item: Notificacao): Promise<boolean> => {
      definirErro(null)
      try {
        const lida = await notificacoes.ler(item.id)
        definirItens((atuais) => atuais.map((i) => (i.id === lida.id ? lida : i)))
        aoMudar()
        return true
      } catch (falha) {
        definirErro(falha)
        return false
      }
    },
    [aoMudar],
  )

  // O filtro pode mudar antes de a resposta chegar: vale o da lista que está na tela.
  const filtroAtual = useRef(soNaoLidas)
  useEffect(() => {
    filtroAtual.current = soNaoLidas
  }, [soNaoLidas])

  const lerTodas = useCallback(async () => {
    definirErro(null)
    try {
      await notificacoes.lerTodas()
      const agora = new Date().toISOString()
      const esvaziar = filtroAtual.current
      definirItens((atuais) =>
        esvaziar ? [] : atuais.map((i) => ({ ...i, lida_em: i.lida_em ?? agora })),
      )
      if (esvaziar) definirTemMais(false)
      aoMudar()
    } catch (falha) {
      definirErro(falha)
    }
  }, [aoMudar])

  return {
    itens,
    temMais,
    carregando,
    carregandoMais: mais.carregando,
    falhaDoMais: mais.falha,
    erro,
    carregarMais,
    ler,
    lerTodas,
  }
}
