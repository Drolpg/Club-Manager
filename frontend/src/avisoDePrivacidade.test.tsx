import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AvisoDePrivacidade } from './componentes'

// O texto aprovado, palavra por palavra: o aplicativo mostra o mesmo.
const PARAGRAFOS = [
  'Para você participar da gestão do clube, guardamos seu nome, nome de usuário e e-mail. Eles são usados para ' +
    'identificar você nas decisões e nos registros financeiros, para o login e para avisos do sistema. O ' +
    'telefone é opcional, serve para contato, e nas telas só você e o administrador o veem. Os avisos por ' +
    'e-mail podem levar nomes, valores e textos dos registros.',
  'Se você usar o aplicativo no celular, guardamos também o modelo e o sistema do aparelho e quando ele foi ' +
    'usado pela última vez, para você ou o administrador poderem encerrar o acesso de um aparelho perdido.',
  'Se você permitir as notificações do aplicativo, guardamos o endereço de entrega do seu celular enquanto ' +
    'você estiver conectado nele. Os avisos passam pelo serviço de notificações do Google, só com um título e ' +
    'um texto curtos, sem valores nem nomes.',
  'Os outros diretores veem seu nome nas decisões e nos registros. Quem tem cargo no clube e o administrador ' +
    'veem também as cobranças e as dívidas de todos, inclusive as suas: valor, vencimento, atraso, ' +
    'questionamentos e justificativas.',
  'O comprovante de uma cobrança sua é visto por você, por quem valida pagamentos e pelo administrador. O de ' +
    'um gasto é visto pelo administrador e por todos que têm cargo. Seu perfil completo só é visto por você e ' +
    'pelo administrador.',
  'As ações feitas no sistema ficam registradas, porque a rastreabilidade é o propósito dele. Se você deixar a ' +
    'diretoria, sua conta é desativada e o histórico é mantido.',
  'Para ver seus dados ou pedir uma correção, fale com o administrador do clube.',
]

it('RF-185: o aviso do cadastro é o texto aprovado, palavra por palavra', () => {
  const { container } = render(<AvisoDePrivacidade />)

  expect(screen.getByRole('heading', { name: 'Seus dados no Club Manager' })).toBeInTheDocument()
  expect([...container.querySelectorAll('p')].map((p) => p.textContent)).toEqual(PARAGRAFOS)
})
