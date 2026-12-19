import { ErroDaApi } from '@/api/erros'
import { mensagemDoErro, TEXTOS } from '@/textos'

const textos = TEXTOS.relatorios

describe('textos dos relatórios (RF-168, RNF-21)', () => {
  it('pedir relatório', () => {
    expect([textos.titulo, textos.pedirRelatorio, textos.relatorio, textos.formato]).toEqual([
      'Relatórios',
      'Pedir relatório',
      'Relatório',
      'Formato',
    ])
    expect([textos.mes, textos.de, textos.ate]).toEqual([
      'Mês (mm/aaaa)',
      'De (dd/mm/aaaa)',
      'Até (dd/mm/aaaa)',
    ])
    expect([textos.doMes, textos.ateOMes, textos.soPendentes]).toEqual([
      'Do mês (mm/aaaa)',
      'Até o mês (mm/aaaa)',
      'Só pendentes',
    ])
    expect(textos.prazoDoArquivo).toBe('O arquivo fica disponível por 7 dias depois de pronto.')
    expect(textos.pedir).toBe('Pedir')
    expect(textos.pedidoNaFila).toBe('Pedido na fila. Você recebe um aviso quando o arquivo ficar pronto.')
    expect(textos.formaDesconhecida).toBe('Este relatório ainda não pode ser pedido pelo app.')
  })

  it('meus relatórios', () => {
    expect([textos.meusRelatorios, textos.pedidoDoAviso]).toEqual(['Meus relatórios', 'Pedido do aviso'])
    expect(textos.situacoes).toEqual({
      NA_FILA: 'Na fila',
      GERANDO: 'Gerando',
      PRONTO: 'Pronto',
      FALHOU: 'Falhou',
      EXPIRADO: 'Expirado',
    })
    expect(textos.periodo('01/11/2026', '30/11/2026')).toBe('01/11/2026 a 30/11/2026')
    expect(textos.comSoPendentes('a')).toBe('a, só pendentes')
    expect(textos.pedidoEm('10/12/2026', '14:05')).toBe('Pedido em 10/12/2026 14:05')
    expect(textos.disponivelAte('17/12/2026', '14:06')).toBe('Disponível até 17/12/2026 14:06')
    expect(textos.indisponivel).toBe('O arquivo deste relatório não está disponível.')
    expect([textos.abrir, textos.pedirDeNovo]).toEqual(['Abrir', 'Pedir de novo'])
    expect(textos.nenhum).toBe('Você ainda não pediu nenhum relatório.')
    expect(textos.semRede).toBe('Os relatórios aparecem quando a conexão voltar.')
  })

  it('a pergunta antes de abrir os próprios dados', () => {
    expect(textos.abrirMeusDadosTitulo).toBe('Abrir Meus dados?')
    expect(textos.abrirMeusDadosTexto).toBe(
      'O arquivo tem os seus dados pessoais e as suas cobranças. O aplicativo que abrir o arquivo pode ' +
        'guardar uma cópia, que o Club Manager não apaga.',
    )
  })

  it('os códigos da API', () => {
    expect(mensagemDoErro(new ErroDaApi(409, 'PEDIDOS_EM_ANDAMENTO', 'x'))).toBe(
      'Você já tem três relatórios na fila ou sendo gerados. Espere um terminar para pedir outro.',
    )
    expect(mensagemDoErro(new ErroDaApi(409, 'RELATORIO_NAO_DISPONIVEL', 'x'))).toBe(
      'O arquivo deste relatório não está disponível. Peça de novo.',
    )
  })
})
