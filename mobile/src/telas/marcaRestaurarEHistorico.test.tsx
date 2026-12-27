import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  abrirMarca,
  apiDaMarca,
  HISTORICO_DA_MARCA,
  MARCA,
  marcaVigente,
  registroDaMarca,
  RESTAURAR_MARCA,
  SALVAR_MARCA,
} from '@/test/marcaGestaoFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import { idDoUsuario, quantos } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const NEUTRA = marcaVigente({
  nome_do_clube: 'Club Manager',
  cor_primaria: '#1D4ED8',
  escudo_url: null,
})
const EXPLICACAO =
  'Nome, cores e tema padrão voltam ao neutro e o escudo, o símbolo e os ícones atuais são ' +
  'desvinculados. Os registros continuam na auditoria.'

function dialogo() {
  return jest.spyOn(Alert, 'alert').mockImplementation(() => {})
}

async function confirmar(alerta: ReturnType<typeof dialogo>) {
  const botoes = alerta.mock.calls.at(-1)?.[2] as AlertButton[]
  await act(async () => botoes.find((botao) => botao.style === 'destructive')?.onPress?.())
}

const restaurar = () => fireEvent.press(screen.getByRole('button', { name: 'Restaurar padrão' }))
const justificativa = () => screen.getByLabelText('Justificativa da restauração (opcional)')

async function abrir(api = apiDaMarca()) {
  await abrirMarca(api)
  await screen.findByDisplayValue('#0A7D32')
  return api
}

describe('restaurar o padrão neutro (RF-115)', () => {
  it('pede confirmação, e cancelar não envia nada', async () => {
    const api = await abrir()
    const alerta = dialogo()
    expect(screen.getByRole('header', { name: 'Restaurar padrão neutro' })).toBeOnTheScreen()
    expect(
      screen.getByText(
        'Volta nome, cores e tema padrão ao neutro e desvincula os ativos sem apagar registros.',
      ),
    ).toBeOnTheScreen()
    expect(justificativa().props.maxLength).toBe(500)
    await restaurar()
    expect(alerta).toHaveBeenCalledWith('Restaurar padrão', EXPLICACAO, expect.any(Array))
    const botoes = alerta.mock.calls[0]?.[2] as AlertButton[]
    expect(botoes[0]).toEqual({ text: 'Cancelar', style: 'cancel' })
    expect(quantos(api, RESTAURAR_MARCA)).toBe(0)
  })

  it('confirmado, aplica o neutro na hora e limpa o que estava por salvar', async () => {
    const api = apiDaMarca()
    api.rotas[RESTAURAR_MARCA] = () => {
      api.rotas[MARCA] = erroDaApi(500, 'INTERNAL_ERROR')
      return json(200, NEUTRA)
    }
    await abrir(api)
    const alerta = dialogo()
    await fireEvent.changeText(screen.getByLabelText('Nome do clube'), 'Rascunho')
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Escudo' }))
    await fireEvent.changeText(justificativa(), 'Volta ao começo')
    await restaurar()
    await confirmar(alerta)

    expect(await screen.findByText('Identidade restaurada para o padrão neutro.')).toBeOnTheScreen()
    expect(api.pedidos.find((p) => p.rota === RESTAURAR_MARCA)?.corpo).toEqual({
      justificativa: 'Volta ao começo',
    })
    expect(await screen.findByDisplayValue('Club Manager')).toBeOnTheScreen()
    expect(justificativa().props.value).toBe('')
    expect(screen.queryByText('Marcado para remoção ao salvar.')).toBeNull()
  })
})

describe('histórico da marca (RF-169, RN-014)', () => {
  it('só consulta em "Ver histórico" e mostra ação, justificativa e data', async () => {
    const api = await abrir(
      apiDaMarca({
        [HISTORICO_DA_MARCA]: () =>
          json(200, [
            registroDaMarca({ acao: 'MARCA_RESTAURADA', justificativa: 'Fim do patrocínio' }),
            registroDaMarca({ acao: 'ATIVO_DE_MARCA_ENVIADO', criado_em: '2026-02-01T09:30:00-03:00' }),
            registroDaMarca({ acao: 'CODIGO_NOVO', criado_em: '2026-01-01T08:00:00-03:00' }),
            registroDaMarca({ criado_em: '2025-12-01T08:00:00-03:00' }),
          ]),
      }),
    )
    expect(screen.getByRole('header', { name: 'Histórico da marca' })).toBeOnTheScreen()
    expect(quantos(api, HISTORICO_DA_MARCA)).toBe(0)
    await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))
    expect(await screen.findByText('Marca restaurada')).toBeOnTheScreen()
    for (const texto of [
      'Fim do patrocínio',
      '05/03/2026 14:07',
      'Ativo enviado',
      '01/02/2026 09:30',
      'CODIGO_NOVO',
      'Marca atualizada',
    ]) {
      expect(screen.getByText(texto)).toBeOnTheScreen()
    }
  })

  it('diz quem fez cada mudança, e "Sistema" quando não foi uma pessoa (RF-193)', async () => {
    const pessoa = { id: idDoUsuario(9), nome: 'Carla Admin' }
    await abrir(
      apiDaMarca({
        [HISTORICO_DA_MARCA]: () =>
          json(200, [
            registroDaMarca({ ator_id: pessoa.id, ator: pessoa }),
            registroDaMarca({ acao: 'ATIVO_DE_MARCA_ENVIADO', criado_em: '2026-02-01T09:30:00-03:00' }),
          ]),
      }),
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))
    const [daPessoa, doSistema] = await screen.findAllByTestId('registro-da-marca')
    expect(within(daPessoa!).getByText('Carla Admin')).toBeOnTheScreen()
    expect(within(doSistema!).getByText('Sistema')).toBeOnTheScreen()
  })

  it('sem registros, diz que não há alteração', async () => {
    await abrir(apiDaMarca({ [HISTORICO_DA_MARCA]: () => json(200, []) }))
    await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))
    expect(await screen.findByText('Nenhuma alteração registrada ainda.')).toBeOnTheScreen()
  })

  it('na falha, mostra o erro e tenta de novo', async () => {
    const api = await abrir(apiDaMarca({ [HISTORICO_DA_MARCA]: erroDaApi(500, 'INTERNAL_ERROR') }))
    await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    api.rotas[HISTORICO_DA_MARCA] = () => json(200, [])
    await fireEvent.press(tentar)
    expect(await screen.findByText('Nenhuma alteração registrada ainda.')).toBeOnTheScreen()
  })

  it('já aberto, é consultado de novo depois de salvar e de restaurar', async () => {
    const api = await abrir(
      apiDaMarca({
        [HISTORICO_DA_MARCA]: () => json(200, []),
        [SALVAR_MARCA]: () => json(200, marcaVigente()),
        [RESTAURAR_MARCA]: () => json(200, marcaVigente()),
      }),
    )
    const alerta = dialogo()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }))
    await screen.findByText('Nenhuma alteração registrada ainda.')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar identidade' }))
    await waitFor(() => expect(quantos(api, HISTORICO_DA_MARCA)).toBe(2))
    await restaurar()
    await confirmar(alerta)
    await waitFor(() => expect(quantos(api, HISTORICO_DA_MARCA)).toBe(3))
  })
})
