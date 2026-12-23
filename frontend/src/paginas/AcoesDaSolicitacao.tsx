import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  TIPO_DE_DECISAO,
  aprovacoes,
  type Acao,
  type DetalheDaSolicitacao,
} from '../api/aprovacoes'
import { ApiError } from '../api/client'
import { Alerta, Campo, FalhaComNovaTentativa, Selecao } from '../componentes'
import { financeiro, isConteudoGasto, type ConteudoGasto, type ReferenciasGastos } from '../api/financeiro'
import { valorParaApi } from '../formatos'
import { errosPorCampo, mensagemDoErro } from '../mensagens'
import { Botao, Cartao, type VarianteDeBotao } from '../ui'
import { useMotivosPorTipo } from '../useFinanceiro'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { SeletorDeMotivo } from './apoioFinanceiro'
import { ListaDeItensEditavel, type ItemEditavel } from './apoioSaidas'

const ROTULO: Record<Acao, string> = {
  retirar: 'Retirar',
  reenviar: 'Reenviar',
  reabrir: 'Reabrir',
  editar: 'Editar',
  cancelar: 'Cancelar',
  aprovar: 'Aprovar',
  contestar: 'Contestar',
  recusar: 'Recusar',
}

const PEDIDO_MUDOU = 'Este pedido mudou depois que você o abriu. Confira a versão atual antes de decidir.'
const ACAO_NAO_VALE_MAIS =
  'Este pedido mudou depois que você o abriu, e esta ação não vale mais. Veja a situação atual.'

const VARIANTE_DA_ACAO: Record<Acao, VarianteDeBotao> = {
  aprovar: 'primario',
  recusar: 'perigo',
  retirar: 'perigo',
  cancelar: 'perigo',
  contestar: 'secundario',
  reenviar: 'secundario',
  reabrir: 'secundario',
  editar: 'secundario',
}

function AreaDeTexto({
  rotulo,
  valor,
  aoMudar,
  erros,
  linhas = 3,
}: {
  rotulo: string
  valor: string
  aoMudar: (valor: string) => void
  erros?: string[]
  linhas?: number
}) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <textarea
        id={id}
        rows={linhas}
        maxLength={1000}
        value={valor}
        onChange={(evento) => aoMudar(evento.target.value)}
        aria-invalid={!!erros?.length}
      />
      {erros?.map((erro) => (
        <p key={erro} className="erro-de-campo">
          {erro}
        </p>
      ))}
    </div>
  )
}

/** Como terminou uma ação cujo formulário já não estava na tela: o texto diz de qual ação é. */
interface AvisoDaAcao {
  vez: number
  texto: string
  variante: 'ok' | 'erro'
}

class ConteudoInvalido extends Error {}

const semResposta = (falha: unknown) =>
  falha instanceof ApiError && (falha.code === 'NETWORK_ERROR' || falha.code === 'ENVIO_SEM_RESPOSTA')

/**
 * Sem o formulário, a chave do envio se foi: repetir pode gravar outro. Por isso a queda não diz que a ação
 * falhou nem que é seguro tentar de novo.
 */
function textoDaFalha(acao: string, falha: unknown): string {
  return semResposta(falha)
    ? `A ação "${acao}" ficou sem resposta e pode ter sido gravada. Confira a situação antes de repetir.`
    : `A ação "${acao}" não foi concluída. ${mensagemDoErro(falha)}`
}

function lerConteudo(texto: string): unknown {
  try {
    return JSON.parse(texto)
  } catch {
    throw new ConteudoInvalido('O conteúdo precisa ser um JSON válido.')
  }
}

/**
 * O formulário de um comando: pede o que a rota pede. Reenviar e editar mostram o conteúdo da versão
 * atual em JSON, porque o site do motor não conhece o formato de nenhum tipo; o M7 e o M8 trocam isso
 * pelo formulário próprio dos tipos deles.
 */
function FormularioDaAcao({
  acao,
  detalhe,
  recarregar,
  aoConcluir,
  aoFalharForaDaTela,
  aoFechar,
}: {
  acao: Acao
  detalhe: DetalheDaSolicitacao
  recarregar: () => Promise<void>
  aoConcluir: (naTela: boolean) => void
  aoFalharForaDaTela: (falha: unknown) => void
  aoFechar: () => void
}) {
  const atual = detalhe.versoes.find((v) => v.numero === detalhe.numero_da_versao_atual)
  const ehGasto = detalhe.tipo === 'financeiro.gasto' && isConteudoGasto(atual?.conteudo)
  const gastoInicial: ConteudoGasto | null = ehGasto ? (atual?.conteudo as ConteudoGasto) : null

  const decisao = acao === 'aprovar' || acao === 'contestar' || acao === 'recusar'
  const motivos = useMotivosPorTipo(decisao ? TIPO_DE_DECISAO[acao] : null)
  // A decisão vale para a versão que estava na tela ao abrir o formulário. Se o detalhe passa a ter outra, só
  // a pessoa, depois de conferir, troca a que vai no pedido.
  const [versaoLida, definirVersaoLida] = useState(detalhe.numero_da_versao_atual)
  const mudou = decisao && versaoLida !== detalhe.numero_da_versao_atual
  const [motivoId, definirMotivoId] = useState('')
  const [texto, definirTexto] = useState('')
  const [mensagem, definirMensagem] = useState('')
  const [teto, definirTeto] = useState('')
  const [justificativa, definirJustificativa] = useState('')
  const [motivo, definirMotivo] = useState('')
  const [conteudo, definirConteudo] = useState(() => JSON.stringify(atual?.conteudo ?? {}, null, 2))
  const [refsGasto, definirRefsGasto] = useState<ReferenciasGastos | null>(null)
  const [refsFalharam, definirRefsFalharam] = useState(false)
  const [tentativa, definirTentativa] = useState(0)
  const [gastoDesc, definirGastoDesc] = useState(() => gastoInicial?.descricao ?? '')
  const [gastoCat, definirGastoCat] = useState(() => gastoInicial?.categoria_id ?? '')
  const [gastoSetor, definirGastoSetor] = useState(() => gastoInicial?.setor_id ?? '')
  const [gastoItens, definirGastoItens] = useState<ItemEditavel[]>(() =>
    gastoInicial?.itens.map((it, idx) => ({ chave: idx + 1, descricao: it.descricao, valor: it.valor })) ?? [
      { chave: 1, descricao: '', valor: '' },
    ],
  )
  const [gastoCotacaoId] = useState<string | null>(() => gastoInicial?.cotacao_id ?? null)
  const [erro, definirErro] = useState<unknown>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const campos = errosPorCampo(erro)
  // Se a pessoa já fechou este formulário ou abriu outro, quem conta como o envio terminou é o quadro das ações.
  const naTela = useRef(true)
  useEffect(() => {
    naTela.current = true
    return () => {
      naTela.current = false
    }
  }, [])

  useEffect(() => {
    if (!ehGasto || (acao !== 'reenviar' && acao !== 'editar')) return
    let vivo = true
    financeiro
      .referenciasGastos()
      .then((dados) => vivo && definirRefsGasto(dados))
      .catch(() => vivo && definirRefsFalharam(true))
    return () => {
      vivo = false
    }
  }, [ehGasto, acao, tentativa])

  function buscarReferencias() {
    definirRefsFalharam(false)
    definirTentativa((atual) => atual + 1)
  }

  function conteudoEstruturado(): Record<string, unknown> {
    const conteudo: Record<string, unknown> = {
      descricao: gastoDesc,
      categoria_id: gastoCat,
      setor_id: gastoSetor,
      itens: gastoItens.map((it) => ({ descricao: it.descricao, valor: valorParaApi(it.valor) })),
      cotacao_id: gastoCotacaoId,
    }
    // RF-079: o complemento reenviado guarda a saída de origem, para voltar às conferências do `preparar`.
    if (gastoInicial?.saida_origem_id) conteudo.saida_origem_id = gastoInicial.saida_origem_id
    return conteudo
  }

  function corpo(): Record<string, unknown> {
    switch (acao) {
      case 'aprovar':
      case 'recusar':
        return { versao: versaoLida, motivo_id: motivoId, texto }
      case 'contestar':
        return {
          versao: versaoLida,
          motivo_id: motivoId,
          texto,
          mensagem,
          teto_sugerido: valorParaApi(teto) || null,
        }
      case 'reabrir':
        return { justificativa }
      case 'cancelar':
        return { motivo }
      case 'reenviar':
        return { conteudo: ehGasto ? conteudoEstruturado() : lerConteudo(conteudo) }
      case 'editar':
        return { conteudo: ehGasto ? conteudoEstruturado() : lerConteudo(conteudo), justificativa }
      default:
        return {}
    }
  }

  async function executar() {
    definirErro(null)
    try {
      await aprovacoes.executar(detalhe.id, acao, corpo())
      aoConcluir(naTela.current)
    } catch (falha) {
      // O pedido mudou com a tela aberta: ela só é liberada com o estado atual, ou se ele não vier.
      if (falha instanceof ApiError && (falha.code === 'VERSAO_DESATUALIZADA' || falha.status === 422)) {
        await recarregar()
      }
      if (naTela.current) definirErro(falha)
      else aoFalharForaDaTela(falha)
    }
  }

  function confirmar(evento: FormEvent) {
    evento.preventDefault()
    void travar(executar)
  }

  let camposDaAcao: ReactNode = null
  if (decisao) {
    camposDaAcao = (
      <>
        <SeletorDeMotivo
          motivos={motivos}
          valor={motivoId}
          aoMudar={definirMotivoId}
          erros={campos.motivo_id}
        />
        {acao === 'contestar' && (
          <AreaDeTexto
            rotulo="Mensagem ao solicitante"
            valor={mensagem}
            aoMudar={definirMensagem}
            erros={campos.mensagem}
          />
        )}
        {acao === 'contestar' && detalhe.tem_valor && (
          <Campo
            rotulo="Teto sugerido (opcional)"
            inputMode="decimal"
            placeholder="0.00"
            value={teto}
            aoMudar={definirTeto}
            erros={campos.teto_sugerido}
          />
        )}
        <AreaDeTexto rotulo="Texto (opcional)" valor={texto} aoMudar={definirTexto} erros={campos.texto} />
      </>
    )
  } else if (acao === 'reabrir') {
    camposDaAcao = (
      <AreaDeTexto
        rotulo="Justificativa"
        valor={justificativa}
        aoMudar={definirJustificativa}
        erros={campos.justificativa}
      />
    )
  } else if (acao === 'cancelar') {
    camposDaAcao = (
      <AreaDeTexto
        rotulo="Motivo do cancelamento"
        valor={motivo}
        aoMudar={definirMotivo}
        erros={campos.motivo}
      />
    )
  } else if (acao === 'reenviar' || acao === 'editar') {
    camposDaAcao = (
      <>
        {ehGasto ? (
          <>
            <Campo
              rotulo="Descrição geral"
              value={gastoDesc}
              aoMudar={definirGastoDesc}
              erros={campos.descricao}
            />
            <Selecao rotulo="Categoria de saída" value={gastoCat} aoMudar={definirGastoCat}>
              <option value="">Escolha a categoria</option>
              {(refsGasto?.categorias_saida ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Selecao>
            <Selecao rotulo="Setor" value={gastoSetor} aoMudar={definirGastoSetor}>
              <option value="">Escolha o setor</option>
              {(refsGasto?.setores ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </Selecao>
            {refsFalharam && (
              <FalhaComNovaTentativa aoTentar={buscarReferencias}>
                Não foi possível carregar as categorias e os setores.
              </FalhaComNovaTentativa>
            )}
            <ListaDeItensEditavel
              itens={gastoItens}
              aoMudar={definirGastoItens}
              erros={campos.itens}
              erro={erro}
            />
          </>
        ) : (
          <div className="campo">
            <label htmlFor={`conteudo-${detalhe.id}`}>Conteúdo (JSON)</label>
            <textarea
              id={`conteudo-${detalhe.id}`}
              rows={8}
              value={conteudo}
              onChange={(evento) => definirConteudo(evento.target.value)}
            />
          </div>
        )}
        {acao === 'editar' && (
          <AreaDeTexto
            rotulo="Justificativa (opcional)"
            valor={justificativa}
            aoMudar={definirJustificativa}
            erros={campos.justificativa}
          />
        )}
      </>
    )
  } else {
    camposDaAcao = <p>A solicitação sai da fila e volta à análise quando você a reenviar.</p>
  }

  const varianteConfirmar: VarianteDeBotao =
    VARIANTE_DA_ACAO[acao] === 'perigo' ? 'perigo' : 'primario'

  return (
    <form aria-label={ROTULO[acao]} onSubmit={confirmar}>
      <h3>{ROTULO[acao]}</h3>
      {camposDaAcao}
      {mudou ? (
        <>
          <Alerta>{PEDIDO_MUDOU}</Alerta>
          <Botao
            type="button"
            variante="secundario"
            onClick={() => {
              definirVersaoLida(detalhe.numero_da_versao_atual)
              definirErro(null)
            }}
          >
            Já conferi a versão atual
          </Botao>
        </>
      ) : (
        <Alerta>
          {erro instanceof ConteudoInvalido ? erro.message : erro ? mensagemDoErro(erro) : null}
        </Alerta>
      )}
      <div className="grupo-opcoes">
        <Botao type="submit" variante={varianteConfirmar} disabled={enviando || mudou}>
          Confirmar
        </Botao>
        <Botao type="button" variante="secundario" onClick={aoFechar}>
          Fechar
        </Botao>
      </div>
    </form>
  )
}

/** Os botões do que quem está logado pode fazer agora (o campo `acoes` da API) e o formulário de cada. */
export function AcoesDaSolicitacao({
  detalhe,
  recarregar,
}: {
  detalhe: DetalheDaSolicitacao
  recarregar: () => Promise<void>
}) {
  // `vez` distingue cada abertura: a mesma ação reaberta é outro formulário.
  const [aberta, definirAberta] = useState<{ acao: Acao; vez: number } | null>(null)
  const [avisos, definirAvisos] = useState<AvisoDaAcao[]>([])
  const ultimaVez = useRef(0)
  // Uma recarga de cada vez: a página só se lembra de quem pediu a última, e a outra espera não terminaria.
  const recargas = useRef(Promise.resolve())
  const recarregarNaVez = () => (recargas.current = recargas.current.then(recarregar))

  function abrir(acao: Acao) {
    if (aberta?.acao === acao) return
    ultimaVez.current += 1
    definirAberta({ acao, vez: ultimaVez.current })
    definirAvisos([])
  }

  function avisar(vez: number, texto: string, variante: AvisoDaAcao['variante']) {
    definirAvisos((atuais) => [...atuais, { vez, texto, variante }])
  }

  // O pedido mudou de situação com o formulário aberto: ele não serve mais, e a pessoa precisa saber por quê.
  const naoValeMais = aberta !== null && !detalhe.acoes.includes(aberta.acao)
  const alertas = (
    <>
      {naoValeMais && <Alerta>{ACAO_NAO_VALE_MAIS}</Alerta>}
      {avisos.map((aviso) => (
        <Alerta key={aviso.vez} variante={aviso.variante}>
          {aviso.texto}
        </Alerta>
      ))}
    </>
  )
  if (detalhe.acoes.length === 0) return alertas

  return (
    <Cartao aria-label="Ações" titulo="Ações">
      {alertas}
      <div className="grupo-opcoes">
        {detalhe.acoes.map((acao) => (
          <Botao
            key={acao}
            type="button"
            variante={VARIANTE_DA_ACAO[acao]}
            onClick={() => abrir(acao)}
          >
            {ROTULO[acao]}
          </Botao>
        ))}
      </div>
      {aberta && !naoValeMais && (
        <FormularioDaAcao
          key={aberta.vez}
          acao={aberta.acao}
          detalhe={detalhe}
          recarregar={recarregarNaVez}
          aoFechar={() => definirAberta(null)}
          aoConcluir={(naTela) => {
            definirAberta((atual) => (atual?.vez === aberta.vez ? null : atual))
            if (!naTela) avisar(aberta.vez, `A ação "${ROTULO[aberta.acao]}" foi concluída.`, 'ok')
            void recarregarNaVez()
          }}
          aoFalharForaDaTela={(falha) => {
            avisar(aberta.vez, textoDaFalha(ROTULO[aberta.acao], falha), 'erro')
            if (semResposta(falha)) void recarregarNaVez()
          }}
        />
      )}
    </Cartao>
  )
}
