import { LinhasDoHistorico } from '@/financeiro/ListaDeHistorico'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Cartao, Texto } from '@/ui'

import type { RegistroDoHistorico } from './consultas'
import { textoDaAcaoNoHistorico } from './rotulos'

interface Props {
  registros: RegistroDoHistorico[] | undefined
  erro: unknown
  aoTentar: () => void
}

// Uma falha só do histórico não esconde o pedido.
export function Historico({ registros, erro, aoTentar }: Props) {
  const conectado = useConectado()
  if (!registros && !erro) return null
  return (
    <Cartao testID="historico">
      <Texto variante="subtitulo" accessibilityRole="header">
        {TEXTOS.historicoTitulo}
      </Texto>
      {registros ? (
        <LinhasDoHistorico registros={registros} textoDaAcao={textoDaAcaoNoHistorico} />
      ) : (
        <>
          <Texto variante="erro">{mensagemDoErro(erro)}</Texto>
          <Botao
            rotulo={TEXTOS.tentarDeNovo}
            variante="secundario"
            aoTocar={aoTentar}
            desabilitado={!conectado}
          />
        </>
      )}
    </Cartao>
  )
}
