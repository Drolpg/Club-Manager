import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { EXPLICACOES, type NomeDaExplicacao } from '../explicacoes'
import { Icone } from './Icone'

// Tempo para o mouse atravessar o vão entre o ícone e o texto.
const ESPERA_PARA_FECHAR_MS = 200
const MARGEM_DA_JANELA_PX = 8
const VAO_PX = 6

/** Junto do ícone e inteiro na janela: em cima, para não tapar o valor explicado, ou embaixo se não couber. */
function posicionar(botao: HTMLElement, balao: HTMLElement) {
  const { clientWidth: largura, clientHeight: altura } = document.documentElement
  const alvo = botao.getBoundingClientRect()
  const dentro = (posicao: number, limite: number) =>
    Math.max(MARGEM_DA_JANELA_PX, Math.min(posicao, limite - MARGEM_DA_JANELA_PX))
  const meio = alvo.left + alvo.width / 2 - balao.offsetWidth / 2
  const embaixo = alvo.bottom + VAO_PX
  const emCima = alvo.top - VAO_PX - balao.offsetHeight
  balao.style.left = `${dentro(meio, largura - balao.offsetWidth)}px`
  balao.style.top = `${dentro(emCima >= MARGEM_DA_JANELA_PX ? emCima : embaixo, altura - balao.offsetHeight)}px`
}

/**
 * O "i" ao lado do nome de um campo. O texto aparece com o mouse, com o foco do teclado e com o toque, e some
 * ao sair, com Esc ou ao tocar fora. Ele mora no `body`, para nenhum cartão ou tabela o cortar, e fica lá
 * também fechado, para o leitor de tela o ler como descrição do botão.
 */
export function Informacao({ sobre }: { sobre: NomeDaExplicacao }) {
  const { campo, texto } = EXPLICACOES[sobre]
  const id = useId()
  const [aberto, definirAberto] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  const balao = useRef<HTMLDivElement>(null)
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined)
  const porToque = useRef(false)
  const comPonteiro = useRef(false)
  const noTeclado = useRef(false)
  const sobreOBalao = useRef(false)

  useEffect(() => () => clearTimeout(espera.current), [])

  useLayoutEffect(() => {
    if (!aberto) return undefined
    const ajustar = () => {
      if (botao.current && balao.current) posicionar(botao.current, balao.current)
    }
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      // O Esc fecha só o texto, e não o diálogo ou o menu em volta.
      evento.stopPropagation()
      definirAberto(false)
    }
    const aoTocar = ({ target }: PointerEvent) => {
      if (target instanceof Node && !botao.current?.contains(target) && !balao.current?.contains(target)) {
        definirAberto(false)
      }
    }
    ajustar()
    window.addEventListener('scroll', ajustar, true)
    window.addEventListener('resize', ajustar)
    document.addEventListener('keydown', aoTeclar, true)
    document.addEventListener('pointerdown', aoTocar, true)
    return () => {
      window.removeEventListener('scroll', ajustar, true)
      window.removeEventListener('resize', ajustar)
      document.removeEventListener('keydown', aoTeclar, true)
      document.removeEventListener('pointerdown', aoTocar, true)
    }
  }, [aberto])

  function abrir() {
    clearTimeout(espera.current)
    definirAberto(true)
  }

  function fecharJa() {
    clearTimeout(espera.current)
    espera.current = setTimeout(() => {
      if (!noTeclado.current) definirAberto(false)
    }, ESPERA_PARA_FECHAR_MS)
  }

  return (
    <>
      <button
        ref={botao}
        type="button"
        className="informacao"
        aria-label={`O que é ${campo}?`}
        aria-describedby={id}
        onPointerEnter={(evento) => evento.pointerType !== 'touch' && abrir()}
        onPointerLeave={(evento) => evento.pointerType !== 'touch' && fecharJa()}
        onPointerDown={(evento) => {
          comPonteiro.current = true
          porToque.current = evento.pointerType === 'touch'
        }}
        onFocus={() => {
          if (comPonteiro.current) return
          noTeclado.current = true
          abrir()
        }}
        onBlur={() => {
          noTeclado.current = false
          comPonteiro.current = false
          // Clicar no texto, para copiar um trecho, tira o foco do ícone e não pode escondê-lo.
          if (!sobreOBalao.current) definirAberto(false)
        }}
        onClick={() => {
          if (porToque.current) definirAberto((atual) => !atual)
          else abrir()
          comPonteiro.current = false
          porToque.current = false
        }}
      >
        <Icone nome="info" />
      </button>
      {createPortal(
        <div
          ref={balao}
          id={id}
          role="tooltip"
          className="informacao-texto"
          hidden={!aberto}
          onPointerEnter={() => {
            sobreOBalao.current = true
            clearTimeout(espera.current)
          }}
          onPointerLeave={(evento) => {
            if (evento.pointerType === 'touch') return
            sobreOBalao.current = false
            fecharJa()
          }}
        >
          {texto}
        </div>,
        document.body,
      )}
    </>
  )
}

/** O nome do campo com o ícone ao lado, e não dentro: o ícone não entra no nome. Sem explicação, só o nome. */
export function ComInformacao({ sobre, children }: { sobre?: NomeDaExplicacao; children: ReactNode }) {
  if (!sobre) return children
  return (
    <div className="com-informacao">
      {children}
      <Informacao sobre={sobre} />
    </div>
  )
}
