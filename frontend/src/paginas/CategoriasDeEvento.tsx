import { useEffect, useId, useState, type FormEvent } from 'react'
import { eventos, type CategoriaDeEvento } from '../api/eventos'
import { Alerta, Campo, FalhaComNovaTentativa, Pagina } from '../componentes'
import { DESATIVAR_NO_CATALOGO } from '../confirmacoes'
import { mensagemDoErro, mensagemDosErros } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { Botao, Cartao, SeloDeSituacao } from '../ui'
import { useConfirmacao } from '../useConfirmacao'
import { useErroDaLista } from '../useErroDaLista'
import { useOrdemDasRespostas } from '../useOrdemDasRespostas'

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
  const pedir = useOrdemDasRespostas()
  const protecao = useProtecao()
  const formulario = useId()

  async function executar(acao: () => Promise<CategoriaDeEvento>) {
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
      const nova = await eventos.editarCategoria(categoria.id, nome)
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

/** Só o admin mantém as categorias de evento; usada, é desativada, nunca apagada (RN-018). */
export function CategoriasDeEvento() {
  const [categorias, definirCategorias] = useState<CategoriaDeEvento[]>([])
  const [nova, definirNova] = useState('')
  const protecao = useProtecao()
  const [erro, definirErro] = useState<unknown>(null)
  const { erro: erroDaCarga, definirErro: definirErroDaCarga, tentativa, tentarDeNovo } = useErroDaLista()

  useEffect(() => {
    eventos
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

  function substituir(atualizada: CategoriaDeEvento) {
    definirCategorias((atuais) => atuais.map((c) => (c.id === atualizada.id ? atualizada : c)))
  }

  async function criar(formulario: FormEvent) {
    formulario.preventDefault()
    definirErro(null)
    try {
      const criada = await eventos.criarCategoria(nova)
      definirCategorias((atuais) => [...atuais.filter((c) => c.id !== criada.id), criada])
      definirNova('')
      protecao.terminou()
    } catch (e) {
      definirErro(e)
    }
  }

  return (
    <Pagina titulo="Categorias de evento">
      <Cartao titulo="Nova categoria de evento">
        <form
          aria-label="Nova categoria de evento"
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
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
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
