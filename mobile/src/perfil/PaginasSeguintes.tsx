import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

// O fim de uma seção em páginas: "Carregar mais" ou, se a página falhou, o erro e "Tentar de novo" (RF-171).
export function PaginasSeguintes({
  rotulo,
  temMais,
  erro,
  carregando,
  aoCarregar,
}: {
  rotulo: string
  temMais: boolean
  erro: unknown
  carregando: boolean
  aoCarregar: () => void
}) {
  const conectado = useConectado()
  if (!temMais) return null
  return (
    <>
      {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
      <Botao
        rotulo={erro !== null ? TEXTOS.tentarDeNovo : rotulo}
        variante="secundario"
        aoTocar={aoCarregar}
        desabilitado={!conectado || carregando}
      />
    </>
  )
}
