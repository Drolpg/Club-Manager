import { describe, expect, it } from 'vitest'
import { criarGuardador } from './chaveDeEnvio'
import { ApiError } from './client'

// Uma mudança aceita faz o formulário esquecer os envios sem resposta, menos o que ainda está em curso: se
// ele cair, a nova tentativa tem de repetir a chave dele (ADR-030).

const A = ['/financeiro/chaves-pix/', 'a@example.org']

describe.each([
  ['guardando só o último', true],
  ['guardando todos', false],
])('esquecer, %s', (_nome, soOUltimo) => {
  function comGuardador() {
    const guardador = criarGuardador()
    /** Começa um envio de A que só cai quando `derrubar` é chamado. */
    const comecar = () => {
      let chave = ''
      let cair = () => {}
      const envio = guardador.enviar(
        A,
        (daVez) => {
          chave = daVez
          return new Promise<never>((_resolver, recusar) => {
            cair = () => recusar(new ApiError(0, 'NETWORK_ERROR', 'Sem conexão.'))
          })
        },
        soOUltimo,
      )
      const derrubar = async () => {
        cair()
        await expect(envio).rejects.toMatchObject({ code: 'ENVIO_SEM_RESPOSTA' })
      }
      return { chave, derrubar }
    }
    return { guardador, comecar }
  }

  it('solta o envio que ficou sem resposta', async () => {
    const { guardador, comecar } = comGuardador()
    const primeiro = comecar()
    await primeiro.derrubar()

    guardador.esquecer()

    expect(comecar().chave).not.toBe(primeiro.chave)
  })

  it('não solta o envio em curso: se ele cair, a chave se repete', async () => {
    const { guardador, comecar } = comGuardador()
    const primeiro = comecar()

    guardador.esquecer()
    const igualAoMesmoTempo = comecar()
    await primeiro.derrubar()
    await igualAoMesmoTempo.derrubar()

    expect(igualAoMesmoTempo.chave).toBe(primeiro.chave)
    expect(comecar().chave).toBe(primeiro.chave)
  })

  it('com um dos dois envios iguais ainda em curso, não solta', async () => {
    const { guardador, comecar } = comGuardador()
    const primeiro = comecar()
    const segundo = comecar()
    await primeiro.derrubar()

    guardador.esquecer()
    await segundo.derrubar()

    expect(comecar().chave).toBe(primeiro.chave)
  })
})
