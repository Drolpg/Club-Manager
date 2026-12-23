import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { comunicacao, type CategoriaDeDocumento } from '../api/comunicacao'
import { Alerta, Campo, Pagina } from '../componentes'
import { DESATIVAR_NO_CATALOGO } from '../confirmacoes'
import { mensagemDoErro } from '../mensagens'
import { Botao, Cartao, SeloDeSituacao } from '../ui'
import { useConfirmacao } from '../useConfirmacao'

// O texto geral do código `CATEGORIA_JA_EXISTE` fala de natureza (financeiro); aqui vale o da API.
function mensagem(erro: unknown): string {
  return erro instanceof ApiError && erro.code === 'CATEGORIA_JA_EXISTE' ? erro.message : mensagemDoErro(erro)
}

function Linha({
  categoria,
  aoMudar,
  aoErrar,
}: {
  categoria: CategoriaDeDocumento
  aoMudar: (nova: CategoriaDeDocumento) => void
  aoErrar: (erro: unknown) => void
}) {
  const [nome, definirNome] = useState(categoria.nome)
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  async function executar(acao: () => Promise<CategoriaDeDocumento>) {
    aoErrar(null)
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
          onClick={() => void executar(() => comunicacao.editarCategoria(categoria.id, nome))}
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
                texto: DESATIVAR_NO_CATALOGO.categoriaDeDocumento(categoria.nome),
                perigo: true,
                acao: () => executar(() => comunicacao.desativarCategoria(categoria.id)),
              })
            }
          >
            Desativar
          </Botao>
        ) : (
          <Botao
            type="button"
            tamanho="pequeno"
            onClick={() => void executar(() => comunicacao.reativarCategoria(categoria.id))}
          >
            Reativar
          </Botao>
        )}
      </div>
      {dialogo}
    </li>
  )
}

/** CA-28: só o admin mantém as categorias de documento; usada, é desativada, nunca apagada (RN-018). */
export function CategoriasDeDocumento() {
  const [categorias, definirCategorias] = useState<CategoriaDeDocumento[]>([])
  const [nova, definirNova] = useState('')
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    comunicacao
      .categorias(true)
      .then(definirCategorias)
      .catch((e: unknown) => definirErro(e))
  }, [])

  function substituir(atualizada: CategoriaDeDocumento) {
    definirCategorias(categorias.map((c) => (c.id === atualizada.id ? atualizada : c)))
  }

  async function criar(formulario: FormEvent) {
    formulario.preventDefault()
    definirErro(null)
    try {
      const criada = await comunicacao.criarCategoria(nova)
      definirCategorias([...categorias, criada])
      definirNova('')
    } catch (e) {
      definirErro(e)
    }
  }

  return (
    <Pagina titulo="Categorias de documento">
      <Cartao>
        <form aria-label="Nova categoria de documento" onSubmit={(formulario) => void criar(formulario)}>
          <Campo rotulo="Nova categoria" value={nova} aoMudar={definirNova} />
          <div>
            <Botao type="submit" variante="primario">
              Criar categoria
            </Botao>
          </div>
        </form>
      </Cartao>
      <Alerta>{erro ? mensagem(erro) : null}</Alerta>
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
