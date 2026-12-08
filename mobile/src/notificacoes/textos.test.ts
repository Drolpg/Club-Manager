import { TEXTOS } from '@/textos'

// Os literais esperados ficam escritos aqui. Conferi-los contra o catálogo da especificação é parte da
// revisão.
describe('textos das notificações', () => {
  it.each([
    ['canalPedemAcao', 'Pedem sua ação'],
    ['canalInformativos', 'Informativos'],
  ] as const)('%s tem o texto do catálogo', (chave, texto) => {
    expect(TEXTOS[chave]).toBe(texto)
  })
})
