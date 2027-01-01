import { expect, it } from 'vitest'

const FONTES = import.meta.glob<string>(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}', '!./test/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

// Com um espaço comum antes do ponto, a linha pode quebrar ali e a de baixo começar por ele: o espaço é o que
// não quebra. O título da aba do navegador não tem linhas.
it('o " · " fica preso ao que vem antes dele', () => {
  const soltos = Object.entries(FONTES).flatMap(([arquivo, texto]) =>
    texto
      .split('\n')
      .filter((linha) => / ·/.test(linha) && !linha.includes('document.title'))
      .map((linha) => `${arquivo}: ${linha.trim()}`),
  )
  expect(soltos).toEqual([])
})
