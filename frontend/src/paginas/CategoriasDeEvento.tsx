import { useEffect, useState, type FormEvent } from 'react'
import { eventos, type CategoriaDeEvento } from '../api/eventos'
import { Alerta, Campo, Pagina } from '../componentes'
import { DESATIVAR_NO_CATALOGO } from '../confirmacoes'
import { mensagemDoErro } from '../mensagens'
import { Botao, Cartao, SeloDeSituacao } from '../ui'
import { useConfirmacao } from '../useConfirmacao'

function Linha({
  categoria,
  aoMudar,
  aoErrar,
}: {
  categoria: CategoriaDeEvento
  aoMudar: (nova: CategoriaDeEvento) => void
  aoErrar: (erro: unknown) => void
}) {
  const [nome, definirNome] = useState(categoria.nome)
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  async function executar(acao: () => Promise<CategoriaDeEvento>) {
    try {
      aoMudar(await acao())
    } catch (e) {
      aoErrar(e)
    }
  }

  return (
    <li aria-label={categoria.nome} className="lista-item-linha">
      <div className="grupo-opcoes">
        <Campo rotulo={`Nome de ${categoria.nome}`} value={nome} aoMudar={definirNome} />
        {!categoria.ativa && <SeloDeSituacao tom="neutro">Inativa</SeloDeSituacao>}
      </div>
      <div className="grupo-opcoes">
        <Botao
          type="button"
          tamanho="pequeno"
          onClick={() => void executar(() => eventos.editarCategoria(categoria.id, nome))}
        >
          Renomear
        </Botao>
        {categoria.ativa ? (
          <Botao
            type="button"
            variante="perigo"
            tamanho="pequeno"
            onClick={() =>
              pedirConfirmacao({
                rotulo: 'Desativar',
                texto: DESATIVAR_NO_CATALOGO.categoriaDeEvento(categoria.nome),
                perigo: true,
                acao: () => executar(() => eventos.desativarCategoria(categoria.id)),
              })
            }
          >
            Desativar
          </Botao>
        ) : (
          <Botao
            type="button"
            tamanho="pequeno"
            onClick={() => void executar(() => eventos.reativarCategoria(categoria.id))}
          >
            Reativar
          </Botao>
        )}
      </div>
      {dialogo}
    </li>
  )
}

/** CA-01: só o admin mantém as categorias de evento; usada, é desativada, nunca apagada (RN-018). */
export function CategoriasDeEvento() {
  const [categorias, definirCategorias] = useState<CategoriaDeEvento[]>([])
  const [nova, definirNova] = useState('')
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    eventos
      .categorias(true)
      .then(definirCategorias)
      .catch((e: unknown) => definirErro(e))
  }, [])

  function substituir(atualizada: CategoriaDeEvento) {
    definirCategorias(categorias.map((c) => (c.id === atualizada.id ? atualizada : c)))
  }

  async function criar(formulario: FormEvent) {
    formulario.preventDefault()
    definirErro(null)
    try {
      const criada = await eventos.criarCategoria(nova)
      definirCategorias([...categorias, criada])
      definirNova('')
    } catch (e) {
      definirErro(e)
    }
  }

  return (
    <Pagina titulo="Categorias de evento">
      <Cartao>
        <form aria-label="Nova categoria de evento" onSubmit={(formulario) => void criar(formulario)}>
          <Campo rotulo="Nova categoria" value={nova} aoMudar={definirNova} />
          <div>
            <Botao type="submit" variante="primario">
              Criar categoria
            </Botao>
          </div>
        </form>
      </Cartao>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      <Cartao>
        <ul className="lista-limpa">
          {categorias.map((categoria) => (
            <Linha
              key={categoria.id}
              categoria={categoria}
              aoMudar={substituir}
              aoErrar={definirErro}
            />
          ))}
        </ul>
      </Cartao>
    </Pagina>
  )
}
