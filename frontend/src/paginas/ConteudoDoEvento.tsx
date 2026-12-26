import { Link } from 'react-router'
import type { ConteudoDeEvento } from '../api/eventos'
import { dataEHora } from '../formatos'
import { ListaDeDetalhes } from '../ui'

/** O evento como estava nesta versão do pedido, para quem decide. Sempre como texto. */
export function ConteudoDoEvento({ conteudo }: { conteudo: ConteudoDeEvento }) {
  return (
    <div className="pilha">
      <ListaDeDetalhes
        itens={[
          { rotulo: 'Título', valor: conteudo.titulo },
          { rotulo: 'Descrição', valor: conteudo.descricao, oculto: !conteudo.descricao },
          { rotulo: 'Data e hora', valor: dataEHora.format(new Date(conteudo.inicio)) },
          { rotulo: 'Local', valor: conteudo.local },
          { rotulo: 'Categoria', valor: conteudo.categoria_nome },
          { rotulo: 'Custo', valor: conteudo.envolve_custo ? 'Envolve custo' : 'Sem custo' },
        ]}
      />
      <p>
        <Link to={`/eventos/${conteudo.evento_id}`}>Abrir o evento</Link>
      </p>
    </div>
  )
}
