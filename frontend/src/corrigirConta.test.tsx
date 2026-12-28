import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rotuloDaAcao } from './mensagens'
import { abrir } from './test/abrir'
import { ADMIN, DIRETOR, erro, simularApi } from './test/api'
import { COMO_ADMIN } from './test/dados'
import { segurar } from './test/segurar'

// RF-181 e RF-182: o administrador corrige o nome e pede a troca do e-mail, só no que a API diz que ele pode.

const LISTA = 'GET /acesso/usuarios/'
const NOME = 'POST /acesso/usuarios/u-1/nome/'
const EMAIL = 'POST /acesso/usuarios/u-1/trocar-email/'
const BIA = { ...DIRETOR, acoes: ['desativar', 'corrigir_nome', 'trocar_email'] }

afterEach(() => vi.unstubAllGlobals())

async function abrirUsuarios(rotas: Record<string, unknown> = {}, lista: unknown = [ADMIN, BIA]) {
  const chamadas = simularApi({ ...COMO_ADMIN, [LISTA]: lista, ...rotas })
  abrir('/admin/usuarios')
  await screen.findByRole('link', { name: 'Bia Diretora' })
  return chamadas
}

async function abrirFormulario(botao: string) {
  await userEvent.click(screen.getByRole('button', { name: `${botao} de Bia Diretora` }))
  return within(screen.getByRole('dialog', { name: botao }))
}

async function preencher(campo: HTMLElement, texto: string) {
  await userEvent.clear(campo)
  await userEvent.type(campo, texto)
}

describe('o que aparece em Usuários', () => {
  it('cada botão novo segue a lista de ações da API', async () => {
    await abrirUsuarios({}, [ADMIN, { ...DIRETOR, acoes: ['corrigir_nome'] }])
    expect(screen.getByRole('button', { name: 'Corrigir nome de Bia Diretora' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Trocar e-mail/ })).not.toBeInTheDocument()
  })

  it('sem a ação na lista, nenhum dos dois aparece', async () => {
    await abrirUsuarios({}, [ADMIN, { ...DIRETOR, acoes: ['desativar'] }])
    expect(screen.queryByRole('button', { name: /^(Corrigir nome|Trocar e-mail)/ })).not.toBeInTheDocument()
  })

  it('valem também para a própria conta, que não se desativa', async () => {
    await abrirUsuarios({}, [{ ...ADMIN, acoes: ['corrigir_nome', 'trocar_email'] }, DIRETOR])
    expect(screen.getByRole('button', { name: 'Corrigir nome de Ana Admin' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Trocar e-mail de Ana Admin' })).toBeInTheDocument()
  })
})

describe('corrigir o nome', () => {
  it('envia o nome novo, diz o que aconteceu e atualiza a lista', async () => {
    let nome = BIA.nome
    const chamadas = await abrirUsuarios({
      [LISTA]: () => [ADMIN, { ...BIA, nome }],
      [NOME]: () => {
        nome = 'Beatriz Nóbrega'
        return { ...BIA, nome }
      },
    })
    const dialogo = await abrirFormulario('Corrigir nome')
    expect(dialogo.getByLabelText('Nome')).toHaveValue('Bia Diretora')
    expect(dialogo.getByText(/recebe um e-mail/)).toHaveTextContent('O nome de usuário não muda.')

    await preencher(dialogo.getByLabelText('Nome'), '  Beatriz Nóbrega ')
    await userEvent.click(dialogo.getByRole('button', { name: 'Corrigir nome' }))

    expect(await dialogo.findByText('Nome corrigido para Beatriz Nóbrega.')).toBeInTheDocument()
    expect(chamadas.find((c) => c.caminho.endsWith('/nome/'))?.corpo).toEqual({ nome: 'Beatriz Nóbrega' })
    await userEvent.click(dialogo.getByRole('button', { name: 'Concluir' }))
    expect(await screen.findByRole('link', { name: 'Beatriz Nóbrega' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('na conta desativada, não promete o e-mail, que ela não recebe', async () => {
    await abrirUsuarios({}, [ADMIN, { ...BIA, situacao: 'INATIVO', acoes: ['corrigir_nome'] }])
    const dialogo = await abrirFormulario('Corrigir nome')
    expect(dialogo.getByText(/registros antigos/)).toBeInTheDocument()
    expect(dialogo.queryByText(/recebe um e-mail/)).not.toBeInTheDocument()
  })

  it('o mesmo nome não é enviado', async () => {
    const chamadas = await abrirUsuarios()
    const dialogo = await abrirFormulario('Corrigir nome')
    await userEvent.click(dialogo.getByRole('button', { name: 'Corrigir nome' }))
    expect(await dialogo.findByText('Digite um nome diferente do atual.')).toBeInTheDocument()
    expect(chamadas.some((c) => c.metodo === 'POST')).toBe(false)
  })

  it('a recusa diz o motivo desta ação, e não o de outra tela', async () => {
    await abrirUsuarios({ [NOME]: erro(409, 'USUARIO_NAO_ESTA_ATIVO') })
    const dialogo = await abrirFormulario('Corrigir nome')
    await preencher(dialogo.getByLabelText('Nome'), 'Beatriz')
    await userEvent.click(dialogo.getByRole('button', { name: 'Corrigir nome' }))
    expect(await dialogo.findByRole('alert')).toHaveTextContent(
      'Quem ainda não verificou o e-mail não pode ter o nome corrigido.',
    )
  })

  it('correções demais: diz que o limite é por hora, e o nome digitado continua', async () => {
    await abrirUsuarios({ [NOME]: erro(429, 'MUITAS_TENTATIVAS') })
    const dialogo = await abrirFormulario('Corrigir nome')
    await preencher(dialogo.getByLabelText('Nome'), 'Beatriz')
    await userEvent.click(dialogo.getByRole('button', { name: 'Corrigir nome' }))
    expect(await dialogo.findByRole('alert')).toHaveTextContent(
      'Muitas correções na última hora. Espere para corrigir de novo.',
    )
    expect(dialogo.getByLabelText('Nome')).toHaveValue('Beatriz')
  })

  it('a própria conta corrigida muda também o nome no alto da página', async () => {
    let eu = { ...ADMIN, acoes: ['corrigir_nome'] }
    await abrirUsuarios({
      'GET /acesso/sessao/': () => ({ usuario: eu }),
      [LISTA]: () => [eu, BIA],
      'POST /acesso/usuarios/u-0/nome/': () => {
        eu = { ...eu, nome: 'Carla Prado' }
        return eu
      },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Corrigir nome de Ana Admin' }))
    const dialogo = within(screen.getByRole('dialog'))
    await preencher(dialogo.getByLabelText('Nome'), 'Carla Prado')
    await userEvent.click(dialogo.getByRole('button', { name: 'Corrigir nome' }))
    await dialogo.findByText('Nome corrigido para Carla Prado.')
    await waitFor(() => expect(document.body).not.toHaveTextContent('Ana Admin'))
  })
})

describe('trocar o e-mail', () => {
  it('mostra o e-mail atual, pede a troca e diz que nada mudou ainda', async () => {
    const chamadas = await abrirUsuarios({ [EMAIL]: [202, null] })
    const dialogo = await abrirFormulario('Trocar e-mail')
    expect(dialogo.getByText('bia@exemplo.com')).toBeInTheDocument()
    expect(dialogo.getByLabelText('E-mail novo')).toHaveValue('')
    expect(dialogo.getByText(/Nada muda agora/)).toHaveTextContent('a senha da conta')

    await preencher(dialogo.getByLabelText('E-mail novo'), 'bia@novo.com')
    await userEvent.click(dialogo.getByRole('button', { name: 'Enviar o link' }))

    const fim = await dialogo.findByText(/Enviamos o link para bia@novo\.com/)
    expect(fim).toHaveTextContent('O e-mail só muda quando a pessoa abrir o link e digitar a senha da conta.')
    expect(chamadas.find((c) => c.caminho.endsWith('/trocar-email/'))?.corpo).toEqual({
      email: 'bia@novo.com',
    })
  })

  it.each([
    ['e-mail em uso', erro(409, 'EMAIL_EM_USO'), 'Este e-mail já está em uso.'],
    [
      'pedidos demais',
      erro(429, 'MUITAS_TENTATIVAS'),
      'Muitos pedidos de troca na última hora. Espere para pedir de novo.',
    ],
    ['conta inativa', erro(409, 'USUARIO_NAO_ESTA_ATIVO'), 'Só uma conta ativa pode trocar de e-mail.'],
    [
      'conta anonimizada',
      erro(409, 'CONTA_ANONIMIZADA', 'Esta conta foi anonimizada.'),
      'Esta conta foi anonimizada.',
    ],
    [
      'e-mail inválido',
      erro(400, 'VALIDATION_ERROR', 'x', { email: ['Informe um e-mail válido.'] }),
      'Informe um e-mail válido.',
    ],
    ['API fora', erro(503, 'INDISPONIVEL'), /indisponível no momento/],
  ])('%s: a recusa aparece no diálogo, com o que foi digitado', async (_caso, resposta, texto) => {
    await abrirUsuarios({ [EMAIL]: resposta })
    const dialogo = await abrirFormulario('Trocar e-mail')
    await preencher(dialogo.getByLabelText('E-mail novo'), 'bia@novo.com')
    await userEvent.click(dialogo.getByRole('button', { name: 'Enviar o link' }))
    expect(await dialogo.findByText(texto)).toBeInTheDocument()
    expect(dialogo.getByLabelText('E-mail novo')).toHaveValue('bia@novo.com')
    expect(dialogo.getByRole('button', { name: 'Enviar o link' })).toBeEnabled()
  })
})

describe('teclado e leitor de tela', () => {
  it('o foco vai ao resultado e, ao concluir, volta ao botão da pessoa', async () => {
    await abrirUsuarios({ [EMAIL]: [202, null] })
    const dialogo = await abrirFormulario('Trocar e-mail')
    await userEvent.type(dialogo.getByLabelText('E-mail novo'), 'bia@novo.com{Enter}')
    const fim = await dialogo.findByText(/Enviamos o link/)
    expect(document.activeElement).not.toBe(document.body)
    expect(document.activeElement).toContainElement(fim)
    await userEvent.tab()
    expect(dialogo.getByRole('button', { name: 'Concluir' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Trocar e-mail de Bia Diretora' })).toHaveFocus()
  })

  it('o Esc fecha sem enviar, e reabrir começa do zero', async () => {
    const chamadas = await abrirUsuarios()
    const dialogo = await abrirFormulario('Trocar e-mail')
    await userEvent.type(dialogo.getByLabelText('E-mail novo'), 'bia@')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect((await abrirFormulario('Trocar e-mail')).getByLabelText('E-mail novo')).toHaveValue('')
    expect(chamadas.some((c) => c.metodo === 'POST')).toBe(false)
  })

  it('durante o envio, o diálogo não fecha nem envia de novo', async () => {
    const chamadas = await abrirUsuarios({ [EMAIL]: [202, null] })
    const { soltar } = segurar(EMAIL)
    const dialogo = await abrirFormulario('Trocar e-mail')
    await userEvent.type(dialogo.getByLabelText('E-mail novo'), 'bia@novo.com{Enter}')
    await waitFor(() => expect(dialogo.getByRole('button', { name: 'Enviar o link' })).toBeDisabled())
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    soltar()
    await dialogo.findByText(/Enviamos o link/)
    expect(chamadas.filter((c) => c.metodo === 'POST')).toHaveLength(1)
  })
})

describe('histórico do usuário', () => {
  it.each([
    ['NOME_CORRIGIDO', 'Nome corrigido'],
    ['TROCA_DE_EMAIL_PEDIDA', 'Troca de e-mail pedida'],
    ['TROCA_DE_EMAIL_PELO_SERVIDOR', 'Troca de e-mail pedida no servidor'],
    ['EMAIL_ALTERADO', 'E-mail alterado'],
  ])('%s tem rótulo', (codigo, rotulo) => {
    expect(rotuloDaAcao(codigo)).toBe(rotulo)
  })
})
