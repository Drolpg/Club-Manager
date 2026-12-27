import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import {
  MARCA_PADRAO_NEUTRA,
  marcaApi,
  type EstiloDaGestao,
  type EstiloEntrada,
  type PreviaDoEstilo,
} from '../api/marca'
import { Alerta, Campo, CargaDoItem, FalhaComNovaTentativa, MensagensDoCampo, Pagina } from '../componentes'
import { DESATIVAR_ESTILO } from '../confirmacoes'
import { useMarca } from '../marca'
import { errosPorCampo, mensagemDoErro } from '../mensagens'
import {
  Anel,
  BarraProporcional,
  Botao,
  Cartao,
  Destaque,
  EstadoVazio,
  LinhaDeItem,
  Medida,
  SeloDeSituacao,
} from '../ui'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useConfirmacao } from '../useConfirmacao'
import { useDescarte } from '../useDescarte'
import { useErroDaLista } from '../useErroDaLista'
import { useOrdemDasRespostas } from '../useOrdemDasRespostas'
import { useTravaDeEnvio } from '../useTravaDeEnvio'

/** A API recusa o terceiro. Aqui, o número só evita abrir um formulário que seria recusado. */
const LIMITE_DE_ATIVOS = 2
const TAMANHO_DO_NOME = 24
const DICA_DO_NOME =
  'Até 24 letras. Este nome pode ser visto por quem não é do clube. Não use nome de pessoa.'
/** Quanto se espera a pessoa parar de digitar ou de arrastar a cor antes de pedir a prévia. */
const PAUSA_DA_PREVIA_MS = 300

const FUNDOS = [
  { codigo: 'claro', rotulo: 'Claro' },
  { codigo: 'escuro', rotulo: 'Escuro' },
] as const

const SITUACAO_PARECIDA = { ERRO: 'atrasado', AVISO: 'a vencer', OK: 'pago' }

const NOVO: EstiloEntrada = { nome: '', base: 'escuro', cor: '#6D28D9' }

/** A cor no formato da API, ou nada enquanto ela não está completa. */
function corCompleta(cor: string): string | null {
  const limpa = cor.trim()
  return /^#[0-9a-f]{6}$/i.test(limpa) ? limpa.toUpperCase() : null
}

const ativosPrimeiro = (lista: EstiloDaGestao[]) => [
  ...lista.filter((estilo) => estilo.ativo),
  ...lista.filter((estilo) => !estilo.ativo),
]

const idDoEditar = (id: string) => `editar-estilo-${id}`

interface RespostaDaPrevia {
  pedido: string
  base: EstiloEntrada['base']
  previa?: PreviaDoEstilo
  falha?: unknown
}

/** As cores que a API calcula para o que está no formulário. A resposta de uma cor antiga é descartada. */
function usePrevia(base: EstiloEntrada['base'], cor: string | null) {
  const [resposta, definirResposta] = useState<RespostaDaPrevia | null>(null)
  const [tentativa, definirTentativa] = useState(0)
  const pedido = `${base} ${cor}`

  useEffect(() => {
    if (!cor) return
    let ativo = true
    const espera = setTimeout(() => {
      marcaApi
        .previaDoEstilo(base, cor)
        .then((previa) => ativo && definirResposta({ pedido, base, previa }))
        .catch((falha: unknown) => ativo && definirResposta({ pedido, base, falha }))
    }, PAUSA_DA_PREVIA_MS)
    return () => {
      ativo = false
      clearTimeout(espera)
    }
  }, [base, cor, pedido, tentativa])

  return {
    resposta,
    calculando: cor !== null && resposta?.pedido !== pedido,
    tentarDeNovo: () => {
      definirResposta(null)
      definirTentativa((atual) => atual + 1)
    },
  }
}

/** O Início com dados de exemplo fixos. É uma figura: nada nela recebe o foco nem lê valores do clube. */
function FiguraDoInicio({
  base,
  previa,
  calculando,
}: {
  base: EstiloEntrada['base']
  previa: PreviaDoEstilo
  calculando: boolean
}) {
  const cores = {
    ...MARCA_PADRAO_NEUTRA.temas[base],
    ...previa.tokens,
    '--marca-no-destaque': previa.marca_no_destaque,
  } as CSSProperties
  return (
    <div
      role="img"
      aria-label="Prévia do Início nas cores deste estilo, com dados de exemplo"
      aria-busy={calculando}
      className="previa-do-inicio"
      data-fundo={base}
      style={cores}
    >
      <div className="previa-do-inicio-topo">
        <strong>Olá, Tesouraria.</strong>
        <span className="ds-botao ds-botao--primario">Pedir gasto</span>
      </div>
      <Destaque rotulo="Saldo livre hoje" valor="R$ 43.771,50">
        <BarraProporcional
          ariaLabel="Saldo de exemplo"
          segmentos={[
            { tom: 'marca', percentual: 97 },
            { tom: 'aviso', percentual: 3 },
          ]}
        />
        <dl className="ds-destaque-medidas">
          <Medida rotulo="Comprometido" valor="R$ 1.050,00" tom="aviso" />
          <Medida rotulo="Saldo acumulado" valor="R$ 44.821,50" />
        </dl>
      </Destaque>
      <div className="ds-cartao">
        <div className="mes-com-anel">
          <Anel milesimos={855} rotulo="entradas" ariaLabel="Mês de exemplo" />
          <dl className="mes-valores">
            <Medida grande rotulo="Entradas" valor="R$ 1.475,50" tom="ok" />
            <Medida grande rotulo="Saídas" valor="R$ 250,00" tom="erro" />
          </dl>
        </div>
        <span className="previa-do-inicio-link">Ver os lançamentos do mês</span>
      </div>
      <div className="ds-cartao">
        <LinhaDeItem
          tag="div"
          icone="carteira"
          titulo="Pagamentos a validar"
          detalhe="1 pagamento"
          valor="R$ 125,50"
        />
        <LinhaDeItem
          tag="div"
          icone="alerta"
          tom="erro"
          titulo="Inadimplência"
          detalhe="4 cobranças atrasadas"
          valor="R$ 380,00"
        />
      </div>
    </div>
  )
}

/** O que a pessoa precisa saber da cor antes de salvar. Nada aqui impede o envio. */
function AvisosDaCor({ previa }: { previa?: PreviaDoEstilo }) {
  return (
    <div aria-live="polite" className="avisos-da-cor">
      {previa?.cor_ajustada && (
        <p className="ajuda">Para dar leitura, os textos usam um tom ajustado desta cor.</p>
      )}
      {previa?.sinal_parecido && (
        <p className="alerta alerta--aviso">
          Esta cor é parecida com a de "{SITUACAO_PARECIDA[previa.sinal_parecido]}". Você pode usar, mas ela
          pode confundir.
        </p>
      )}
    </div>
  )
}

function CampoDaCor({
  valor,
  completa,
  erros,
  aoMudar,
}: {
  valor: string
  completa: string | null
  erros?: string[]
  aoMudar: (cor: string) => void
}) {
  const id = useId()
  // O seletor do navegador não aceita cor incompleta: fica na última que foi.
  const [ultima, definirUltima] = useState(completa ?? NOVO.cor)
  if (completa && completa !== ultima) definirUltima(completa)
  return (
    <div className="campo">
      <label htmlFor={id}>Cor principal</label>
      <div className="marca-cor-par">
        <input
          type="color"
          aria-label="Escolher a cor na paleta"
          value={ultima.toLowerCase()}
          onChange={(evento) => aoMudar(evento.target.value.toUpperCase())}
        />
        <input
          id={id}
          type="text"
          value={valor}
          onChange={(evento) => aoMudar(evento.target.value)}
          maxLength={7}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!!erros?.length}
          aria-describedby={erros?.length ? `${id}-erros` : undefined}
        />
      </div>
      <MensagensDoCampo id={`${id}-erros`} erros={erros} />
    </div>
  )
}

function CampoDoFundo({
  valor,
  erros,
  aoMudar,
}: {
  valor: EstiloEntrada['base']
  erros?: string[]
  aoMudar: (base: EstiloEntrada['base']) => void
}) {
  const id = useId()
  return (
    <div className="campo">
      <span id={id} className="campo-rotulo">
        Fundo
      </span>
      <div className="seletor-tema seletor-de-fundo" role="group" aria-labelledby={id}>
        {FUNDOS.map(({ codigo, rotulo }) => (
          <button
            key={codigo}
            type="button"
            aria-pressed={valor === codigo}
            className={valor === codigo ? 'ativo' : undefined}
            onClick={() => aoMudar(codigo)}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <MensagensDoCampo id={`${id}-erros`} erros={erros} />
    </div>
  )
}

function LinhaDoEstilo({
  estilo,
  emEdicao,
  ocupado,
  aoEditar,
  aoDesativar,
  aoReativar,
}: {
  estilo: EstiloDaGestao
  emEdicao: boolean
  ocupado: boolean
  aoEditar: () => void
  aoDesativar: () => void
  aoReativar: () => void
}) {
  return (
    <li aria-label={estilo.nome} className="linha-do-estilo">
      <div className="linha-do-estilo-nome">
        <span className="amostra-de-cor" style={{ background: estilo.cor }} aria-hidden="true" />
        <span>
          <strong>{estilo.nome}</strong>
          <span className="ds-linha-detalhe">Fundo {estilo.base}</span>
        </span>
        <SeloDeSituacao tom={estilo.ativo ? 'ok' : 'neutro'}>
          {estilo.ativo ? 'Ativo' : 'Desativado'}
        </SeloDeSituacao>
      </div>
      <div className="grupo-botoes">
        {emEdicao ? (
          <SeloDeSituacao tom="marca">Em edição</SeloDeSituacao>
        ) : (
          <Botao
            id={idDoEditar(estilo.id)}
            tamanho="pequeno"
            aria-label={`Editar ${estilo.nome}`}
            disabled={ocupado}
            onClick={aoEditar}
          >
            Editar
          </Botao>
        )}
        {estilo.ativo ? (
          <Botao
            key="desativar"
            variante="perigo"
            tamanho="pequeno"
            aria-label={`Desativar ${estilo.nome}`}
            disabled={ocupado}
            onClick={aoDesativar}
          >
            Desativar
          </Botao>
        ) : (
          <Botao
            key="reativar"
            tamanho="pequeno"
            aria-label={`Reativar ${estilo.nome}`}
            disabled={ocupado}
            onClick={aoReativar}
          >
            Reativar
          </Botao>
        )}
      </div>
    </li>
  )
}

/** Criar, editar, desativar e reativar os estilos do clube, que aparecem para todos escolherem. */
export function EstilosDoClube() {
  const { estiloAtual, recarregarMarca } = useMarca()
  const [lista, definirLista] = useState<EstiloDaGestao[] | null>(null)
  const { erro: falhaDaCarga, definirErro: definirFalhaDaCarga, tentativa, tentarDeNovo } = useErroDaLista()
  const [emEdicao, definirEmEdicao] = useState<string | null>(null)
  const [rascunho, definirRascunho] = useState<EstiloEntrada>(NOVO)
  const [erro, definirErro] = useState<{ noFormulario: boolean; falha: unknown } | null>(null)
  const [mensagem, definirMensagem] = useState<string | null>(null)
  // Um objeto novo a cada vez: o mesmo lugar pode receber o foco de novo.
  const [foco, definirFoco] = useState<{ estilo: string | null } | null>(null)
  const campoDoNome = useRef<HTMLInputElement>(null)
  const chave = useChaveDeEnvio()
  const { enviando, travar } = useTravaDeEnvio()
  const { pedirConfirmacao, dialogo } = useConfirmacao()
  const { avisos, antesDeDescartar, terminou, dialogo: dialogoDoDescarte } = useDescarte()
  const pedir = useOrdemDasRespostas()

  const ler = useCallback(() => {
    const ehAtual = pedir()
    return marcaApi.estilos().then((itens) => {
      if (ehAtual()) definirLista(itens)
    })
  }, [pedir])

  useEffect(() => {
    ler().catch(definirFalhaDaCarga)
  }, [ler, tentativa, definirFalhaDaCarga])

  useEffect(() => {
    if (!foco) return
    const alvo = foco.estilo ? document.getElementById(idDoEditar(foco.estilo)) : campoDoNome.current
    alvo?.focus()
  }, [foco])

  const ativos = lista?.filter((estilo) => estilo.ativo).length ?? 0
  const formularioAberto = lista !== null && (emEdicao !== null || ativos < LIMITE_DE_ATIVOS)
  const cor = corCompleta(rascunho.cor)
  const { resposta, calculando, tentarDeNovo: pedirPreviaDeNovo } = usePrevia(
    rascunho.base,
    formularioAberto ? cor : null,
  )

  function mudar(parte: Partial<EstiloEntrada>) {
    definirRascunho((atual) => ({ ...atual, ...parte }))
  }

  /** Grava, põe o resultado na lista e leva o foco a ele: o botão usado pode ter saído da tela. */
  function gravar(
    noFormulario: boolean,
    enviar: () => Promise<EstiloDaGestao>,
    aoGravar: (salvo: EstiloDaGestao) => void,
  ) {
    return travar(async () => {
      definirErro(null)
      definirMensagem(null)
      const ehAtual = pedir()
      try {
        const salvo = await enviar()
        // A leitura da lista que foi pedida antes e ainda não chegou é mais velha que esta resposta.
        ehAtual()
        definirLista((atual) => {
          const itens = atual ?? []
          const existe = itens.some((item) => item.id === salvo.id)
          return ativosPrimeiro(
            existe ? itens.map((item) => (item.id === salvo.id ? salvo : item)) : [...itens, salvo],
          )
        })
        aoGravar(salvo)
        definirFoco({ estilo: salvo.id })
      } catch (falha) {
        definirErro({ noFormulario, falha })
        // A recusa por vaga ou nome, ou a falta de resposta, diz que a lista da tela pode estar velha.
        if (!(falha instanceof ApiError && falha.code === 'VALIDATION_ERROR')) ler().catch(() => undefined)
      }
    })
  }

  function salvar(evento: FormEvent) {
    evento.preventDefault()
    const dados = { ...rascunho, cor: cor ?? rascunho.cor }
    const eraNovo = emEdicao === null
    avisos.aoEnviar(true)
    void gravar(
      true,
      () => (emEdicao ? marcaApi.editarEstilo(emEdicao, dados) : marcaApi.criarEstilo(chave, dados)),
      (salvo) => {
        terminou()
        definirEmEdicao(null)
        definirRascunho(NOVO)
        definirMensagem(`"${salvo.nome}" salvo.${eraNovo ? ' Quem quiser já pode escolher.' : ''}`)
        void recarregarMarca()
      },
    ).finally(() => avisos.aoEnviar(false))
  }

  function editar(estilo: EstiloDaGestao) {
    antesDeDescartar(() => {
      definirErro(null)
      definirMensagem(null)
      definirEmEdicao(estilo.id)
      definirRascunho({ nome: estilo.nome, base: estilo.base, cor: estilo.cor })
      definirFoco({ estilo: null })
    })
  }

  function cancelar() {
    antesDeDescartar(() => {
      definirErro(null)
      definirFoco({ estilo: emEdicao })
      definirEmEdicao(null)
      definirRascunho(NOVO)
    })
  }

  function desativar(estilo: EstiloDaGestao) {
    // Quem usa o estilo recebe o aviso da moldura; dizer aqui também seria avisar duas vezes.
    const emUso = estiloAtual?.id === estilo.id
    const dizer = () => definirMensagem(`"${estilo.nome}" foi desativado.`)
    pedirConfirmacao({
      rotulo: 'Desativar',
      texto: DESATIVAR_ESTILO(estilo.nome, estilo.base),
      perigo: true,
      acao: () =>
        gravar(
          false,
          () => marcaApi.desativarEstilo(estilo.id),
          () => {
            if (!emUso) dizer()
            void recarregarMarca().then((releu) => {
              if (emUso && !releu) dizer()
            })
          },
        ),
    })
  }

  function reativar(estilo: EstiloDaGestao) {
    void gravar(
      false,
      () => marcaApi.reativarEstilo(estilo.id),
      () => {
        definirMensagem(`"${estilo.nome}" foi reativado. Quem quiser já pode escolher.`)
        void recarregarMarca()
      },
    )
  }

  const campos = erro?.noFormulario ? errosPorCampo(erro.falha) : {}
  const textoDoErro = (noFormulario: boolean) =>
    erro?.noFormulario === noFormulario ? mensagemDoErro(erro.falha) : null

  return (
    <Pagina
      titulo="Estilos do clube"
      subtitulo="Cada pessoa escolhe, no aparelho dela, entre Claro, Escuro, Neutro e os estilos em uso."
      voltar={{ para: '/admin/marca', texto: 'Personalização' }}
    >
      {!lista ? (
        <CargaDoItem falha={falhaDaCarga} aoTentar={tentarDeNovo} />
      ) : (
        <div className={formularioAberto ? 'estilos-grade estilos-grade--com-previa' : 'estilos-grade'}>
          <Cartao titulo={emEdicao ? 'Editar estilo' : 'Novo estilo'} className="estilos-formulario">
            {formularioAberto ? (
              <form
                aria-label={emEdicao ? 'Editar estilo' : 'Novo estilo'}
                onSubmit={salvar}
                onChange={avisos.aoPreencher}
              >
                <Campo
                  ref={campoDoNome}
                  rotulo="Nome"
                  dica={DICA_DO_NOME}
                  value={rascunho.nome}
                  aoMudar={(nome) => mudar({ nome })}
                  erros={campos.nome}
                  maxLength={TAMANHO_DO_NOME}
                  autoComplete="off"
                />
                <CampoDoFundo
                  valor={rascunho.base}
                  erros={campos.base}
                  aoMudar={(base) => {
                    avisos.mexeu()
                    mudar({ base })
                  }}
                />
                <CampoDaCor
                  valor={rascunho.cor}
                  completa={cor}
                  erros={campos.cor}
                  aoMudar={(nova) => mudar({ cor: nova })}
                />
                <AvisosDaCor previa={resposta?.previa} />
                <Alerta>{textoDoErro(true)}</Alerta>
                <div className="grupo-botoes">
                  <Botao type="submit" variante="primario" disabled={enviando}>
                    Salvar estilo
                  </Botao>
                  {emEdicao && (
                    <Botao disabled={enviando} onClick={cancelar}>
                      Cancelar
                    </Botao>
                  )}
                </div>
              </form>
            ) : (
              <>
                <Alerta>{textoDoErro(true)}</Alerta>
                <p>Já há dois estilos em uso. Desative um para criar ou reativar outro.</p>
                {erro?.noFormulario && (
                  <p className="ajuda">O que você digitou continua guardado nesta tela.</p>
                )}
              </>
            )}
          </Cartao>

          {formularioAberto && (
            <section aria-label="Prévia" className="estilos-previa">
              {resposta?.previa ? (
                <FiguraDoInicio base={resposta.base} previa={resposta.previa} calculando={calculando} />
              ) : resposta ? (
                <FalhaComNovaTentativa aoTentar={pedirPreviaDeNovo}>
                  {`Não foi possível mostrar a prévia. ${mensagemDoErro(resposta.falha)}`}
                </FalhaComNovaTentativa>
              ) : (
                <p className="ajuda">Calculando a prévia…</p>
              )}
              {!cor && <p className="ajuda">A prévia mostra a última cor completa, no formato #RRGGBB.</p>}
            </section>
          )}

          <Cartao
            titulo="Estilos criados"
            subtitulo={`${ativos} de ${LIMITE_DE_ATIVOS} em uso`}
            className="estilos-lista"
          >
            <Alerta>{textoDoErro(false)}</Alerta>
            <Alerta variante="ok">{mensagem}</Alerta>
            {lista.length === 0 ? (
              <EstadoVazio>Nenhum estilo criado ainda.</EstadoVazio>
            ) : (
              <ul className="lista-limpa">
                {lista.map((estilo) => (
                  <LinhaDoEstilo
                    key={estilo.id}
                    estilo={estilo}
                    emEdicao={estilo.id === emEdicao}
                    ocupado={enviando}
                    aoEditar={() => editar(estilo)}
                    aoDesativar={() => desativar(estilo)}
                    aoReativar={() => reativar(estilo)}
                  />
                ))}
              </ul>
            )}
          </Cartao>
        </div>
      )}
      {dialogo}
      {dialogoDoDescarte}
    </Pagina>
  )
}
