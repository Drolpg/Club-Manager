import { useEffect, useId, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { comunicacao, type CategoriaDeDocumento } from '../api/comunicacao'
import { Alerta, Campo, FalhaComNovaTentativa, Pagina } from '../componentes'
import { DESATIVAR_NO_CATALOGO } from '../confirmacoes'
import { mensagemDoErro, mensagemDosErros } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { Botao, Cartao, SeloDeSituacao } from '../ui'
import { useConfirmacao } from '../useConfirmacao'
import { useErroDaLista } from '../useErroDaLista'
import { useOrdemDasRespostas } from '../useOrdemDasRespostas'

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
  const pedir = useOrdemDasRespostas()
  const protecao = useProtecao()
  const formulario = useId()

  async function executar(acao: () => Promise<CategoriaDeDocumento>) {
    aoErrar(null)
    const ehAtual = pedir()
    try {
      const nova = await acao()
      if (ehAtual()) aoMudar(nova)
    } catch (e) {
      aoErrar(e)
    }
  }

  function renomear(evento: FormEvent) {
    evento.preventDefault()
    void executar(async () => {
      const nova = await comunicacao.editarCategoria(categoria.id, nome)
      protecao.terminou()
      return nova
    })
  }

  return (
    <li aria-label={categoria.nome} className="lista-item-linha">
      <form id={formulario} className="grupo-opcoes" onSubmit={renomear} onChange={protecao.aoPreencher}>
        <Campo rotulo={`Nome de ${categoria.nome}`} value={nome} aoMudar={definirNome} />
        {!categoria.ativa && <SeloDeSituacao tom="neutro">Inativa</SeloDeSituacao>}
      </form>
      <div className="grupo-opcoes">
        <Botao type="submit" form={formulario} tamanho="pequeno">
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

/** Só o admin mantém as categorias de documento; usada, é desativada, nunca apagada (RN-018). */
export function CategoriasDeDocumento() {
  const [categorias, definirCategorias] = useState<CategoriaDeDocumento[]>([])
  const [nova, definirNova] = useState('')
  const protecao = useProtecao()
  const [erro, definirErro] = useState<unknown>(null)
  const { erro: erroDaCarga, definirErro: definirErroDaCarga, tentativa, tentarDeNovo } = useErroDaLista()

  useEffect(() => {
    comunicacao
      .categorias(true)
      .then((lista) =>
        // O que já está na tela veio de uma ação, depois de a lista ser pedida: é mais novo que ela.
        definirCategorias((atuais) => [
          ...lista.filter((c) => !atuais.some((atual) => atual.id === c.id)),
          ...atuais,
        ]),
      )
      .catch(definirErroDaCarga)
  }, [tentativa, definirErroDaCarga])

  function substituir(atualizada: CategoriaDeDocumento) {
    definirCategorias((atuais) => atuais.map((c) => (c.id === atualizada.id ? atualizada : c)))
  }

  async function criar(formulario: FormEvent) {
    formulario.preventDefault()
    definirErro(null)
    try {
      const criada = await comunicacao.criarCategoria(nova)
      definirCategorias((atuais) => [...atuais.filter((c) => c.id !== criada.id), criada])
      definirNova('')
      protecao.terminou()
    } catch (e) {
      definirErro(e)
    }
  }

  return (
    <Pagina titulo="Categorias de documento">
      <Cartao titulo="Nova categoria de documento">
        <form
          aria-label="Nova categoria de documento"
          onSubmit={(formulario) => void criar(formulario)}
          onChange={protecao.aoPreencher}
        >
          <Campo rotulo="Nova categoria" value={nova} aoMudar={definirNova} />
          <div>
            <Botao type="submit" variante="primario">
              Criar categoria
            </Botao>
          </div>
        </form>
      </Cartao>
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erroDaCarga)}</FalhaComNovaTentativa>
      <Alerta>{erro ? mensagem(erro) : null}</Alerta>
      <Cartao titulo="Categorias cadastradas">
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
