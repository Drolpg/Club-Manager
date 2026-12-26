import { useEffect, useRef, useState, type ComponentProps, type MouseEvent } from 'react'
import { Campo, Selecao } from './componentes'
import { avisoDoPeriodo, hoje } from './formatos'
import { PERIODOS_EM_DIAS, periodoPronto } from './periodos'

/** Clicar em qualquer ponto abre o calendário, e não só no ícone. Onde não dá, fica o do navegador. */
function abrirCalendario({ currentTarget: campo, detail }: MouseEvent<HTMLInputElement>) {
  // Sem clique de verdade é o rótulo, o teclado ou o leitor de tela: ali a pessoa quer digitar.
  if (!detail || typeof campo.showPicker !== 'function') return
  try {
    campo.showPicker()
  } catch {
    // O navegador recusou abrir por código: o ícone e a digitação continuam valendo.
  }
}

/**
 * `min` e `max` só guiam o calendário: no envio, o navegador barraria pelo relógio do aparelho uma data que
 * a API, no fuso do clube, talvez aceite. Por isso eles saem do campo no clique que envia, que o Enter também
 * dispara, e voltam logo depois da conferência do navegador, que segue valendo para o resto.
 */
function useLimitesSoNoCalendario(min?: string, max?: string) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const campo = ref.current
    const formulario = campo?.form
    if (!campo || !formulario || (!min && !max)) return undefined
    const aoClicar = ({ target }: Event) => {
      if (!(target instanceof Element) || !target.closest('[type="submit"]')) return
      campo.min = ''
      campo.max = ''
      setTimeout(() => {
        campo.min = min ?? ''
        campo.max = max ?? ''
      })
    }
    formulario.addEventListener('click', aoClicar, true)
    return () => formulario.removeEventListener('click', aoClicar, true)
  }, [min, max])
  return ref
}

/** Data, ou data e hora, com a máscara e o calendário do navegador. */
export function CampoDeData({
  comHora = false,
  min,
  max,
  ...resto
}: Omit<ComponentProps<typeof Campo>, 'type' | 'min' | 'max'> & {
  comHora?: boolean
  min?: string
  max?: string
}) {
  const ref = useLimitesSoNoCalendario(min, max)
  return (
    <Campo
      {...resto}
      type={comHora ? 'datetime-local' : 'date'}
      ref={ref}
      min={min}
      max={max}
      onClick={abrirCalendario}
    />
  )
}

/** Os períodos prontos num campo só, para os filtros. Mudou uma data, volta a "Pelas datas". */
function PeriodoDoFiltro({
  de,
  ate,
  aoMudar,
}: {
  de: string
  ate: string
  aoMudar: (periodo: { de: string; ate: string }) => void
}) {
  const [pronto, definirPronto] = useState({ valor: '', de: '', ate: '' })
  return (
    <Selecao
      rotulo="Período"
      value={pronto.de === de && pronto.ate === ate ? pronto.valor : ''}
      aoMudar={(valor) => {
        const escolhido = PERIODOS_EM_DIAS.find((periodo) => periodo.valor === valor)
        if (!escolhido) return definirPronto({ valor: '', de: '', ate: '' })
        const datas = periodoPronto(escolhido.valor, hoje())
        definirPronto({ valor, ...datas })
        aoMudar(datas)
      }}
    >
      <option value="">Pelas datas</option>
      {PERIODOS_EM_DIAS.map(({ valor, rotulo }) => (
        <option key={valor} value={valor}>
          {rotulo}
        </option>
      ))}
    </Selecao>
  )
}

/** "De" e "Até", com o aviso na hora se o fim vem antes do início. */
export function CamposDePeriodo({
  de = '',
  ate = '',
  maximoDoInicio,
  comProntos = false,
  erros = {},
  aoMudar,
}: {
  de?: string
  ate?: string
  /** O último dia em que o período pode começar, se a API impõe um. */
  maximoDoInicio?: string
  comProntos?: boolean
  erros?: Record<string, string[]>
  aoMudar: (mudanca: { de?: string; ate?: string }) => void
}) {
  return (
    <>
      {comProntos && <PeriodoDoFiltro de={de} ate={ate} aoMudar={aoMudar} />}
      <CampoDeData
        rotulo="De"
        max={maximoDoInicio}
        value={de}
        erros={erros.de}
        aoMudar={(dia) => aoMudar({ de: dia || undefined })}
      />
      <CampoDeData
        rotulo="Até"
        value={ate}
        aviso={avisoDoPeriodo(de, ate)}
        erros={erros.ate}
        aoMudar={(dia) => aoMudar({ ate: dia || undefined })}
      />
    </>
  )
}
