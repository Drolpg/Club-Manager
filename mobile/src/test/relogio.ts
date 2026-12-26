/** Fixa o dia do aparelho e deixa os temporizadores de verdade. */
export function fixarHoje(ano: number, mes: number, dia: number) {
  jest.useFakeTimers({
    now: new Date(ano, mes - 1, dia, 10, 30),
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  })
}
