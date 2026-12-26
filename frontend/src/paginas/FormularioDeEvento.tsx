import { useEffect, useId, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { eventos } from '../api/eventos'
import { CampoDeData } from '../CampoDeData'
import { Alerta, Campo, CargaDoItem, Pagina, Selecao } from '../componentes'
import { agora } from '../formatos'
import { FalhaDasOpcoes } from '../FalhaDasOpcoes'
import { errosPorCampo, mensagemDoErro } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { Botao, Cartao } from '../ui'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useOpcoes } from '../useOpcoes'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { useSairDoFormulario } from '../useVoltar'
import { useErroDaLista } from '../useErroDaLista'

interface Dados {
  titulo: string
  descricao: string
  inicio: string
  local: string
  categoria_id: string
  envolve_custo: boolean
}

const VAZIO: Dados = {
  titulo: '',
  descricao: '',
  inicio: '',
  local: '',
  categoria_id: '',
  envolve_custo: false,
}

/** Proposta (`/eventos/novo`) e edição (`/eventos/:id/editar`). A data e a hora vão sem fuso: a API as lê no
 * fuso do clube. Na edição, o valor vem da API já no fuso do clube, e o site só recorta o texto. */
export function FormularioDeEvento() {
  const { id } = useParams()
  const editando = id !== undefined
  const sair = useSairDoFormulario()
  const [dados, definirDados] = useState<Dados>(VAZIO)
  const [carregado, definirCarregado] = useState(!editando)
  const [contestado, definirContestado] = useState(false)
  const listas = useOpcoes(eventos.referencias)
  const referencias = listas.dados
  const [aprovadorIndicado, definirAprovadorIndicado] = useState('')
  const [justificativa, definirJustificativa] = useState('')
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)
  const chave = useChaveDeEnvio()
  const campos = errosPorCampo(erro)
  const idDoCusto = useId()
  // Fixo: se o limite mudasse a cada minuto, o navegador refaria o campo no meio da digitação.
  const [aoAbrir] = useState(agora)

  useEffect(() => {
    if (!id) return
    eventos
      .detalhe(id)
      .then((evento) => {
        definirDados({
          titulo: evento.titulo,
          descricao: evento.descricao,
          inicio: evento.inicio.slice(0, 16),
          local: evento.local,
          categoria_id: evento.categoria_id,
          envolve_custo: evento.envolve_custo,
        })
        definirContestado(evento.solicitacao_do_evento.situacao === 'CONTESTADA')
        definirCarregado(true)
      })
      .catch((e: unknown) => definirErro(e))
  }, [id, tentativa, definirErro])

  function mudar<K extends keyof Dados>(campo: K, valor: Dados[K]) {
    definirDados({ ...dados, [campo]: valor })
  }

  async function salvar() {
    definirErro(null)
    try {
      const salvo = editando
        ? await eventos.editar(chave, id, { ...dados, justificativa })
        : await eventos.propor(chave, {
            ...dados,
            ...(referencias?.precisa_indicar_aprovador
              ? { aprovador_indicado_id: aprovadorIndicado || null }
              : {}),
          })
      protecao.terminou()
      sair(`/eventos/${salvo.id}`, editando)
    } catch (e) {
      definirErro(e)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void travar(salvar)
  }

  if (!carregado) {
    return (
      <Pagina titulo="Editar evento">
        <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
      </Pagina>
    )
  }

  return (
    <Pagina titulo={editando ? 'Editar evento' : 'Propor evento'}>
      {contestado && (
        <Alerta variante="aviso">
          O pedido foi contestado. Ao salvar, o evento volta para a análise.
        </Alerta>
      )}
      <FalhaDasOpcoes opcoes={listas} />
      <form
        aria-label={editando ? 'Editar evento' : 'Propor evento'}
        className="formulario-em-partes"
        onSubmit={enviar}
        onChange={protecao.aoPreencher}
      >
        <Cartao tag="div" titulo="Sobre o evento">
          <Campo
            rotulo="Título"
            value={dados.titulo}
            erros={campos.titulo}
            aoMudar={(v) => mudar('titulo', v)}
          />
          <Campo
            rotulo="Descrição"
            value={dados.descricao}
            erros={campos.descricao}
            aoMudar={(v) => mudar('descricao', v)}
          />
          <Selecao
            rotulo="Categoria"
            value={dados.categoria_id}
            erros={campos.categoria_id}
            aoMudar={(v) => mudar('categoria_id', v)}
          >
            <option value="">Escolha</option>
            {referencias?.categorias.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>
                {categoria.nome}
              </option>
            ))}
          </Selecao>
        </Cartao>
        <Cartao tag="div" titulo="Quando e onde">
          <CampoDeData
            rotulo="Data e hora"
            comHora
            min={aoAbrir}
            value={dados.inicio}
            erros={campos.inicio}
            aoMudar={(v) => mudar('inicio', v)}
          />
          <Campo rotulo="Local" value={dados.local} erros={campos.local} aoMudar={(v) => mudar('local', v)} />
        </Cartao>
        <Cartao tag="div" titulo="Custo e aprovação">
          <label className="opcao">
            <input
              type="checkbox"
              checked={dados.envolve_custo}
              aria-describedby={idDoCusto}
              onChange={(evento) => mudar('envolve_custo', evento.target.checked)}
            />
            Envolve custo
          </label>
          <p id={idDoCusto} className="ajuda">
            O evento só é publicado depois que o orçamento, pedido na tela do evento, também for aprovado.
          </p>
          {!editando && referencias?.precisa_indicar_aprovador && (
            <Selecao
              rotulo="Aprovador indicado"
              explicacao="aprovadorIndicado"
              value={aprovadorIndicado}
              aoMudar={definirAprovadorIndicado}
            >
              <option value="">Escolha quem vai decidir</option>
              {referencias.aprovadores_elegiveis.map((pessoa) => (
                <option key={pessoa.id} value={pessoa.id}>
                  {pessoa.nome}
                </option>
              ))}
            </Selecao>
          )}
          {editando && (
            <Campo
              rotulo="Justificativa (obrigatória se recusado)"
              value={justificativa}
              erros={campos.justificativa}
              aoMudar={definirJustificativa}
            />
          )}
        </Cartao>
        <Alerta>{erro && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
        <div>
          <Botao type="submit" variante="primario" disabled={enviando}>
            {editando ? 'Salvar edição' : 'Propor evento'}
          </Botao>
        </div>
      </form>
    </Pagina>
  )
}
