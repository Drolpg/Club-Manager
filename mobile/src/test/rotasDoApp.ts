// Os endereços das telas, lidos dos arquivos de src/app pelo próprio roteador.
import { getMockContext } from 'expo-router/testing-library'

const GRUPO = /\/\([^)]*\)/g

/** Os caminhos sem os grupos, que não aparecem no endereço, separados pelo que pede sessão. */
export function caminhosDasTelas(): { comSessao: string[]; publicas: string[] } {
  const comSessao: string[] = []
  const publicas: string[] = []
  for (const arquivo of getMockContext('./src/app').keys()) {
    const rota = arquivo.replace(/^\./, '')
    if (!rota.endsWith('.tsx') || /\/(_layout|\+not-found)\.tsx$/.test(rota)) continue
    const caminho = rota.replace(/\.tsx$/, '').replace(GRUPO, '').replace(/\/index$/, '') || '/'
    const publica = rota === '/entrar.tsx' || rota.startsWith('/(acesso)/')
    ;(publica ? publicas : comSessao).push(caminho)
  }
  return { comSessao: comSessao.sort(), publicas: publicas.sort() }
}
