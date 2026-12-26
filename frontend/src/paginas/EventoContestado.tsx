import { useEffect, useState } from 'react'
import { eventos } from '../api/eventos'
import { Alerta } from '../componentes'
import { LinkBotao } from '../ui'

/** O caminho de volta do evento contestado: corrigir e salvar é o que o reenvia. */
export function CorrigirEvento({ eventoId }: { eventoId: string }) {
  return (
    <div className="grupo-opcoes">
      <Alerta variante="aviso">
        O evento foi contestado. Corrija o que o aprovador pediu e salve: ele volta para a análise.
      </Alerta>
      <LinkBotao to={`/eventos/${eventoId}/editar`} variante="primario">
        Corrigir e reenviar o evento
      </LinkBotao>
    </div>
  )
}

/** Na solicitação, só para quem a API deixa editar o evento. */
export function EventoContestado({ eventoId }: { eventoId: string }) {
  const [podeEditar, definirPodeEditar] = useState(false)

  useEffect(() => {
    let vivo = true
    eventos
      .detalhe(eventoId)
      .then((evento) => vivo && definirPodeEditar(evento.acoes.includes('editar')))
      // Sem resposta, fica o link "Abrir o evento", que está no conteúdo da solicitação.
      .catch(() => undefined)
    return () => {
      vivo = false
    }
  }, [eventoId])

  return podeEditar ? <CorrigirEvento eventoId={eventoId} /> : null
}
