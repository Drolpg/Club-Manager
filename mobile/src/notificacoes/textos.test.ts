import { TEXTOS } from '@/textos'

// Os literais esperados ficam escritos aqui. Conferi-los contra o catálogo da especificação é parte da
// revisão.
describe('textos das notificações', () => {
  it.each([
    ['canalPedemAcao', 'Pedem sua ação'],
    ['canalInformativos', 'Informativos'],
    ['abaNotificacoes', 'Notificações'],
    ['caixaTitulo', 'Notificações'],
    ['marcarTodasComoLidas', 'Marcar todas como lidas'],
    ['seloNova', 'Nova'],
    ['carregarMais', 'Carregar mais'],
    ['caixaVazia', 'Nenhuma notificação.'],
    ['notificacaoTitulo', 'Notificação'],
    ['itemAindaNaoAbreNoApp', 'Este item ainda não abre no app.'],
    ['voltar', 'Voltar'],
    ['cartaoPermissaoTitulo', 'Ative as notificações'],
    ['cartaoPermissaoTexto', 'Saiba na hora quando algo pede a sua ação.'],
    ['ativar', 'Ativar'],
    ['agoraNao', 'Agora não'],
    ['secaoNotificacoes', 'Notificações'],
    ['pushNoCelular', 'Push no celular'],
    ['pushNoCelularAjuda', 'Vale para todos os seus aparelhos. A notificação continua na caixa.'],
    ['emailInformativos', 'E-mail de avisos informativos'],
    ['emailInformativosAjuda', 'Os avisos que pedem a sua ação sempre chegam por e-mail.'],
    ['notificacoesBloqueadas', 'As notificações estão bloqueadas neste aparelho.'],
    ['permitirNotificacoes', 'Permitir notificações'],
    ['abrirConfiguracoes', 'Abrir configurações'],
    ['pushIndisponivel', 'O push não está disponível nesta versão do app.'],
  ] as const)('%s tem o texto do catálogo', (chave, texto) => {
    expect(TEXTOS[chave]).toBe(texto)
  })

  it('o leitor de tela lê o número de não lidas da aba', () => {
    expect(TEXTOS.naoLidas(3)).toBe('Notificações, 3 não lidas')
  })
})
