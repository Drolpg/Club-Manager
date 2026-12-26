import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Campo } from './componentes'
import { ListaVazia } from './ListaVazia'
import { IconeFechar } from './ui'
import { MAXIMO_DA_BUSCA, MINIMO_DA_BUSCA } from './useFiltroDaUrl'

const ESPERA_MS = 400

/**
 * Um texto que filtra uma lista. A consulta espera uma pausa na digitação; Enter e sair do campo não esperam,
 * e o Enter não envia o formulário em volta. Abaixo do `minimo` de letras, vale como busca vazia.
 */
export function CampoDeBusca({
  rotulo,
  valor,
  aoBuscar,
  minimo = 1,
  maxLength,
}: {
  rotulo: string
  /** A busca que está valendo. Se muda por fora, o campo acompanha. */
  valor: string
  aoBuscar: (texto: string) => void
  minimo?: number
  maxLength?: number
}) {
  const caixa = useRef<HTMLDivElement>(null)
  const [texto, definirTexto] = useState(valor)
  const [aplicado, definirAplicado] = useState(valor)
  if (aplicado !== valor) {
    definirAplicado(valor)
    definirTexto(valor)
  }

  const limpo = texto.trim()
  const pedido = [...limpo].length >= minimo ? limpo : ''

  function aplicar() {
    if (pedido === valor) return
    definirAplicado(pedido)
    aoBuscar(pedido)
  }

  function limpar() {
    definirTexto('')
    if (valor) aoBuscar('')
    caixa.current?.querySelector('input')?.focus()
  }

  // Sempre a versão mais recente: os outros filtros podem mudar durante a espera.
  const aplicarAtual = useRef(aplicar)
  useEffect(() => {
    aplicarAtual.current = aplicar
  })
  useEffect(() => {
    if (pedido === valor) return
    const espera = setTimeout(() => aplicarAtual.current(), ESPERA_MS)
    return () => clearTimeout(espera)
  }, [pedido, valor])

  return (
    <div className="campo-de-busca" ref={caixa}>
      <Campo
        rotulo={rotulo}
        type="search"
        maxLength={maxLength}
        value={texto}
        aoMudar={definirTexto}
        onBlur={aplicar}
        onKeyDown={(evento) => {
          if (evento.key !== 'Enter') return
          evento.preventDefault()
          aplicar()
        }}
      />
      {texto && (
        <button
          type="button"
          aria-label="Limpar busca"
          // O campo não perde o foco: sair dele consultaria o texto que está sendo apagado.
          onMouseDown={(evento) => evento.preventDefault()}
          onClick={limpar}
        >
          <IconeFechar />
        </button>
      )}
    </div>
  )
}

/** O campo ligado à `busca` das listas da API, com os limites dela. */
export function BuscaDaLista(props: {
  rotulo: string
  valor?: string
  aoBuscar: (busca: string | undefined) => void
}) {
  return (
    <CampoDeBusca
      rotulo={props.rotulo}
      valor={props.valor ?? ''}
      minimo={MINIMO_DA_BUSCA}
      maxLength={MAXIMO_DA_BUSCA}
      aoBuscar={(busca) => props.aoBuscar(busca || undefined)}
    />
  )
}

const BUSCA_LIMPA = 'Busca limpa. Lista atualizada.'

/**
 * O que a busca achou, na tela e para o leitor de tela. Enquanto a consulta não chega, vale o que já estava
 * dito, que é da lista ainda na tela. Sem nada na lista, diz como sair do vazio.
 */
export function ResultadoDaBusca({
  busca,
  quantos,
  temMais = false,
  pronta,
  vazio,
  filtros,
  aoLimpar,
  orientacao,
}: {
  busca?: string
  quantos: number
  temMais?: boolean
  /** Se a lista na tela já é a da consulta atual. */
  pronta: boolean
  /** O que dizer da lista vazia quando não há busca: com ela, a frase já é a do resultado. */
  vazio: string
  /** Os que estão valendo. */
  filtros: object
  aoLimpar: () => void
  /** O que fazer quando não há nada nem sem filtro. */
  orientacao: ReactNode
}) {
  const [dita, definirDita] = useState('')
  let frase = dita
  if (pronta && busca) {
    const resultados = quantos === 1 ? 'resultado' : 'resultados'
    frase = quantos
      ? `${temMais ? 'Mais de ' : ''}${quantos} ${resultados} para “${busca}”.`
      : `Nada encontrado para “${busca}”.`
  } else if (pronta && dita) {
    frase = BUSCA_LIMPA
  }
  if (frase !== dita) definirDita(frase)

  // A região fica sempre na página: o leitor de tela só anuncia o que muda dentro dela.
  const aVista = frase !== '' && frase !== BUSCA_LIMPA
  return (
    <>
      <p role="status" className={aVista ? 'resultado-da-busca' : 'so-leitor'}>
        {frase}
      </p>
      {pronta && quantos === 0 && (
        <ListaVazia
          frase={busca ? undefined : vazio}
          filtros={filtros}
          aoLimpar={aoLimpar}
          orientacao={orientacao}
        />
      )}
    </>
  )
}
