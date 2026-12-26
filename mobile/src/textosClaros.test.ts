// Os textos dizem o que fazer, sem jargão e sem supor o gênero de quem lê.
import { ErroDaApi } from '@/api/erros'
import { mensagemDoErro, TEXTOS } from '@/textos'

const mensagem = (codigo: string) => mensagemDoErro(new ErroDaApi(422, codigo, 'x'))

it('o que não existe e a chave Pix que falta dizem o que fazer', () => {
  expect(mensagem('NOT_FOUND')).toBe('Não encontrado. Volte e abra o item pela lista, ou confira o link.')
  expect(mensagem('CHAVE_PIX_PADRAO_NAO_CONFIGURADA')).toBe(
    'Falta marcar a chave Pix padrão do clube, em “Mais”, “Chaves Pix”. Se essa opção não aparece para ' +
      'você, peça ao administrador do clube.',
  )
})

it('uma parcela fica no singular', () => {
  expect(TEXTOS.valorAcordado('R$ 100,00', 1)).toBe('Valor acordado: R$ 100,00 em 1 parcela')
  expect(TEXTOS.valorAcordado('R$ 100,00', 2)).toBe('Valor acordado: R$ 100,00 em 2 parcelas')
})

it('quem tem cadastro é usuário, e não conta', () => {
  expect(TEXTOS.reenvioFeito).toBe(
    'Se este usuário ainda precisa verificar o e-mail, enviamos outro link para o endereço cadastrado.',
  )
  expect(TEXTOS.recuperacaoFeita).toBe(
    'Se houver um usuário com esse e-mail, enviamos as instruções para redefinir a senha.',
  )
  expect(mensagem('CONTA_JA_EXISTE')).toBe('Já existe um usuário com este e-mail. Entre com ele.')
})

it('as permissões não falam em pedido nem supõem o gênero da pessoa', () => {
  const { permissoes } = TEXTOS
  expect([
    permissoes.confirmarRevogar('Ver saídas'),
    permissoes.confirmarRevogarAcessoTotal('Ana'),
    permissoes.confirmarClassificar('Ana'),
    permissoes.confirmarTirarCargo('Ana'),
    permissoes.origens.INDIVIDUAL?.(''),
  ]).toEqual([
    'Quem só tinha "Ver saídas" por esta concessão deixa de poder a partir de agora.',
    'Ana perde agora as permissões vindas do acesso total e recebe uma notificação.',
    'A classificação de Ana passa a valer agora, e a pessoa recebe uma notificação.',
    'Ana fica sem cargo e sem setores, volta ao dashboard básico e recebe uma notificação.',
    'por concessão individual',
  ])
})

it('o contraste e a evidência são ditos em palavras comuns', () => {
  expect(TEXTOS.marca.avisosDeContraste).toBe('Cores ajustadas para o texto ficar fácil de ler:')
  expect(TEXTOS.dicaDaEvidencia).toBe('Sem comprovante, explique aqui de onde veio o dinheiro.')
})
