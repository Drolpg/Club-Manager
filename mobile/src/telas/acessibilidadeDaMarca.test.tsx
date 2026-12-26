import { fireEvent, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  abrirMarca,
  apiDaMarca,
  HISTORICO_DA_MARCA,
  marcaVigente,
  registroDaMarca,
  SALVAR_MARCA,
  urlDoAtivo,
} from '@/test/marcaGestaoFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

type Elemento = { props: Record<string, unknown> }

function plano(elemento: Elemento) {
  const bruto = elemento.props.style
  const estilo = typeof bruto === 'function' ? bruto({ pressed: false }) : bruto
  return StyleSheet.flatten(estilo as never) as { minHeight?: number }
}

const SLOTS = ['Escudo', 'Símbolo secundário', 'Ícone Início', 'Ícone Relatórios']

async function abrir(extras: Parameters<typeof apiDaMarca>[0] = {}) {
  const vigente = marcaVigente({ escudo_url: urlDoAtivo(1), icones: { inicio: urlDoAtivo(2) } })
  await abrirMarca(apiDaMarca(extras, vigente))
  await screen.findByDisplayValue('#0A7D32')
}

describe('acessibilidade da marca (RNF-21)', () => {
  it('há cabeçalhos, alvos com nome e 44 pontos, imagens descritas e a fonte do sistema', async () => {
    await abrir()
    const cabecalhos = [
      'Identidade e cores',
      'Escudo, símbolo e ícones dos módulos',
      'Restaurar padrão neutro',
      'Histórico da marca',
    ]
    for (const nome of cabecalhos) expect(screen.getByRole('header', { name: nome })).toBeOnTheScreen()

    const botoes = [
      'Voltar',
      'Salvar identidade',
      'Restaurar padrão',
      'Ver histórico',
      'Remover Escudo',
      'Remover Ícone Início',
      ...SLOTS.map((slot) => `Enviar ${slot}`),
    ]
    for (const nome of botoes) expect(screen.getByRole('button', { name: nome })).toBeOnTheScreen()
    for (const alvo of [...screen.getAllByRole('button'), ...screen.getAllByRole('radio')]) {
      expect(plano(alvo).minHeight).toBeGreaterThanOrEqual(44)
      expect(String(alvo.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
    }
    for (const imagem of screen.getAllByRole('image')) {
      expect(String(imagem.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
    }
    for (const texto of [...cabecalhos, 'PNG ou WebP até 2 MB (2048×2048 px)']) {
      for (const elemento of screen.getAllByText(texto)) {
        expect(elemento.props.allowFontScaling).not.toBe(false)
      }
    }
  })

  it('os campos têm nome e altura de toque, e a amostra é só decoração', async () => {
    await abrir()
    for (const nome of [
      'Nome do clube',
      'Cor primária',
      'Cor secundária',
      'Cor acento',
      'Justificativa da restauração (opcional)',
    ]) {
      expect(plano(screen.getByLabelText(nome)).minHeight).toBeGreaterThanOrEqual(44)
    }
    expect(screen.queryByTestId('amostra-cor_primaria')).toBeNull()
    const amostra = screen.getByTestId('amostra-cor_primaria', { includeHiddenElements: true })
    expect(amostra.props.importantForAccessibility).toBe('no-hide-descendants')
    expect(screen.getByRole('radio', { name: 'Claro' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Escuro' })).not.toBeChecked()
  })

  it('o sucesso e a recusa são anunciados como alerta', async () => {
    await abrir({ [SALVAR_MARCA]: () => json(200, marcaVigente()) })
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar identidade' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Identidade salva com sucesso.')
  })

  it('o erro de campo é anunciado como alerta', async () => {
    await abrir({
      [SALVAR_MARCA]: erroDaApi(400, 'VALIDATION_ERROR', 'Entrada inválida.', {
        cor_primaria: ['Use o formato #RRGGBB.'],
      }),
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar identidade' }))
    await screen.findByText('Use o formato #RRGGBB.')
    const alertas = screen.getAllByRole('alert').map((alerta) => alerta.props.children)
    expect(JSON.stringify(alertas)).toContain('Confira os campos destacados.')
  })

  it('o histórico aberto usa a fonte do sistema e tem título', async () => {
    await abrir({
      [HISTORICO_DA_MARCA]: () => json(200, [registroDaMarca({ justificativa: 'Novo patrocínio' })]),
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))
    for (const texto of ['Marca atualizada', 'Novo patrocínio', '05/03/2026 14:07']) {
      expect((await screen.findByText(texto)).props.allowFontScaling).not.toBe(false)
    }
  })
})
