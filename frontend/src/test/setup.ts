import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

// O padrão de 1 segundo estoura quando a máquina está ocupada (por exemplo, no CI ou com outra suíte rodando).
configure({ asyncUtilTimeout: 5000 })

// O navegador que já abriu o site tem o cookie CSRF; sem ele, a escrita espera a consulta da sessão.
beforeEach(() => {
  document.cookie = 'csrftoken=de-teste; path=/'
})

afterEach(() => {
  cleanup()
})
