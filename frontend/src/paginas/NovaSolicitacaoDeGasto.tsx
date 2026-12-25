import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { financeiro, type ReferenciasGastos } from '../api/financeiro'
import { Alerta, Campo, Pagina, Selecao } from '../componentes'
import { valorParaApi } from '../formatos'
import { errosPorCampo, mensagemDoErro } from '../mensagens'
import { Botao, Cartao } from '../ui'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { useSairDoFormulario } from '../useVoltar'
import { ListaDeItensEditavel, type ItemEditavel } from './apoioSaidas'

/** Formulário estruturado para abrir solicitação de gasto no motor de aprovações (CA-01, CA-02, CA-04). */
export function NovaSolicitacaoDeGasto() {
  const sair = useSairDoFormulario()
  const fileId = useId()

  const [refs, definirRefs] = useState<ReferenciasGastos | null>(null)
  const [descricao, definirDescricao] = useState('')
  const [categoriaId, definirCategoriaId] = useState('')
  const [setorId, definirSetorId] = useState('')
  const [itens, definirItens] = useState<ItemEditavel[]>([{ chave: 1, descricao: '', valor: '' }])
  const [arquivoCotacao, definirArquivoCotacao] = useState<File | null>(null)
  const [aprovadorId, definirAprovadorId] = useState('')
  // Cotação já aceita pela API para o arquivo escolhido: uma nova tentativa do pedido a reaproveita.
  const cotacaoAceita = useRef<{ arquivo: File; id: string } | null>(null)
  // A cotação e o pedido são dois envios, cada um com a sua chave.
  const chaveDaCotacao = useChaveDeEnvio()
  const chaveDoPedido = useChaveDeEnvio()
  const { enviando, travar } = useTravaDeEnvio()
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    let vivo = true
    financeiro
      .referenciasGastos()
      .then((dados) => vivo && definirRefs(dados))
      .catch((falha) => vivo && definirErro(falha))
    return () => {
      vivo = false
    }
  }, [])

  async function pedir() {
    definirErro(null)
    try {
      let cotacaoId: string | null = null
      if (arquivoCotacao) {
        if (cotacaoAceita.current?.arquivo !== arquivoCotacao) {
          const cotacao = await financeiro.enviarCotacao(chaveDaCotacao, arquivoCotacao)
          cotacaoAceita.current = { arquivo: arquivoCotacao, id: cotacao.id }
        }
        cotacaoId = cotacaoAceita.current.id
      }
      const payload = {
        descricao,
        categoria_id: categoriaId,
        setor_id: setorId,
        itens: itens.map((it) => ({ descricao: it.descricao, valor: valorParaApi(it.valor) })),
        cotacao_id: cotacaoId,
        ...(refs?.precisa_indicar_aprovador ? { aprovador_indicado_id: aprovadorId } : {}),
      }
      const criada = await financeiro.abrirGasto(chaveDoPedido, payload)
      sair(`/solicitacoes/${criada.id}`)
    } catch (falha) {
      definirErro(falha)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void travar(pedir)
  }

  const campos = errosPorCampo(erro)

  return (
    <Pagina titulo="Pedir gasto">
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      <form aria-label="Nova solicitação de gasto" className="formulario-em-partes" onSubmit={enviar}>
        <Cartao tag="div" titulo="O gasto">
          <Campo
            rotulo="Descrição geral"
            value={descricao}
            aoMudar={definirDescricao}
            erros={campos.descricao}
          />
          <Selecao rotulo="Categoria de saída" value={categoriaId} aoMudar={definirCategoriaId}>
            <option value="">Escolha a categoria</option>
            {(refs?.categorias_saida ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Selecao>
          {campos.categoria_id?.map((msg) => (
            <p key={msg} className="erro-de-campo">
              {msg}
            </p>
          ))}

          <Selecao rotulo="Setor" value={setorId} aoMudar={definirSetorId}>
            <option value="">Escolha o setor</option>
            {(refs?.setores ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </Selecao>
          {campos.setor_id?.map((msg) => (
            <p key={msg} className="erro-de-campo">
              {msg}
            </p>
          ))}
        </Cartao>
        <Cartao tag="div">
          <ListaDeItensEditavel
            itens={itens}
            aoMudar={definirItens}
            erros={campos.itens}
            erro={erro}
          />
        </Cartao>
        <Cartao tag="div" titulo="Cotação e aprovação">
          <div className="campo">
            <label htmlFor={fileId}>Cotação (PDF ou imagem, opcional)</label>
            <input
              id={fileId}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => {
                cotacaoAceita.current = null
                definirArquivoCotacao(e.target.files?.[0] ?? null)
              }}
            />
            {campos.cotacao_id?.map((msg) => (
              <p key={msg} className="erro-de-campo">
                {msg}
              </p>
            ))}
          </div>

          {refs?.precisa_indicar_aprovador && (
            <Selecao
              rotulo="Aprovador indicado"
              value={aprovadorId}
              aoMudar={definirAprovadorId}
              required
            >
              <option value="">Escolha quem vai decidir</option>
              {refs.aprovadores_elegiveis.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </Selecao>
          )}
        </Cartao>
        <div>
          <Botao type="submit" variante="primario" disabled={enviando}>
            Enviar solicitação
          </Botao>
        </div>
      </form>
    </Pagina>
  )
}
