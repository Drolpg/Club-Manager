import { useState } from 'react'

import { TEXTOS } from '@/textos'

import { Botao } from './Botao'

const PARTE = 30

interface Props<Opcao> {
  opcoes: readonly Opcao[]
  escolhida: (opcao: Opcao) => boolean
  desenhar: (opcao: Opcao) => React.JSX.Element
}

// As opções de uma escolha dentro de um formulário ou painel. Ali não cabe uma lista virtualizada, que não
// funciona dentro de outra rolagem: as muitas vêm em partes, e o que está escolhido aparece sempre. Quem tem
// busca dá a ela a chave deste componente, para cada busca recomeçar da primeira parte.
export function OpcoesEmPartes<Opcao>({ opcoes, escolhida, desenhar }: Props<Opcao>) {
  const [limite, definirLimite] = useState(PARTE)
  const visiveis = opcoes.filter((opcao, indice) => indice < limite || escolhida(opcao))
  const faltam = opcoes.length - visiveis.length
  return (
    <>
      {visiveis.map(desenhar)}
      {faltam > 0 && (
        <Botao
          rotulo={TEXTOS.mostrarMais(faltam)}
          variante="secundario"
          aoTocar={() => definirLimite(limite + PARTE)}
        />
      )}
    </>
  )
}
