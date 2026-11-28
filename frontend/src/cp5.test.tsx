import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { rotuloDaAcaoFinanceira } from './mensagens'
import { ADMIN, DIRETOR, SEM_GOOGLE, simularApi } from './test/api'

const RESUMO = { 'GET /notificacoes/resumo/': { nao_lidas: 0, mais_recente_id: null } }
const BASE_ADMIN = {
  'GET /acesso/sessao/': { usuario: ADMIN },
  ...SEM_GOOGLE,
  ...RESUMO,
}
const BASE_DIRETOR = {
  'GET /acesso/sessao/': { usuario: { ...DIRETOR, tem_cargo: true } },
  'GET /permissoes/minhas/': {
    cargo: { id: 'ca-1', nome: 'Tesoureiro', ativo: true },
    setores: [],
    permissoes: [
      { codigo: 'financeiro.entradas.registrar', nome: 'Registrar entradas', origens: [] },
    ],
  },
  ...SEM_GOOGLE,
  ...RESUMO,
}

function abrir(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CP5: Telas financeiras e mensagens', () => {
  it('mapeia DEVOLUCAO_REGISTRADA para Devolução registrada em mensagens.ts', () => {
    expect(rotuloDaAcaoFinanceira('DEVOLUCAO_REGISTRADA')).toBe('Devolução registrada')
  })

  it('aplica variantes aprovadas e Confirmar dinâmico em AcoesDaCobranca', async () => {
    simularApi({
      ...BASE_ADMIN,
      'GET /financeiro/cobrancas/c-1/': {
        id: 'c-1',
        descricao: 'Mensalidade novembro',
        devedor: { id: 'u-1', nome: 'Bia Diretora' },
        categoria_id: 'cat-1',
        categoria_nome: 'Mensalidade',
        valor: '150.00',
        vencimento: '2026-11-30',
        situacao: 'EM_ABERTO',
        limite_de_inadimplencia: 30,
        pix_chave: 'clube@exemplo.com',
        pix_nome_recebedor: 'Clube',
        pix_cidade: 'São Paulo',
        pix_copia_e_cola: '000201',
        qrcode_svg: '<svg viewBox="0 0 1 1"></svg>',
        pagamentos: [],
        questionamentos: [],
        convocacao: null,
        renegociacao: null,
        estorno: null,
        acoes: [
          'registrar_pagamento',
          'validar_pagamento',
          'rejeitar_pagamento',
          'cancelar',
          'estornar',
          'questionar',
          'isentar',
          'renegociar',
        ],
      },
      'GET /financeiro/cobrancas/c-1/historico/': [],
      'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.pagamento.validar': [],
      'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.cobranca.cancelar': [],
    })
    const user = userEvent.setup()

    abrir('/cobrancas/c-1')

    expect(await screen.findByRole('button', { name: 'Registrar pagamento' })).toHaveClass(
      'ds-botao--primario',
    )
    expect(screen.getByRole('button', { name: 'Validar pagamento' })).toHaveClass('ds-botao--primario')
    expect(screen.getByRole('button', { name: 'Rejeitar pagamento' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Estornar' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Questionar' })).toHaveClass('ds-botao--secundario')
    expect(screen.getByRole('button', { name: 'Isentar' })).toHaveClass('ds-botao--secundario')
    expect(screen.getByRole('button', { name: 'Renegociar' })).toHaveClass('ds-botao--secundario')

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    const formCancelar = screen.getByRole('form', { name: 'Cancelar' })
    expect(within(formCancelar).getByRole('button', { name: 'Confirmar' })).toHaveClass('ds-botao--perigo')
    expect(within(formCancelar).getByRole('button', { name: 'Fechar' })).toHaveClass('ds-botao--secundario')

    await user.click(screen.getByRole('button', { name: 'Validar pagamento' }))
    const formValidar = screen.getByRole('form', { name: 'Validar pagamento' })
    expect(within(formValidar).getByRole('button', { name: 'Confirmar' })).toHaveClass('ds-botao--primario')
  })

  it('aplica variantes aprovadas em Entradas.tsx', async () => {
    simularApi({
      ...BASE_DIRETOR,
      'GET /financeiro/categorias/?natureza=ENTRADA': [],
      'GET /financeiro/entradas/resumo/': { total: '500.00', quantidade: 1 },
      'GET /financeiro/entradas/?limite=20': {
        itens: [
          {
            id: 'en-1',
            tipo: 'AVULSA',
            categoria_id: 'cat-1',
            categoria_nome: 'Patrocínio',
            valor: '500.00',
            data: '2026-11-10',
            origem: 'Empresa Alpha',
            evidencia_texto: 'Pix recebido',
            situacao: 'EM_VALIDACAO',
            comprovante_disponivel: false,
            comprovante_nome: null,
            registrada_por: { id: 'u-2', nome: 'Ana' },
            registrada_em: '2026-11-10T10:00:00-03:00',
            decidido_por: null,
            decidido_em: null,
            motivo_texto: '',
            saida_id: null,
            estorno: null,
            acoes: ['validar', 'rejeitar', 'estornar'],
          },
        ],
        tem_mais: false,
      },
      'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.entrada.rejeitar': [],
    })
    const user = userEvent.setup()

    abrir('/entradas')

    expect(await screen.findByRole('button', { name: 'Validar' })).toHaveClass('ds-botao--primario')
    expect(screen.getByRole('button', { name: 'Rejeitar' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Estornar' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Registrar entrada' })).toHaveClass('ds-botao--primario')

    await user.click(screen.getByRole('button', { name: 'Rejeitar' }))
    const form = screen.getByRole('form', { name: 'Rejeitar entrada' })
    expect(within(form).getByRole('button', { name: 'Confirmar' })).toHaveClass('ds-botao--perigo')
    expect(within(form).getByRole('button', { name: 'Fechar' })).toHaveClass('ds-botao--secundario')
  })

  it('aplica variantes aprovadas em DetalheDaSaida.tsx', async () => {
    simularApi({
      ...BASE_ADMIN,
      'GET /financeiro/saidas/sa-1/': {
        id: 'sa-1',
        solicitacao_id: 'sol-1',
        descricao: 'Compra de bolas',
        categoria_id: 'cat-s',
        categoria_nome: 'Material',
        setor_id: 'set-1',
        setor_nome: 'Esporte',
        solicitante: { id: ADMIN.id, nome: ADMIN.nome },
        situacao: 'AGUARDANDO_ENVIO',
        em_atraso: false,
        valor_aprovado_total: '400.00',
        total_enviado: '0.00',
        total_gasto: '0.00',
        total_devolvido_validado: '0.00',
        valor_nao_reembolsado: '0.00',
        cotacao: null,
        envios: [],
        prestacoes: [],
        devolucoes: [],
        complementos: [],
        estorno: null,
        acoes: [
          'enviar_recurso',
          'prestar_contas',
          'devolver_prestacao',
          'devolver_sobra',
          'pedir_complemento',
          'liquidar',
          'estornar',
        ],
      },
      'GET /financeiro/saidas/sa-1/historico/': [],
      'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.estorno': [],
    })
    const user = userEvent.setup()

    abrir('/saidas/sa-1')

    expect(await screen.findByRole('button', { name: 'Prestar contas' })).toHaveClass('ds-botao--primario')
    expect(screen.getByRole('button', { name: 'Liquidar' })).toHaveClass('ds-botao--primario')
    expect(screen.getByRole('button', { name: 'Devolver prestação' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Estornar' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Cancelar solicitação' })).toHaveClass('ds-botao--perigo')
    expect(screen.getByRole('button', { name: 'Enviar recurso' })).toHaveClass('ds-botao--secundario')
    expect(screen.getByRole('button', { name: 'Devolver sobra' })).toHaveClass('ds-botao--secundario')
    expect(screen.getByRole('button', { name: 'Pedir complemento' })).toHaveClass('ds-botao--secundario')

    await user.click(screen.getByRole('button', { name: 'Estornar' }))
    const formEstornar = screen.getByRole('form', { name: 'Estornar' })
    expect(within(formEstornar).getByRole('button', { name: 'Confirmar' })).toHaveClass('ds-botao--perigo')

    await user.click(screen.getByRole('button', { name: 'Prestar contas' }))
    const formPrestar = screen.getByRole('form', { name: 'Prestar contas' })
    expect(within(formPrestar).getByRole('button', { name: 'Confirmar' })).toHaveClass('ds-botao--primario')
  })

  it('usa CartaoMetrica, Tabela responsiva com data-label e BarraDeFiltros em Saidas.tsx', async () => {
    simularApi({
      ...BASE_ADMIN,
      'GET /financeiro/caixa/': {
        total_entradas_validadas: '2000.00',
        total_saidas_liquidadas: '500.00',
        total_comprometido: '300.00',
      },
      'GET /financeiro/referencias-gastos/': {
        categorias_saida: [],
        setores: [],
        diretores_ativos: [],
        aprovadores_gastos: [],
      },
      'GET /financeiro/saidas/?limite=20': {
        itens: [
          {
            id: 'sa-2',
            descricao: 'Redes do campo',
            situacao: 'AGUARDANDO_PRESTACAO',
            solicitante: { id: 'u-1', nome: 'Bia Diretora' },
            categoria_nome: 'Material',
            setor_nome: 'Campo',
            valor_aprovado_total: '350.00',
            total_enviado: '350.00',
            em_atraso: false,
          },
        ],
        tem_mais: false,
      },
      'GET /financeiro/estornos/?limite=20': { itens: [], tem_mais: false },
    })

    abrir('/saidas')

    const caixa = await screen.findByRole('region', { name: 'Visão do caixa' })
    expect(caixa.querySelectorAll('.ds-metrica').length).toBe(3)
    expect(screen.getByRole('form', { name: 'Filtrar saídas' })).toBeInTheDocument()
    const celula = await screen.findByRole('cell', { name: 'Redes do campo' })
    expect(celula).toHaveAttribute('data-label', 'Descrição')
    expect(celula).toHaveAttribute('data-principal', 'true')
  })
})
