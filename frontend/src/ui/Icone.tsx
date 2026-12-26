import type { SlotDeIcone } from '../api/marca'
import { useMarcaOpcional } from '../marca'

// Só o traço de cada desenho, em caixa de 24 por 24.
const TRACOS = {
  alerta: 'M12 4 2.5 20h19zM12 10v4M12 17h.01',
  baixo: 'M7 7l10 10M17 9v8H9',
  calendario: 'M4 6h16v14H4zM4 10h16M9 4v4M15 4v4',
  carteira: 'M4 7h15a1 1 0 0 1 1 1v11H5a1 1 0 0 1-1-1zM4 7l12-3v3M16 13.5h1',
  casa: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10',
  check: 'M4 4h16v16H4zM8 12l3 3 5-6',
  cima: 'M7 17 17 7M9 7h8v8',
  escudo: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
  grafico: 'M5 20V11M12 20V5M19 20v-6',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5M12 8h.01',
  megafone: 'M4 10v4h3l9 5V5l-9 5zM19 9v6',
  pessoas:
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 0 1 0 6M18 15c2 .5 3 2.5 3 5',
  recibo: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  relogio: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
  sino: 'M6 17h12l-1.5-2V10a4.5 4.5 0 0 0-9 0v5zM10 20h4',
} as const

export type NomeDeIcone = keyof typeof TRACOS

/** O desenho do sistema. Com `slot`, vale antes o ícone que o clube enviou para o módulo. */
export function Icone({ nome, slot }: { nome: NomeDeIcone; slot?: SlotDeIcone }) {
  const contexto = useMarcaOpcional()
  const doClube = slot ? contexto?.marca.icones[slot] : null
  if (doClube) return <img src={doClube} alt="" aria-hidden="true" className="ds-icone" />
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="ds-icone"
    >
      <path d={TRACOS[nome]} />
    </svg>
  )
}
