import { useEffect, useState, type FormEvent } from 'react'
import { eventos, type DetalheDoEvento } from '../api/eventos'
import { financeiro, type ReferenciasGastos } from '../api/financeiro'
import { CampoDeCotacao, useCotacao } from '../CampoDeCotacao'
import { Alerta, Campo, Selecao } from '../componentes'
import { valorParaApi } from '../formatos'
import { errosPorCampo, mensagemDoErro } from '../mensagens'
import { falhaDaAcao, ficouSemResposta } from '../useAcaoAberta'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { Botao, Cartao } from '../ui'
import { ListaDeItensEditavel, type ItemEditavel } from './apoioSaidas'

/** RF-086: quem aprova eventos abre o orçamento, uma solicitação de gasto ligada ao evento. Sugere a descrição
 * "Orçamento: <título>" e a categoria de saída "Eventos". */
export function OrcamentoDoEvento({
  evento,
  aoConcluir,
  aoFicarSemResposta,
}: {
  evento: DetalheDoEvento
  aoConcluir: (novo: DetalheDoEvento) => void
  aoFicarSemResposta: (falha: unknown) => void
}) {
  const [referencias, definirReferencias] = useState<ReferenciasGastos | null>(null)
  const [descricao, definirDescricao] = useState(`Orçamento: ${evento.titulo}`)
  const [categoria, definirCategoria] = useState('')
  const [setor, definirSetor] = useState('')
  const [itens, definirItens] = useState<ItemEditavel[]>([{ chave: 1, descricao: '', valor: '' }])
  const [aprovador, definirAprovador] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const cotacao = useCotacao()
  const { enviando, travar } = useTravaDeEnvio()
  const campos = errosPorCampo(erro)

  useEffect(() => {
    financeiro
      .referenciasGastos()
      .then((dados) => {
        definirReferencias(dados)
        const deEventos = dados.categorias_saida.find((c) => c.nome === 'Eventos') ?? dados.categorias_saida[0]
        if (deEventos) definirCategoria(deEventos.id)
      })
      .catch((e: unknown) => definirErro(e))
  }, [])

  async function abrir() {
    definirErro(null)
    try {
      const cotacao_id = await cotacao.enviar()
      const novo = await eventos.abrirOrcamento(evento.id, {
        descricao,
        categoria_id: categoria,
        setor_id: setor,
        itens: itens.map((item) => ({ descricao: item.descricao, valor: valorParaApi(item.valor) })),
        ...(cotacao_id ? { cotacao_id } : {}),
        ...(referencias?.precisa_indicar_aprovador ? { aprovador_indicado_id: aprovador } : {}),
      })
      aoConcluir(novo)
    } catch (e) {
      const falha = falhaDaAcao(e)
      definirErro(falha)
      if (ficouSemResposta(falha)) aoFicarSemResposta(falha)
    }
  }

  function enviar(formulario: FormEvent) {
    formulario.preventDefault()
    void travar(abrir)
  }

  return (
    <Cartao>
      <form aria-label="Abrir orçamento" onSubmit={enviar}>
        <h2 className="ds-cartao-titulo">Abrir orçamento</h2>
        <Campo
          rotulo="Descrição do orçamento"
          value={descricao}
          erros={campos.descricao}
          aoMudar={definirDescricao}
        />
        <Selecao
          rotulo="Categoria de saída"
          value={categoria}
          aoMudar={definirCategoria}
          erros={campos.categoria_id}
        >
          {referencias?.categorias_saida.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Selecao>
        <Selecao rotulo="Setor" value={setor} aoMudar={definirSetor} erros={campos.setor_id}>
          <option value="">Escolha</option>
          {referencias?.setores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </Selecao>
        <ListaDeItensEditavel
          itens={itens}
          aoMudar={definirItens}
          erros={campos.itens}
          erro={erro}
        />
        <CampoDeCotacao aoEscolher={cotacao.escolher} erros={campos.cotacao_id} />
        {referencias?.precisa_indicar_aprovador && (
          <Selecao
            rotulo="Aprovador indicado"
            value={aprovador}
            aoMudar={definirAprovador}
            required
          >
            <option value="">Escolha quem vai decidir</option>
            {referencias.aprovadores_elegiveis.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </Selecao>
        )}
        <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
        <div>
          <Botao type="submit" variante="primario" disabled={enviando}>
            Abrir orçamento
          </Botao>
        </div>
      </form>
    </Cartao>
  )
}
