import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  PERM_COBRANCAS_CRIAR,
  PERM_COBRANCAS_SUSPENDER,
  financeiro,
  type Categoria,
  type Periodicidade,
  type Recorrencia,
  type Suspensao,
} from '../api/financeiro'
import { CampoDeData } from '../CampoDeData'
import { Alerta, Campo, FalhaComNovaTentativa, Pagina, Selecao } from '../componentes'
import {
  DIAS_DA_SEMANA,
  MESES,
  avisoDoPeriodo,
  comVirgula,
  dataCurta,
  hoje,
  reais,
  valorParaApi,
} from '../formatos'
import {
  PERIODICIDADE_FINANCEIRA,
  SITUACAO_DA_SUSPENSAO,
  errosPorCampo,
  mensagemDoErro,
  mensagemDosErros,
} from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { Botao, Cartao, SeloDeSituacao } from '../ui'
import { useConfirmacao } from '../useConfirmacao'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { usePessoasParaEscolher, usePodeFinanceiro } from '../useFinanceiro'
import { lerFiltros, useFiltroDaUrl } from '../useFiltroDaUrl'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { FalhaDasPessoas, FiltroDePessoa, SeletorDePessoa } from './apoioFinanceiro'
import { useOrdemDasRespostas } from '../useOrdemDasRespostas'

/** O número da recorrência semanal é o dia da semana ("sexta-feira"), não o do mês ("dia 5"). */
function vencimentoDa({ periodicidade, dia_vencimento: dia }: Recorrencia): string {
  const quando = periodicidade === 'SEMANAL' ? (DIAS_DA_SEMANA[dia - 1] ?? dia) : `dia ${dia}`
  return `${PERIODICIDADE_FINANCEIRA[periodicidade] ?? periodicidade}\u00a0· ${quando}`
}

function DiaDoVencimento({
  semanal,
  valor,
  aoMudar,
  erros,
  explicacao,
}: {
  semanal: boolean
  valor: string
  aoMudar: (dia: string) => void
  erros?: string[]
  explicacao?: 'diaDoVencimento'
}) {
  const props = { rotulo: 'Dia do vencimento', explicacao, value: valor, aoMudar, erros }
  if (!semanal) return <Campo type="number" {...props} />
  return (
    <Selecao {...props}>
      <option value="">Escolha</option>
      {DIAS_DA_SEMANA.map((nome, indice) => (
        <option key={nome} value={indice + 1}>
          {nome}
        </option>
      ))}
    </Selecao>
  )
}

function LinhaRecorrencia({
  recorrencia,
  categorias,
  podeEditar,
  erros,
  aoEditar,
  aoDesativar,
  executar,
}: {
  recorrencia: Recorrencia
  categorias: Categoria[]
  podeEditar: boolean
  /** Os motivos por campo da última tentativa de salvar esta recorrência. */
  erros: Record<string, string[]>
  aoEditar: () => void
  aoDesativar: () => void
  executar: (acao: () => Promise<unknown>) => Promise<boolean>
}) {
  const [editando, definirEditando] = useState(false)
  const [categoriaId, definirCategoriaId] = useState(recorrencia.categoria_id)
  const [descricao, definirDescricao] = useState(recorrencia.descricao)
  const [valor, definirValor] = useState(() => comVirgula(recorrencia.valor))
  const [dia, definirDia] = useState(String(recorrencia.dia_vencimento))
  const protecao = useProtecao(false, editando)

  // Sempre do valor atual: o que se abandonou em "Desistir" não pode ser gravado na edição seguinte.
  function editar() {
    definirCategoriaId(recorrencia.categoria_id)
    definirDescricao(recorrencia.descricao)
    definirValor(comVirgula(recorrencia.valor))
    definirDia(String(recorrencia.dia_vencimento))
    aoEditar()
    definirEditando(true)
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    const ok = await executar(() =>
      financeiro.editarRecorrencia(recorrencia.id, {
        categoria_id: categoriaId,
        descricao,
        valor: valorParaApi(valor),
        dia_vencimento: Number(dia),
        mes_vencimento: recorrencia.mes_vencimento,
        antecedencia_dias: recorrencia.antecedencia_dias,
        limite_de_inadimplencia: recorrencia.limite_de_inadimplencia,
        chave_pix_id: recorrencia.chave_pix_id,
      }),
    )
    if (ok) definirEditando(false)
  }

  if (editando) {
    return (
      <li className="lista-item-linha">
        <form
          aria-label="Editar recorrência"
          onSubmit={(e) => void salvar(e)}
          onChange={protecao.aoPreencher}
        >
          <Selecao rotulo="Categoria" value={categoriaId} aoMudar={definirCategoriaId}>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Selecao>
          <Campo
            rotulo="Descrição"
            value={descricao}
            aoMudar={definirDescricao}
            erros={erros.descricao}
          />
          <Campo
            rotulo="Valor (R$)"
            placeholder="0,00"
            inputMode="decimal"
            value={valor}
            aoMudar={definirValor}
            erros={erros.valor}
          />
          <DiaDoVencimento
            semanal={recorrencia.periodicidade === 'SEMANAL'}
            valor={dia}
            aoMudar={definirDia}
            erros={erros.dia_vencimento}
          />
          <div className="grupo-opcoes">
            <Botao type="submit" variante="primario" tamanho="pequeno">
              Salvar
            </Botao>
            <Botao type="button" tamanho="pequeno" onClick={() => definirEditando(false)}>
              Desistir
            </Botao>
          </div>
        </form>
      </li>
    )
  }

  return (
    <li className="lista-item-linha">
      <div className="grupo-opcoes">
        <span>
          {recorrencia.descricao} — {recorrencia.devedor.nome} — {reais(recorrencia.valor)} (
          {vencimentoDa(recorrencia)})
        </span>
        {!recorrencia.ativa && <SeloDeSituacao tom="neutro">Inativa</SeloDeSituacao>}
      </div>
      {podeEditar && recorrencia.ativa && (
        <div className="grupo-opcoes">
          <Botao type="button" tamanho="pequeno" onClick={editar}>
            Editar
          </Botao>
          <Botao
            type="button"
            variante="perigo"
            tamanho="pequeno"
            onClick={aoDesativar}
          >
            Desativar
          </Botao>
        </div>
      )}
    </li>
  )
}

interface Filtros {
  devedor_id?: string
  inativas?: boolean
  diretor_id?: string
  encerradas?: boolean
}

function filtrosDaUrl(parametros: URLSearchParams): Filtros {
  const ler = lerFiltros(parametros)
  return { ...ler.ids('devedor_id', 'diretor_id'), ...ler.marcados('inativas', 'encerradas') }
}

const DEIXA_DE_GERAR = 'deixa de gerar cobranças. As já criadas continuam valendo.'
const FIM_DA_SUSPENSAO_ANTES = 'A data de fim da suspensão não pode ser anterior ao início.'
const DEIXA_DE_IMPEDIR = 'é encerrada agora e não impede mais as próximas cobranças.'

/** A API chama de vigente também a que só começa depois: quem lê precisa saber que ela ainda não vale. */
function situacaoDaSuspensao({ situacao, inicio }: Suspensao): string {
  if (situacao === 'VIGENTE' && inicio > hoje()) return 'Ainda não começou'
  return SITUACAO_DA_SUSPENSAO[situacao] ?? situacao
}

/** Gestão de recorrências financeiras e suspensões temporárias de cobrança. */
export function RecorrenciasESuspensoes() {
  const podeCriar = usePodeFinanceiro(PERM_COBRANCAS_CRIAR)
  const podeSuspender = usePodeFinanceiro(PERM_COBRANCAS_SUSPENDER)
  // Quem só pode suspender filtra pela lista de `diretores`; `filtro` é para quem só consulta.
  const devedores = usePessoasParaEscolher(podeCriar ? 'devedor' : podeSuspender ? null : 'filtro')
  const diretores = usePessoasParaEscolher(podeSuspender ? 'suspensao' : null)

  const [categorias, definirCategorias] = useState<Categoria[]>([])
  // As de todos, para a escolha da nova suspensão, e as do filtro, para a lista.
  const [recorrencias, definirRecorrencias] = useState<Recorrencia[]>([])
  const [filtradas, definirFiltradas] = useState<Recorrencia[]>([])
  const [suspensoes, definirSuspensoes] = useState<Suspensao[]>([])
  const [filtros, definirFiltros] = useFiltroDaUrl(filtrosDaUrl)
  const [erro, definirErro] = useState<unknown>(null)
  const [erroDaCarga, definirErroDaCarga] = useState<unknown>(null)
  // De qual formulário veio a falha: 'nova' ou o ID da recorrência editada. Só ele marca os campos.
  const [origem, definirOrigem] = useState('')

  const [devedorId, definirDevedorId] = useState('')
  const [categoriaId, definirCategoriaId] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [valor, definirValor] = useState('')
  const [periodicidade, definirPeriodicidade] = useState<Periodicidade>('MENSAL')
  const [dia, definirDia] = useState('10')
  const [mes, definirMes] = useState('')
  const [antecedencia, definirAntecedencia] = useState('5')

  const [diretorSusId, definirDiretorSusId] = useState('')
  const [recSusId, definirRecSusId] = useState('')
  const [inicioSus, definirInicioSus] = useState('')
  const [fimSus, definirFimSus] = useState('')
  const [justificativaSus, definirJustificativaSus] = useState('')

  const envioDaRecorrencia = useTravaDeEnvio()
  const chaveDaRecorrencia = useChaveDeEnvio()
  const envioDaSuspensao = useTravaDeEnvio()
  const chaveDaSuspensao = useChaveDeEnvio()
  const daRecorrencia = useProtecao(envioDaRecorrencia.enviando)
  const daSuspensao = useProtecao(envioDaSuspensao.enviando)

  const { pedirConfirmacao, dialogo } = useConfirmacao()
  const [criada, definirCriada] = useState<'nova' | 'suspensao' | null>(null)

  const pedir = useOrdemDasRespostas()
  const recarregar = useCallback(() => {
    const ehAtual = pedir()
    const { devedor_id, inativas: todas, diretor_id, encerradas } = filtros
    Promise.all([
      financeiro.categorias({ natureza: 'ENTRADA' }),
      financeiro.recorrencias({ todas }),
      devedor_id ? financeiro.recorrencias({ devedor_id, todas }) : null,
      financeiro.suspensoes({ diretor_id, todas: encerradas }),
    ])
      .then(([cats, recs, daPessoa, suss]) => {
        if (!ehAtual()) return
        definirCategorias(cats)
        definirRecorrencias(recs)
        definirFiltradas(daPessoa ?? recs)
        definirSuspensoes(suss)
        definirErro(null)
        definirErroDaCarga(null)
      })
      .catch((falha: unknown) => ehAtual() && definirErroDaCarga(falha))
  }, [filtros, pedir])

  useEffect(recarregar, [recarregar])

  function tentarDeNovo() {
    definirErroDaCarga(null)
    recarregar()
  }

  async function executar(acao: () => Promise<unknown>, deOnde = ''): Promise<boolean> {
    definirErro(null)
    definirCriada(null)
    definirOrigem(deOnde)
    try {
      await acao()
      recarregar()
      return true
    } catch (falha) {
      definirErro(falha)
      return false
    }
  }

  // O dia da semana e o do mês são o mesmo número para a API: de um para o outro, a escolha recomeça.
  function mudarPeriodicidade(nova: string) {
    if ((nova === 'SEMANAL') !== (periodicidade === 'SEMANAL')) definirDia('')
    definirPeriodicidade(nova as Periodicidade)
  }

  async function criarRecorrencia() {
    const ok = await executar(
      () => financeiro.criarRecorrencia(chaveDaRecorrencia, {
        devedor_id: devedorId,
        categoria_id: categoriaId,
        descricao,
        valor: valorParaApi(valor),
        periodicidade,
        dia_vencimento: Number(dia),
        mes_vencimento: periodicidade === 'ANUAL' && mes ? Number(mes) : null,
        antecedencia_dias: Number(antecedencia),
        limite_de_inadimplencia: 30,
      }),
      'nova',
    )
    if (ok) {
      definirCriada('nova')
      daRecorrencia.terminou()
      definirDescricao('')
      definirValor('')
    }
  }

  async function criarSuspensao() {
    const ok = await executar(() =>
      financeiro.criarSuspensao(chaveDaSuspensao, {
        diretor_id: diretorSusId,
        recorrencia_id: recSusId || null,
        inicio: inicioSus,
        fim: fimSus || null,
        justificativa: justificativaSus,
      }),
      'suspensao',
    )
    if (ok) {
      definirCriada('suspensao')
      daSuspensao.terminou()
      definirJustificativaSus('')
    }
  }

  function enviarRecorrencia(evento: FormEvent) {
    evento.preventDefault()
    void envioDaRecorrencia.travar(criarRecorrencia)
  }

  function enviarSuspensao(evento: FormEvent) {
    evento.preventDefault()
    void envioDaSuspensao.travar(criarSuspensao)
  }

  const erroDe = (formulario: string) => (erro && origem === formulario ? mensagemDoErro(erro) : null)
  const noFormulario = origem === 'nova' || origem === 'suspensao'
  const camposDe = (formulario: string) => (origem === formulario ? errosPorCampo(erro) : {})
  const campos: Record<string, string[]> = camposDe('nova')
  const camposDaSuspensao: Record<string, string[]> = camposDe('suspensao')
  return (
    <Pagina titulo="Recorrências e suspensões">
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erroDaCarga)}</FalhaComNovaTentativa>
      <Alerta>{erro && !noFormulario ? mensagemDoErro(erro) : null}</Alerta>

      <Cartao aria-label="Recorrências" titulo="Recorrências">
        <FiltroDePessoa
          pessoas={devedores.itens ?? diretores.itens}
          valor={filtros.devedor_id}
          aoMudar={(devedor_id) => definirFiltros({ ...filtros, devedor_id })}
        />
        {!podeCriar && <FalhaDasPessoas pessoas={devedores} />}
        <label className="opcao">
          <input
            type="checkbox"
            checked={!!filtros.inativas}
            onChange={(e) => definirFiltros({ ...filtros, inativas: e.target.checked })}
          />
          Incluir inativas
        </label>
        <ul className="lista-limpa">
          {filtradas.map((r) => (
            <LinhaRecorrencia
              key={r.id}
              recorrencia={r}
              categorias={categorias}
              podeEditar={podeCriar}
              erros={camposDe(r.id)}
              aoEditar={() => definirErro(null)}
              aoDesativar={() =>
                pedirConfirmacao({
                  rotulo: 'Desativar',
                  texto: `"${r.descricao}", de ${r.devedor.nome}, ${DEIXA_DE_GERAR}`,
                  perigo: true,
                  acao: () => executar(() => financeiro.desativarRecorrencia(r.id), r.id),
                })
              }
              executar={(acao) => executar(acao, r.id)}
            />
          ))}
        </ul>

        {podeCriar && (
          <form
            aria-label="Nova recorrência"
            onSubmit={enviarRecorrencia}
            onChange={daRecorrencia.aoPreencher}
          >
            <h3>Nova recorrência</h3>
            <SeletorDePessoa
              rotulo="Devedor"
              pessoas={devedores.itens}
              valor={devedorId}
              aoMudar={definirDevedorId}
              erros={campos.devedor_id}
            />
            <FalhaDasPessoas pessoas={devedores} />
            <Selecao
              rotulo="Categoria"
              value={categoriaId}
              aoMudar={definirCategoriaId}
              erros={campos.categoria_id}
            >
              <option value="">Escolha a categoria</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Selecao>
            <Campo
              rotulo="Descrição"
              value={descricao}
              aoMudar={definirDescricao}
              erros={campos.descricao}
            />
            <Campo
              rotulo="Valor (R$)"
              placeholder="0,00"
              inputMode="decimal"
              value={valor}
              aoMudar={definirValor}
              erros={campos.valor}
            />
            <Selecao
              rotulo="Periodicidade"
              value={periodicidade}
              aoMudar={mudarPeriodicidade}
            >
              {Object.entries(PERIODICIDADE_FINANCEIRA).map(([codigo, rotulo]) => (
                <option key={codigo} value={codigo}>
                  {rotulo}
                </option>
              ))}
            </Selecao>
            <DiaDoVencimento
              semanal={periodicidade === 'SEMANAL'}
              explicacao="diaDoVencimento"
              valor={dia}
              aoMudar={definirDia}
              erros={campos.dia_vencimento}
            />
            {periodicidade === 'ANUAL' && (
              <Selecao
                rotulo="Mês do vencimento"
                value={mes}
                aoMudar={definirMes}
                erros={campos.mes_vencimento}
              >
                <option value="">Escolha</option>
                {MESES.map((nome, indice) => (
                  <option key={nome} value={indice + 1}>
                    {nome}
                  </option>
                ))}
              </Selecao>
            )}
            <Campo
              rotulo="Antecedência (dias)"
              explicacao="antecedencia"
              type="number"
              value={antecedencia}
              aoMudar={definirAntecedencia}
              erros={campos.antecedencia_dias}
            />
            <Alerta>{erroDe('nova')}</Alerta>
            <div>
              <Botao type="submit" variante="primario" disabled={envioDaRecorrencia.enviando}>
                Criar recorrência
              </Botao>
            </div>
            <Alerta variante="ok">{criada === 'nova' ? 'Recorrência criada.' : null}</Alerta>
          </form>
        )}
      </Cartao>

      <Cartao aria-label="Suspensões" titulo="Suspensões" explicacao="suspensao">
        <FiltroDePessoa
          pessoas={diretores.itens ?? devedores.itens}
          valor={filtros.diretor_id}
          aoMudar={(diretor_id) => definirFiltros({ ...filtros, diretor_id })}
        />
        <label className="opcao">
          <input
            type="checkbox"
            checked={!!filtros.encerradas}
            onChange={(e) => definirFiltros({ ...filtros, encerradas: e.target.checked })}
          />
          Incluir encerradas
        </label>
        <ul className="lista-limpa">
          {suspensoes.map((s) => (
            <li key={s.id} className="lista-item-linha">
              <span>
                {s.diretor.nome} — {dataCurta(s.inicio)} a {dataCurta(s.fim)} — {s.justificativa} (
                {situacaoDaSuspensao(s)})
              </span>
              {podeSuspender && s.situacao === 'VIGENTE' && (
                <Botao
                  type="button"
                  variante="perigo"
                  tamanho="pequeno"
                  onClick={() =>
                    pedirConfirmacao({
                      rotulo: 'Encerrar',
                      texto: `A suspensão de ${s.diretor.nome} ${DEIXA_DE_IMPEDIR}`,
                      perigo: true,
                      acao: () => executar(() => financeiro.encerrarSuspensao(s.id)),
                    })
                  }
                >
                  Encerrar
                </Botao>
              )}
            </li>
          ))}
        </ul>

        {podeSuspender && (
          <form aria-label="Nova suspensão" onSubmit={enviarSuspensao} onChange={daSuspensao.aoPreencher}>
            <h3>Nova suspensão</h3>
            <SeletorDePessoa
              rotulo="Diretor"
              pessoas={diretores.itens}
              valor={diretorSusId}
              aoMudar={definirDiretorSusId}
              erros={camposDaSuspensao.diretor_id}
            />
            <FalhaDasPessoas pessoas={diretores} />
            <Selecao rotulo="Recorrência (opcional)" value={recSusId} aoMudar={definirRecSusId}>
              <option value="">Todas as recorrências do diretor</option>
              {recorrencias.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.descricao} ({r.devedor.nome})
                </option>
              ))}
            </Selecao>
            <CampoDeData
              rotulo="Início"
              value={inicioSus}
              aoMudar={definirInicioSus}
              erros={camposDaSuspensao.inicio}
            />
            <CampoDeData
              rotulo="Fim (opcional)"
              value={fimSus}
              aviso={avisoDoPeriodo(inicioSus, fimSus, FIM_DA_SUSPENSAO_ANTES)}
              aoMudar={definirFimSus}
              erros={camposDaSuspensao.fim}
            />
            <Campo
              rotulo="Justificativa"
              value={justificativaSus}
              aoMudar={definirJustificativaSus}
              erros={camposDaSuspensao.justificativa}
            />
            <Alerta>{erroDe('suspensao')}</Alerta>
            <div>
              <Botao type="submit" variante="primario" disabled={envioDaSuspensao.enviando}>
                Suspender
              </Botao>
            </div>
            <Alerta variante="ok">{criada === 'suspensao' ? 'Suspensão criada.' : null}</Alerta>
          </form>
        )}
      </Cartao>
      {dialogo}
    </Pagina>
  )
}
