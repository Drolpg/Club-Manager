// Os dois jeitos de a sessão acabar com o app aberto, para os testes de tela: a saída pelo menu e o 401 na
// conferência de quando o app volta ao primeiro plano.
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert, AppState, type AppStateStatus } from 'react-native'

import { erroDaApi, semConteudo, type apiFalsa } from './apiFalsa'
import { SAIR_DO_APP } from './usuariosFalsos'

const SESSAO = 'GET /api/v1/acesso/app/sessao/'

type Api = ReturnType<typeof apiFalsa>

let ouvintes: ((estado: AppStateStatus) => void)[] = []

/** No beforeEach: guarda quem escuta o estado do app e confirma o alerta de saída. */
export function prepararFimDaSessao(): void {
  ouvintes = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_tipo, ouvinte) => {
    ouvintes.push(ouvinte as (estado: AppStateStatus) => void)
    return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>
  })
  jest.spyOn(Alert, 'alert').mockImplementation((_titulo, _mensagem, botoes) => {
    botoes?.find((botao) => botao.style === 'destructive')?.onPress?.()
  })
}

async function naEntrada() {
  await screen.findByLabelText('Nome de usuário ou e-mail')
}

export async function sairDaConta(api: Api): Promise<void> {
  api.rotas[SAIR_DO_APP] = semConteudo
  await act(async () => router.navigate('/mais' as never))
  await fireEvent.press(await screen.findByTestId('mais-sair'))
  await naEntrada()
}

export async function receber401(api: Api): Promise<void> {
  api.rotas[SESSAO] = erroDaApi(401, 'NOT_AUTHENTICATED')
  await act(async () => ouvintes.forEach((ouvinte) => ouvinte('active')))
  await naEntrada()
}

export const FINS_DA_SESSAO = [
  { fim: 'saída', encerrar: sairDaConta },
  { fim: '401', encerrar: receber401 },
]
