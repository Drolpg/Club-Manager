import { ErroDaApi } from '@/api/erros'
import { mensagemDoErro, TEXTOS } from '@/textos'

import { textoDaAcaoDaSaida } from './rotulos'

describe('textos do formulário do gasto (RF-165, RF-163, RF-035)', () => {
  it.each([
    ['COMPLEMENTO_JA_EM_ANDAMENTO', 'Já existe um complemento em andamento, ou aprovado à espera de envio, nesta saída.'],
    ['NAO_HA_EXCESSO_PARA_COMPLEMENTO', 'Só é possível pedir complemento quando o gasto supera o enviado.'],
  ])('traduz o código %s com o mesmo texto do site', (codigo, esperado) => {
    expect(mensagemDoErro(new ErroDaApi(422, codigo, 'mensagem crua'))).toBe(esperado)
  })

  it.each(['APROVADOR_NAO_INDICADO', 'NAO_ESTA_CONTESTADA_NEM_RETIRADA', 'NAO_PODE_EDITAR'])(
    'sem texto no site, %s mostra a mensagem da API',
    (codigo) => {
      expect(mensagemDoErro(new ErroDaApi(422, codigo, 'Mensagem da API.'))).toBe('Mensagem da API.')
    },
  )

  it('tem os textos fixos do catálogo', () => {
    expect([
      TEXTOS.pedirGasto,
      TEXTOS.campoDescricaoGeral,
      TEXTOS.campoCategoriaDeSaida,
      TEXTOS.campoSetor,
      TEXTOS.itensDoGasto,
      TEXTOS.adicionarItem,
      TEXTOS.campoCotacaoOpcional,
      TEXTOS.campoAprovadorIndicado,
      TEXTOS.escolhaQuemDecide,
      TEXTOS.ninguemParaIndicar,
      TEXTOS.enviarSolicitacao,
      TEXTOS.campoDescricaoDoComplemento,
      TEXTOS.complementoSolicitado,
      TEXTOS.campoJustificativaOpcional,
      TEXTOS.confiraOsItens,
    ]).toEqual([
      'Pedir gasto',
      'Descrição geral',
      'Categoria de saída',
      'Setor',
      'Itens do gasto',
      'Adicionar item',
      'Cotação (opcional)',
      'Aprovador indicado',
      'Escolha quem vai decidir este pedido.',
      'Ninguém disponível para indicar.',
      'Enviar solicitação',
      'Descrição do complemento (opcional)',
      'Complemento solicitado.',
      'Justificativa (opcional)',
      'Confira os itens.',
    ])
  })

  it('monta os textos com número e nome', () => {
    expect(TEXTOS.descricaoDoItem(2)).toBe('Descrição do item 2')
    expect(TEXTOS.valorDoItem(2)).toBe('Valor do item 2 (R$)')
    expect(TEXTOS.removerItem(2)).toBe('Remover item 2')
    expect(TEXTOS.cotacaoEscolhida('orcamento.pdf')).toBe('Cotação escolhida: orcamento.pdf')
    expect(TEXTOS.cotacaoMantida('orcamento.pdf')).toBe('Cotação mantida: orcamento.pdf')
  })

  it('o texto que levava o complemento ao site sai do catálogo', () => {
    expect('complementoNoSite' in TEXTOS).toBe(false)
  })

  it('rotula as ações novas da saída e da solicitação', () => {
    expect(textoDaAcaoDaSaida('pedir_complemento')).toBe('Pedir complemento')
    expect(TEXTOS.acoesDaVersaoDoGasto).toEqual({ reenviar: 'Reenviar', editar: 'Editar' })
  })
})
