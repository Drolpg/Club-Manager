const { EventEmitter } = require('node:events')

const { pedirSenha, senhaServe } = require('./senha')

function terminal() {
  const entrada = Object.assign(new EventEmitter(), {
    isTTY: true,
    setRawMode: jest.fn(),
    setEncoding: jest.fn(),
    resume: jest.fn(),
    pause: jest.fn(),
  })
  const saida = { texto: '', write: (parte) => (saida.texto += parte) }
  return { entrada, saida }
}

describe('senha digitada no terminal', () => {
  it('mostra só asteriscos e devolve o que foi digitado, com correção', async () => {
    const { entrada, saida } = terminal()
    const resposta = pedirSenha('Senha: ', entrada, saida)
    entrada.emit('data', 'ab')
    entrada.emit('data', 'x')
    entrada.emit('data', '\u007f')
    entrada.emit('data', 'c\r')
    await expect(resposta).resolves.toBe('abc')
    expect(saida.texto).toBe('Senha: ***\b \b*\n')
    expect(entrada.setRawMode.mock.calls).toEqual([[true], [false]])
    expect(entrada.listenerCount('data')).toBe(0)
  })

  it('ignora as setas e o apagar sem nada digitado', async () => {
    const { entrada, saida } = terminal()
    const resposta = pedirSenha('', entrada, saida)
    entrada.emit('data', '\b')
    entrada.emit('data', '\u001b[A')
    entrada.emit('data', 'z\n')
    await expect(resposta).resolves.toBe('z')
  })

  it('Ctrl+C desiste e devolve o terminal ao normal', async () => {
    const { entrada, saida } = terminal()
    const resposta = pedirSenha('', entrada, saida)
    entrada.emit('data', 'ab\u0003')
    await expect(resposta).rejects.toThrow('Cancelado.')
    expect(entrada.setRawMode).toHaveBeenLastCalledWith(false)
  })

  it('recusa um terminal que mostraria a senha na tela', async () => {
    const { entrada, saida } = terminal()
    entrada.isTTY = undefined
    await expect(pedirSenha('Senha: ', entrada, saida)).rejects.toThrow(/PowerShell/)
    expect(saida.texto).toBe('')
  })

  it.each([
    ['curta-demais', false],
    ['com-acentuação-longa', false],
    ['frase longa com espaços', false],
    ['frase longa sem acento', true],
  ])('para uma chave nova, %s: %s', (senha, serve) => {
    expect(senhaServe(senha)).toBe(serve)
  })
})
