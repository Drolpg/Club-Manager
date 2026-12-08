import { TEXTOS } from '@/textos'

// Os literais esperados ficam escritos aqui. Conferi-los contra o catálogo da especificação é parte da
// revisão.
describe('textos do acesso pelo app', () => {
  it.each([
    ['tenhoUmConvite', 'Tenho um convite ou um link'],
    ['abrirLinkTitulo', 'Abrir um link'],
    ['abrirLinkAjuda', 'Recebeu um convite ou um e-mail do Club Manager? Copie o link e cole aqui.'],
    ['campoLink', 'Link'],
    ['continuar', 'Continuar'],
    ['linkNaoReconhecido', 'Não reconhecemos este link. Cole o link inteiro do convite ou do e-mail.'],
    ['cadastroTitulo', 'Cadastro'],
    ['verificacaoTitulo', 'Verificação'],
    ['novaSenhaTitulo', 'Nova senha'],
  ] as const)('%s tem o texto do catálogo', (chave, texto) => {
    expect(TEXTOS[chave]).toBe(texto)
  })
})
