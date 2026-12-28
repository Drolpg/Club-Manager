import {
  useEffect,
  useId,
  useRef,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, recusouOPedido } from './api/client'
import type { NomeDaExplicacao } from './explicacoes'
import { mensagemDoErro } from './mensagens'
import { Botao, ComInformacao } from './ui'
import { useTemVolta } from './useVoltar'

/**
 * Volta à tela de onde a pessoa veio, com o filtro dela; quem chegou direto pelo link vai ao destino dado.
 */
function LinkDeVoltar({ para, texto }: { para: string; texto: string }) {
  const navegar = useNavigate()
  const temVolta = useTemVolta()
  return (
    <Link
      to={para}
      className="pagina-voltar"
      onClick={(evento) => {
        // Com Ctrl ou parecido, o navegador abre o destino em outra aba.
        if (!temVolta || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return
        evento.preventDefault()
        void navegar(-1)
      }}
    >
      {temVolta ? 'Voltar' : texto}
    </Link>
  )
}

export function Pagina({
  titulo,
  subtitulo,
  voltar,
  acoes,
  children,
}: {
  titulo: string
  subtitulo?: string
  /** O caminho de volta, acima do título, para quem não veio de outra tela do site. */
  voltar?: { para: string; texto: string }
  acoes?: ReactNode
  children: ReactNode
}) {
  return (
    <main className="pagina">
      <div className="pagina-cabecalho">
        <div>
          {voltar && <LinkDeVoltar {...voltar} />}
          <h1>{titulo}</h1>
          {subtitulo && <p className="pagina-subtitulo">{subtitulo}</p>}
        </div>
        {acoes && <div className="pagina-acoes">{acoes}</div>}
      </div>
      {children}
    </main>
  )
}

export type VarianteDeAlerta = 'erro' | 'ok' | 'aviso' | 'info'

export function Alerta({
  variante = 'erro',
  children,
}: {
  variante?: VarianteDeAlerta
  children: ReactNode
}) {
  if (!children) return null
  const papel = variante === 'erro' ? 'alert' : 'status'
  return (
    <p role={papel} className={`alerta alerta--${variante}`}>
      {children}
    </p>
  )
}

/**
 * O que falhou e o botão para repetir: a lista que não carregou não pode parecer vazia. Sem texto, nada
 * falhou, e nada aparece.
 */
export function FalhaComNovaTentativa({ children, aoTentar }: { children: ReactNode; aoTentar: () => void }) {
  if (!children) return null
  return (
    <div className="grupo-opcoes">
      <Alerta>{children}</Alerta>
      <Botao type="button" tamanho="pequeno" onClick={aoTentar}>
        Tentar de novo
      </Botao>
    </div>
  )
}

/** A API disse que o item não existe ou não é para esta pessoa: pedir de novo daria a mesma resposta. */
const naoAdiantaTentar = (falha: unknown) =>
  recusouOPedido(falha) && falha instanceof ApiError && [403, 404].includes(falha.status)

/** O lugar do item que ainda não chegou: a espera ou a falha da primeira carga, com a nova tentativa. */
export function CargaDoItem({
  falha,
  aoTentar,
  complemento,
}: {
  falha: unknown
  aoTentar: () => void
  /** O que a tela sabe da falha, além da mensagem. */
  complemento?: string
}) {
  if (!falha) return <p>Carregando…</p>
  const texto = [mensagemDoErro(falha), complemento].filter(Boolean).join(' ')
  if (naoAdiantaTentar(falha)) return <Alerta>{texto}</Alerta>
  return <FalhaComNovaTentativa aoTentar={aoTentar}>{texto}</FalhaComNovaTentativa>
}

/** O que há de errado no campo: o aviso do site, na hora, e a recusa da API. A frase igual sai uma vez. */
export function MensagensDoCampo({
  id,
  aviso,
  erros = [],
}: {
  id: string
  aviso?: string
  erros?: string[]
}) {
  if (!aviso && !erros.length) return null
  return (
    <div id={id}>
      {aviso && (
        <p role="alert" className="erro-de-campo">
          {aviso}
        </p>
      )}
      {erros.filter((erro) => erro !== aviso).map((erro) => (
        <p key={erro} className="erro-de-campo">
          {erro}
        </p>
      ))}
    </div>
  )
}

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>
  rotulo: string
  explicacao?: NomeDaExplicacao
  /** O que a pessoa precisa saber antes de preencher. */
  dica?: string
  /** O que a tela já vê de errado, antes do envio. */
  aviso?: string
  erros?: string[]
  aoMudar: (valor: string) => void
}

export function Campo({ rotulo, explicacao, dica, aviso, erros, aoMudar, ...resto }: CampoProps) {
  const id = useId()
  const comProblema = !!aviso || !!erros?.length
  const descricao = [dica && `${id}-dica`, comProblema && `${id}-erros`].filter(Boolean).join(' ')
  return (
    <div className="campo">
      <ComInformacao sobre={explicacao}>
        <label htmlFor={id}>{rotulo}</label>
      </ComInformacao>
      <input
        id={id}
        onChange={(evento) => aoMudar(evento.target.value)}
        aria-invalid={comProblema}
        aria-describedby={descricao || undefined}
        {...resto}
      />
      {dica && (
        <p id={`${id}-dica`} className="ajuda">
          {dica}
        </p>
      )}
      <MensagensDoCampo id={`${id}-erros`} aviso={aviso} erros={erros} />
    </div>
  )
}

/** O arquivo de um comprovante. Antes de escolher, a pessoa lê o que cobrir (RF-186). */
export function CampoDeComprovante({
  rotulo,
  aoEscolher,
}: {
  rotulo: string
  aoEscolher: (arquivo: File | null) => void
}) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <p id={`${id}-aviso`} className="ajuda">
        Antes de anexar, cubra CPF, agência e conta, seus ou de outra pessoa. Deixe à vista a data, o valor, quem
        recebeu e o código da transação. O sistema não cobre nada, e o arquivo enviado não pode ser apagado nem
        trocado.
      </p>
      <input
        id={id}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp"
        aria-describedby={`${id}-aviso`}
        onChange={(evento) => aoEscolher(evento.target.files?.[0] ?? null)}
      />
    </div>
  )
}

interface AreaDeTextoProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  rotulo: string
  erros?: string[]
  aoMudar: (valor: string) => void
}

export function AreaDeTexto({ rotulo, erros, aoMudar, ...resto }: AreaDeTextoProps) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <textarea
        id={id}
        rows={4}
        onChange={(evento) => aoMudar(evento.target.value)}
        aria-invalid={!!erros?.length}
        {...resto}
      />
      {erros?.map((erro) => (
        <p key={erro} className="erro-de-campo">
          {erro}
        </p>
      ))}
    </div>
  )
}

interface SelecaoProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  rotulo: string
  explicacao?: NomeDaExplicacao
  erros?: string[]
  aoMudar: (valor: string) => void
}

export function Selecao({ rotulo, explicacao, erros, aoMudar, children, ...resto }: SelecaoProps) {
  const id = useId()
  return (
    <div className="campo">
      <ComInformacao sobre={explicacao}>
        <label htmlFor={id}>{rotulo}</label>
      </ComInformacao>
      <select
        id={id}
        onChange={(evento) => aoMudar(evento.target.value)}
        aria-invalid={!!erros?.length}
        aria-describedby={erros?.length ? `${id}-erros` : undefined}
        {...resto}
      >
        {children}
      </select>
      <MensagensDoCampo id={`${id}-erros`} erros={erros} />
    </div>
  )
}

/**
 * Um filtro por item cadastrado. O endereço pode trazer um que saiu das opções: ele aparece como "Fora da
 * lista", e não como se nada estivesse filtrado, para a pessoa ver e poder tirar.
 */
export function SelecaoDeFiltro({
  rotulo,
  todos = 'Todas',
  opcoes,
  valor = '',
  aoMudar,
}: {
  rotulo: string
  todos?: string
  opcoes: { id: string; nome: string }[] | null | undefined
  valor?: string
  aoMudar: (id: string | undefined) => void
}) {
  return (
    <Selecao rotulo={rotulo} value={valor} aoMudar={(id) => aoMudar(id || undefined)}>
      <option value="">{todos}</option>
      {valor && !opcoes?.some((opcao) => opcao.id === valor) && <option value={valor}>Fora da lista</option>}
      {opcoes?.map((opcao) => (
        <option key={opcao.id} value={opcao.id}>
          {opcao.nome}
        </option>
      ))}
    </Selecao>
  )
}

/** Quem vê os dados e a quem pedir correção (RF-185). O aplicativo mostra o mesmo texto. */
export function AvisoDePrivacidade() {
  return (
    <section className="aviso">
      <h2>Seus dados no Club Manager</h2>
      <p>
        Para você participar da gestão do clube, guardamos seu nome, nome de usuário e e-mail. Eles são usados
        para identificar você nas decisões e nos registros financeiros, para o login e para avisos do sistema. O
        telefone é opcional, serve para contato, e nas telas só você e o administrador o veem. Os avisos por
        e-mail podem levar nomes, valores e textos dos registros.
      </p>
      <p>
        Se você usar o aplicativo no celular, guardamos também o modelo e o sistema do aparelho e quando ele foi
        usado pela última vez, para você ou o administrador poderem encerrar o acesso de um aparelho perdido.
      </p>
      <p>
        Se você permitir as notificações do aplicativo, guardamos o endereço de entrega do seu celular enquanto
        você estiver conectado nele. Os avisos passam pelo serviço de notificações do Google, só com um título e
        um texto curtos, sem valores nem nomes.
      </p>
      <p>
        Os outros diretores veem seu nome nas decisões e nos registros. Quem tem cargo no clube e o administrador
        veem também as cobranças e as dívidas de todos, inclusive as suas: valor, vencimento, atraso,
        questionamentos e justificativas.
      </p>
      <p>
        O comprovante de uma cobrança sua é visto por você, por quem valida pagamentos e pelo administrador. O de
        um gasto é visto pelo administrador e por todos que têm cargo. Seu perfil completo só é visto por você e
        pelo administrador.
      </p>
      <p>
        As ações feitas no sistema ficam registradas, porque a rastreabilidade é o propósito dele. Se você deixar a
        diretoria, sua conta é desativada e o histórico é mantido.
      </p>
      <p>
        Depois que a conta for desativada, e sem nada seu em andamento, você pode pedir ao administrador que
        ela seja anonimizada. Saem do cadastro o seu nome, o nome de usuário, o e-mail, o telefone e o
        modelo dos aparelhos. Os registros financeiros e as decisões continuam, sem o seu nome. O que alguém
        escreveu ou anexou, como um comprovante, fica como está e ainda pode citar você. As cópias de
        segurança já feitas guardam os dados até vencerem.
      </p>
      <p>
        Para ver seus dados, pedir uma correção ou pedir a anonimização, fale com o administrador do clube.
      </p>
    </section>
  )
}

interface GoogleAccounts {
  accounts: {
    id: {
      initialize: (opcoes: { client_id: string; callback: (resposta: { credential: string }) => void }) => void
      renderButton: (elemento: HTMLElement, opcoes: Record<string, unknown>) => void
    }
  }
}

const SCRIPT_DO_GOOGLE = 'https://accounts.google.com/gsi/client'

function carregarGoogle(): Promise<GoogleAccounts> {
  const jaCarregado = (globalThis as { google?: GoogleAccounts }).google
  if (jaCarregado) return Promise.resolve(jaCarregado)
  return new Promise((resolver, rejeitar) => {
    const script = document.createElement('script')
    script.src = SCRIPT_DO_GOOGLE
    script.async = true
    script.onload = () => resolver((globalThis as { google?: GoogleAccounts }).google as GoogleAccounts)
    script.onerror = () => rejeitar(new Error('Não foi possível carregar o Google.'))
    document.head.appendChild(script)
  })
}

/** Botão "Entrar com o Google". Só aparece quando o clube configurou o ID de cliente. */
export function BotaoGoogle({
  clientId,
  aoReceber,
}: {
  clientId: string | null
  aoReceber: (credencial: string) => void
}) {
  const alvo = useRef<HTMLDivElement>(null)
  // Guarda sempre a função mais recente, sem recriar o botão do Google a cada renderização.
  const retorno = useRef(aoReceber)
  useEffect(() => {
    retorno.current = aoReceber
  })

  useEffect(() => {
    if (!clientId) return
    let ativo = true
    carregarGoogle()
      .then((google) => {
        if (!ativo || !alvo.current) return
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (resposta) => retorno.current(resposta.credential),
        })
        google.accounts.id.renderButton(alvo.current, { theme: 'outline', size: 'large', locale: 'pt-BR' })
      })
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [clientId])

  if (!clientId) return null
  return <div ref={alvo} data-testid="botao-google" className="botao-google" />
}
