import { MARCA_NEUTRA } from '@/marca/marcaNeutra'

import { json } from './apiFalsa'

// Uma marca de clube com cores próprias em cada tema, para conferir que o app usa a da API.
export const MARCA_DO_CLUBE = {
  nome_do_clube: 'Esporte Clube Exemplo',
  cor_primaria: '#0A7D32',
  cor_secundaria: '#222222',
  cor_acento: '#B45309',
  tema_padrao: 'claro',
  escudo_url: '/api/v1/marca/ativos/0190a0b0-0000-7000-8000-0000000000e5/',
  simbolo_secundario_url: null,
  icones: {},
  temas: {
    claro: {
      ...MARCA_NEUTRA.temas.claro,
      '--fundo': '#F0FDF4',
      '--marca-primaria': '#0A7D32',
      '--texto': '#052E16',
    },
    escuro: { ...MARCA_NEUTRA.temas.escuro, '--fundo': '#022C22', '--marca-primaria': '#4ADE80' },
    neutro: { ...MARCA_NEUTRA.temas.neutro, '--fundo': '#FAFAF9' },
  },
  avisos_contraste: [],
  estilos: [],
}

export const marcaDoClube = (mudancas: Record<string, unknown> = {}) => () =>
  json(200, { ...MARCA_DO_CLUBE, ...mudancas })
