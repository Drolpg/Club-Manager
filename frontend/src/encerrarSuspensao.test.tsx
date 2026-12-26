import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { simularApi } from './test/api'
import { confirmarNoDialogo } from './test/confirmar'
import { AGORA, BIA, COMO_ADMIN } from './test/dados'

// RF-064: encerrar uma suspensão não se desfaz, e as cobranças voltam a ser geradas.

const ENCERRAR = 'POST /financeiro/suspensoes/sus-1/encerrar/'

function preparar() {
  const chamadas = simularApi({
    ...COMO_ADMIN,
    'GET /financeiro/categorias/?natureza=ENTRADA': [],
    'GET /financeiro/pessoas/?finalidade=devedor': [BIA],
    'GET /financeiro/pessoas/?finalidade=suspensao': [BIA],
    'GET /financeiro/recorrencias/': [],
    'GET /financeiro/suspensoes/': [
      {
        id: 'sus-1',
        diretor: BIA,
        recorrencia_id: null,
        inicio: '2026-11-01',
        fim: null,
        justificativa: 'Licença',
        situacao: 'VIGENTE',
        criada_em: AGORA,
        encerrada_em: null,
      },
    ],
    [ENCERRAR]: {},
  })
  abrir('/recorrencias')
  return () => chamadas.filter((c) => `${c.metodo} ${c.caminho}` === ENCERRAR).length
}

afterEach(() => vi.unstubAllGlobals())

describe('encerrar suspensão', () => {
  it('diz o efeito e só encerra depois de confirmar', async () => {
    const envios = preparar()
    await userEvent.click(await screen.findByRole('button', { name: 'Encerrar' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Encerrar' })
    expect(
      within(dialogo).getByText(
        'A suspensão de Bia Diretora é encerrada agora e não impede mais as próximas cobranças.',
      ),
    ).toBeInTheDocument()
    expect(envios()).toBe(0)
    await confirmarNoDialogo(userEvent, 'Encerrar')
    expect(envios()).toBe(1)
  })

  it('cancelar não encerra', async () => {
    const envios = preparar()
    await userEvent.click(await screen.findByRole('button', { name: 'Encerrar' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(envios()).toBe(0)
  })
})
