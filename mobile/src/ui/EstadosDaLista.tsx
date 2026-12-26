import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'

import { Botao } from './Botao'
import { Cartao } from './Cartao'
import { Esqueleto } from './Esqueleto'
import { Texto } from './Texto'

// O que uma lista mostra enquanto não recebeu nada. Sem rede, o pedido espera: dizer "Carregando" enganaria.
export function ListaCarregando() {
  if (useConectado()) return <Esqueleto />
  return <ListaVazia texto={TEXTOS.listaSemRede} />
}

/** `orientacao` diz o que fazer com a lista vazia. */
export function ListaVazia({ texto, orientacao }: { texto: string; orientacao?: string | undefined }) {
  return (
    <Cartao>
      <Texto>{texto}</Texto>
      {orientacao && <Texto variante="suave">{orientacao}</Texto>}
    </Cartao>
  )
}

export function FalhaDaLista({ mensagem, aoTentar }: { mensagem: string; aoTentar: () => void }) {
  const conectado = useConectado()
  return (
    <Cartao>
      <Texto variante="erro">{mensagem}</Texto>
      <Botao
        rotulo={TEXTOS.tentarDeNovo}
        variante="secundario"
        aoTocar={aoTentar}
        desabilitado={!conectado}
      />
    </Cartao>
  )
}
