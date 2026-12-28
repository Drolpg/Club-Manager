import { screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MARCA_PADRAO_NEUTRA } from './api/marca'
import { abrir } from './test/abrir'
import { erro, simularApi, type Chamada } from './test/api'
import { confirmarNoDialogo } from './test/confirmar'
import { AGORA, BIA, COMO_ADMIN, REFERENCIAS_DE_GASTOS, avisoPara } from './test/dados'

// ADR-030: a conexão cai no envio e a pessoa tenta de novo. A tela diz que pode tentar, e o pedido repete a
// chave, para a API devolver o registro que talvez já exista em vez de criar outro.

const SEM_RESPOSTA =
  'O servidor não respondeu. Pode tentar de novo: se o envio já tiver sido gravado, ele não se repete.'

type Rotas = Parameters<typeof simularApi>[0]

/** Cai nos primeiros envios; depois responde. */
function caiAntesDe(resposta: unknown, quedas = 1) {
  let faltam = quedas
  return () => {
    if (faltam > 0) {
      faltam -= 1
      throw new TypeError('Failed to fetch')
    }
    return resposta
  }
}

const enviosDe = (chamadas: Chamada[], caminho: string) =>
  chamadas.filter((chamada) => chamada.metodo === 'POST' && chamada.caminho === caminho)
const chavesDe = (chamadas: Chamada[], caminho: string) =>
  enviosDe(chamadas, caminho).map((envio) => envio.cabecalhos['Idempotency-Key'])

function comunicado(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    tipo: 'COMUNICADO',
    titulo: `Aviso ${id}`,
    texto: 'Texto do aviso',
    autor: BIA,
    situacao: 'PUBLICADO',
    fixado: false,
    fixado_em: null,
    publicado_em: AGORA,
    editado: false,
    editado_em: null,
    despublicado: null,
    documentos: [],
    reacoes: { contagem: { CIENTE: 0, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 }, minha: null },
    total_de_comentarios: 0,
    acoes: ['comentar', 'reagir'],
    ...extra,
  }
}

async function preencherGasto(user: UserEvent) {
  await user.type(await screen.findByLabelText('Descrição geral'), 'Viagem')
  await screen.findByRole('option', { name: 'Transporte' })
  await user.selectOptions(screen.getByLabelText('Categoria de saída'), 'cat-s1')
  await user.selectOptions(screen.getByLabelText('Setor'), 'set-1')
  await user.type(screen.getByLabelText('Descrição do item 1'), 'Ônibus')
  await user.type(screen.getByLabelText('Valor do item 1 (R$)'), '250,00')
}

const DO_GASTO: Rotas = {
  'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS,
  'GET /aprovacoes/solicitacoes/sol-1/': erro(404, 'NOT_FOUND'),
}

afterEach(() => vi.unstubAllGlobals())

describe('a nova tentativa depois da queda', () => {
  it('no pedido de gasto, repete a chave e não envia a cotação aceita de novo', async () => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      ...DO_GASTO,
      'POST /financeiro/cotacoes/': [201, { id: 'cot-1' }],
      'POST /financeiro/gastos/': caiAntesDe([201, { id: 'sol-1' }]),
    })
    const user = userEvent.setup()
    abrir('/gastos/novo')
    await preencherGasto(user)
    await user.upload(
      screen.getByLabelText(/cotação/i),
      new File(['%PDF-1.4'], 'cot.pdf', { type: 'application/pdf' }),
    )
    const enviar = screen.getByRole('button', { name: 'Enviar solicitação' })

    await user.click(enviar)
    expect(await screen.findByRole('alert')).toHaveTextContent(SEM_RESPOSTA)
    await user.click(enviar)

    await waitFor(() => expect(enviosDe(chamadas, '/financeiro/gastos/')).toHaveLength(2))
    const [primeira, segunda] = chavesDe(chamadas, '/financeiro/gastos/')
    expect(primeira).toBeTruthy()
    expect(segunda).toBe(primeira)
    expect(chavesDe(chamadas, '/financeiro/cotacoes/')).toEqual([expect.any(String)])
    expect(chavesDe(chamadas, '/financeiro/cotacoes/')).not.toContain(primeira)
  })

  it.each([
    [401, 'NOT_AUTHENTICATED'],
    [403, 'PERMISSION_DENIED'],
    [403, 'CSRF_FAILED'],
    [429, 'MUITAS_TENTATIVAS'],
  ])('no pedido de gasto, repete a chave também depois de %i %s', async (status, code) => {
    const respostas = [caiAntesDe(null), () => erro(status, code), () => [201, { id: 'sol-1' }]]
    const chamadas = simularApi({
      ...COMO_ADMIN,
      ...DO_GASTO,
      'POST /financeiro/gastos/': () => respostas.shift()?.(),
    })
    const user = userEvent.setup()
    abrir('/gastos/novo')
    await preencherGasto(user)
    const enviar = screen.getByRole('button', { name: 'Enviar solicitação' })

    await user.click(enviar)
    expect(await screen.findByText(SEM_RESPOSTA)).toBeInTheDocument()
    await user.click(enviar)
    await waitFor(() => expect(screen.getByRole('alert')).not.toHaveTextContent(SEM_RESPOSTA))
    // A pessoa entra de novo em outra aba e volta: o formulário é o mesmo, com o que foi digitado.
    expect(screen.getByLabelText('Descrição geral')).toHaveValue('Viagem')
    await user.click(enviar)

    await waitFor(() => expect(enviosDe(chamadas, '/financeiro/gastos/')).toHaveLength(3))
    const [primeira, ...seguintes] = chavesDe(chamadas, '/financeiro/gastos/')
    expect(primeira).toBeTruthy()
    expect(seguintes).toEqual([primeira, primeira])
  })

  it('repete a chave mesmo depois de o diálogo de confirmação fechar e abrir de novo', async () => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/categorias/?todas=1': [],
      'GET /financeiro/chaves-pix/?todas=1': [],
      'POST /financeiro/chaves-pix/': caiAntesDe([201, { id: 'pix-1' }]),
    })
    const user = userEvent.setup()
    abrir('/configuracao/financeiro')
    await user.type(await screen.findByLabelText('Chave'), 'nova@clube.org.br')
    await user.type(screen.getByLabelText('Nome do recebedor'), 'Clube')
    await user.type(screen.getByLabelText('Cidade'), 'Santos')
    const cadastrar = async () => {
      await user.click(screen.getByRole('button', { name: 'Cadastrar chave Pix' }))
      await confirmarNoDialogo(user, 'Cadastrar chave Pix')
    }

    await cadastrar()
    expect(await screen.findByRole('alert')).toHaveTextContent(SEM_RESPOSTA)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await cadastrar()

    await waitFor(() => expect(enviosDe(chamadas, '/financeiro/chaves-pix/')).toHaveLength(2))
    const [primeira, segunda] = chavesDe(chamadas, '/financeiro/chaves-pix/')
    expect(primeira).toBeTruthy()
    expect(segunda).toBe(primeira)
  })

  it('no item seguinte da mesma tela, o mesmo texto leva outra chave', async () => {
    const chamadas = simularApi({
      ...COMO_ADMIN,
      ...avisoPara('/feed/k2'),
      'GET /comunicacao/comunicados/k1/': comunicado('k1'),
      'GET /comunicacao/comunicados/k1/comentarios/': { itens: [], tem_mais: false },
      'GET /comunicacao/comunicados/k2/': comunicado('k2'),
      'GET /comunicacao/comunicados/k2/comentarios/': { itens: [], tem_mais: false },
      'POST /comunicacao/comunicados/k1/comentarios/': caiAntesDe(null, 9),
      'POST /comunicacao/comunicados/k2/comentarios/': caiAntesDe(null, 9),
    })
    const user = userEvent.setup()
    abrir('/feed/k1')
    const comentar = async (titulo: string) => {
      await screen.findByRole('heading', { name: titulo })
      const formulario = within(await screen.findByRole('form', { name: /coment/i }))
      const campo = formulario.getByRole('textbox')
      await user.clear(campo)
      await user.type(campo, 'Estarei lá')
      await user.click(formulario.getByRole('button'))
      expect(await screen.findByText(SEM_RESPOSTA)).toBeInTheDocument()
    }

    await comentar('Aviso k1')
    await user.click(screen.getByRole('button', { name: 'Notificações' }))
    await user.click(await screen.findByRole('button', { name: /Aviso do sino/ }))
    await comentar('Aviso k2')

    const [doPrimeiro] = chavesDe(chamadas, '/comunicacao/comunicados/k1/comentarios/')
    const [doSegundo] = chavesDe(chamadas, '/comunicacao/comunicados/k2/comentarios/')
    expect(doPrimeiro).toBeTruthy()
    expect(doSegundo).toBeTruthy()
    expect(doSegundo).not.toBe(doPrimeiro)
  })

  it('na imagem da marca, pede para escolher de novo, sem prometer que não se repete', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /marca/': MARCA_PADRAO_NEUTRA,
      'GET /marca/historico/?limite=20': { itens: [], tem_mais: false },
      'POST /marca/ativos/': caiAntesDe(null),
    })
    const user = userEvent.setup()
    abrir('/admin/marca')

    await user.upload(
      await screen.findByLabelText('Enviar Escudo'),
      new File(['png'], 'escudo.png', { type: 'image/png' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O servidor não respondeu. Escolha a imagem de novo para enviá-la.',
    )
    expect(screen.queryByText(/não se repete/)).not.toBeInTheDocument()
  })

  it('no convite que já tinha sido gerado, pede para conferir a lista', async () => {
    let tentativas = 0
    const chamadas = simularApi({
      ...COMO_ADMIN,
      'GET /acesso/convites/': [],
      'POST /acesso/convites/': () => {
        tentativas += 1
        if (tentativas === 1) throw new TypeError('Failed to fetch')
        return erro(409, 'ENVIO_JA_REGISTRADO', 'Este envio já foi registrado. Confira a lista.')
      },
    })
    const user = userEvent.setup()
    abrir('/admin/convites')
    const gerar = await screen.findByRole('button', { name: 'Gerar convite' })

    await user.click(gerar)
    expect(await screen.findByText(SEM_RESPOSTA)).toBeInTheDocument()
    await user.click(gerar)

    expect(await screen.findByText('Este envio já foi registrado. Confira a lista.')).toBeInTheDocument()
    const [primeira, segunda] = chavesDe(chamadas, '/acesso/convites/')
    expect(segunda).toBe(primeira)
    // A lista na tela pode ser a de antes do primeiro envio.
    const consultas = chamadas.filter((c) => c.metodo === 'GET' && c.caminho === '/acesso/convites/')
    expect(consultas.length).toBeGreaterThan(1)
  })
})
