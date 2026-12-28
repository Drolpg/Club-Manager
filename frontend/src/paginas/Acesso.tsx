import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { acesso } from '../api/acesso'
import { ApiError } from '../api/client'
import {
  Alerta,
  AvisoDePrivacidade,
  BotaoGoogle,
  Campo,
  FalhaComNovaTentativa,
  Pagina,
} from '../componentes'
import { destinoInterno } from '../destino'
import { useMarcaOpcional } from '../marca'
import { errosPorCampo, mensagemDoErro } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { useSessao } from '../sessao'
import { esquecerSinalDaSessao, sessaoFoiEncerrada } from '../sessaoEncerrada'
import { Botao, Cartao, IconeEscudoPadrao } from '../ui'

const DICA_DA_SENHA = 'Use pelo menos 10 caracteres, e não só números.'
const PEDIDO_NAO_ENVIADO = 'Não foi possível enviar o pedido. Tente de novo.'

/**
 * O pedido de e-mail só é dado como falho quando a rede caiu, a API falhou ou a página está velha. Toda
 * outra resposta segue com o texto neutro de sempre: mostrá-la poderia revelar se a conta existe.
 */
function pedidoFalhou(falha: unknown): boolean {
  if (!(falha instanceof ApiError)) return false
  return falha.status === 0 || falha.status >= 500 || falha.code === 'CSRF_FAILED'
}

export function Entrar() {
  const { usuario, definirUsuario, googleClientId } = useSessao()
  const contextoMarca = useMarcaOpcional()
  const marca = contextoMarca?.marca
  const navegar = useNavigate()
  const destino = destinoInterno((useLocation().state as { destino?: unknown } | null)?.destino)
  const [identificador, definirIdentificador] = useState('')
  const [senha, definirSenha] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const [reenviado, definirReenviado] = useState(false)
  const [reenvioFalhou, definirReenvioFalhou] = useState(false)
  const [encerrada, definirEncerrada] = useState(sessaoFoiEncerrada)

  // Nesta própria tela recarregada, o fim da sessão só se sabe quando a API responde.
  if (!encerrada && sessaoFoiEncerrada()) definirEncerrada(true)

  // Diz uma vez só: na próxima visita a esta tela, já não é novidade.
  useEffect(() => {
    if (sessaoFoiEncerrada()) esquecerSinalDaSessao()
  }, [usuario])

  async function concluir(pedido: Promise<{ usuario: Parameters<typeof definirUsuario>[0] }>) {
    definirErro(null)
    definirReenviado(false)
    definirReenvioFalhou(false)
    try {
      definirUsuario((await pedido).usuario)
      // Troca a tela de entrar pelo destino: "Voltar" não traz a pessoa de volta a ela.
      navegar(destino, { replace: true })
    } catch (falha) {
      definirErro(falha)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void concluir(acesso.entrar(identificador, senha))
  }

  async function reenviar() {
    definirReenvioFalhou(false)
    let falhou = false
    try {
      await acesso.reenviarVerificacao(identificador)
    } catch (falha) {
      falhou = pedidoFalhou(falha)
    }
    definirErro(null)
    definirReenvioFalhou(falhou)
    definirReenviado(!falhou)
  }

  const faltaVerificar = erro instanceof ApiError && erro.code === 'EMAIL_NAO_VERIFICADO'

  return (
    <main className="entrar">
      <section className="entrar-clube" aria-label={marca?.nome_do_clube ?? 'Club Manager'}>
        <span className="ds-destaque entrar-escudo">
          {marca?.escudo_url ? <img src={marca.escudo_url} alt="" /> : <IconeEscudoPadrao />}
        </span>
        <p className="entrar-nome">{marca?.nome_do_clube ?? 'Club Manager'}</p>
        <p className="ajuda">Acesso restrito a diretores convidados</p>
      </section>

      <section className="entrar-corpo">
        <div>
          <h1>Entrar</h1>
          <p className="entrar-sub">Use seu nome de usuário ou e-mail cadastrado.</p>
        </div>
        {encerrada && (
          <Alerta variante="info">
            A sua sessão foi encerrada. Entre de novo. Se o seu e-mail foi trocado, use o novo ou o seu nome de
            usuário.
          </Alerta>
        )}
        <form className="entrar-form" onSubmit={enviar}>
          <Campo
            rotulo="Nome de usuário ou e-mail"
            value={identificador}
            aoMudar={definirIdentificador}
            autoComplete="username"
            required
          />
          <Campo
            rotulo="Senha"
            type="password"
            value={senha}
            aoMudar={definirSenha}
            autoComplete="current-password"
            required
          />
          <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
          {faltaVerificar && (
            <Botao type="button" onClick={() => void reenviar()}>
              Reenviar o link de verificação
            </Botao>
          )}
          {reenvioFalhou && (
            <FalhaComNovaTentativa aoTentar={() => void reenviar()}>
              {PEDIDO_NAO_ENVIADO}
            </FalhaComNovaTentativa>
          )}
          {reenviado && (
            <p>Se o seu usuário aguarda verificação, enviamos outro link para o e-mail dele.</p>
          )}
          <Botao type="submit" variante="primario" bloco>
            Entrar
          </Botao>
        </form>
        {googleClientId && (
          <>
            <div className="entrar-divisor">ou</div>
            <BotaoGoogle
              clientId={googleClientId}
              aoReceber={(credencial) => void concluir(acesso.entrarComGoogle(credencial))}
            />
          </>
        )}
        <p className="entrar-rodape">
          <Link to="/recuperar-senha">Esqueci a senha</Link>
        </p>
      </section>

      <footer className="entrar-pe">
        {marca?.simbolo_secundario_url && <img src={marca.simbolo_secundario_url} alt="" />}
        <p className="ajuda">Governança financeira, aprovações e calendário da diretoria.</p>
        <p className="ajuda">
          <Link to="/privacidade">Privacidade</Link>
        </p>
      </footer>
    </main>
  )
}

function nomeNaCredencial(credencial: string): string {
  // Só para preencher o campo: a API é quem valida a credencial e decide o e-mail.
  try {
    const dados = JSON.parse(atob(credencial.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof dados.name === 'string' ? dados.name : ''
  } catch {
    return ''
  }
}

type SituacaoDoConvite = 'consultando' | 'valido' | 'invalido' | 'falhou' | 'enviado'

export function CadastroPorConvite() {
  const { token = '' } = useParams()
  const { definirUsuario, googleClientId } = useSessao()
  const navegar = useNavigate()
  const [situacao, definirSituacao] = useState<SituacaoDoConvite>('consultando')
  const [falhaDaConsulta, definirFalhaDaConsulta] = useState<unknown>(null)
  const [tentativa, definirTentativa] = useState(0)
  const [credencial, definirCredencial] = useState<string | null>(null)
  const [dados, definirDados] = useState({ nome: '', nome_de_usuario: '', telefone: '', email: '', senha: '' })
  const [erro, definirErro] = useState<unknown>(null)

  useEffect(() => {
    let ativo = true
    acesso
      .consultarConvite(token)
      .then(() => ativo && definirSituacao('valido'))
      .catch((falha: unknown) => {
        if (!ativo) return
        // Só a API sabe se o convite vale: queda de rede e o resto pedem outra tentativa, não outro convite.
        const recusado = falha instanceof ApiError && falha.code === 'CONVITE_INVALIDO'
        definirFalhaDaConsulta(falha)
        definirSituacao(recusado ? 'invalido' : 'falhou')
      })
    return () => {
      ativo = false
    }
  }, [token, tentativa])

  function tentarDeNovo() {
    definirSituacao('consultando')
    definirTentativa((atual) => atual + 1)
  }

  const protecao = useProtecao()
  const mudar = (campo: keyof typeof dados) => (valor: string) => definirDados((atual) => ({ ...atual, [campo]: valor }))

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    definirErro(null)
    try {
      if (credencial) {
        const { email: _email, ...semEmail } = dados
        const sessao = await acesso.cadastrarComGoogle({ token, credencial, ...semEmail })
        protecao.terminou()
        definirUsuario(sessao.usuario)
        navegar('/')
      } else {
        await acesso.cadastrar({ token, ...dados })
        protecao.terminou()
        definirSituacao('enviado')
      }
    } catch (falha) {
      definirErro(falha)
    }
  }

  if (situacao === 'consultando') {
    return (
      <Pagina titulo="Cadastro">
        <Cartao className="cartao-acesso">
          <p>Conferindo o convite…</p>
        </Cartao>
      </Pagina>
    )
  }
  if (situacao === 'falhou') {
    return (
      <Pagina titulo="Cadastro">
        <Cartao className="cartao-acesso">
          <p>Não foi possível conferir o convite.</p>
          <FalhaComNovaTentativa aoTentar={tentarDeNovo}>
            {mensagemDoErro(falhaDaConsulta)}
          </FalhaComNovaTentativa>
        </Cartao>
      </Pagina>
    )
  }
  if (situacao === 'invalido') {
    return (
      <Pagina titulo="Cadastro">
        <Cartao className="cartao-acesso">
          <Alerta>Convite inválido ou expirado.</Alerta>
          <p>Peça outro convite ao administrador do clube.</p>
        </Cartao>
      </Pagina>
    )
  }
  if (situacao === 'enviado') {
    return (
      <Pagina titulo="Verifique seu e-mail">
        <Cartao className="cartao-acesso">
          <p>
            Enviamos um link para {dados.email}. Abra-o em até 24 horas para concluir o cadastro.
          </p>
          <p>
            Não chegou? Tente <Link to="/entrar">entrar</Link>: a tela oferece o reenvio.
          </p>
        </Cartao>
      </Pagina>
    )
  }

  const campos = errosPorCampo(erro)
  return (
    <Pagina titulo="Cadastro">
      <Cartao className="cartao-acesso">
        <AvisoDePrivacidade />
        <p className="ajuda">
          {/* Em outra aba: sair daqui perderia o que já foi digitado. */}
          <Link to="/privacidade" target="_blank" rel="noopener noreferrer">
            Privacidade (abre em outra aba)
          </Link>
        </p>
        {!credencial && (
          <BotaoGoogle
            clientId={googleClientId}
            aoReceber={(recebida) => {
              protecao.mexeu()
              definirCredencial(recebida)
              definirDados((atual) => ({ ...atual, nome: atual.nome || nomeNaCredencial(recebida) }))
            }}
          />
        )}
        {credencial && <p>Conta Google confirmada. Complete os dados abaixo.</p>}
        <form onSubmit={(evento) => void enviar(evento)} onChange={protecao.aoPreencher}>
          <Campo rotulo="Nome" value={dados.nome} aoMudar={mudar('nome')} erros={campos.nome} required />
          <Campo
            rotulo="Nome de usuário"
            dica="De 3 a 30 caracteres: letras sem acento, números, ponto, hífen ou sublinhado."
            value={dados.nome_de_usuario}
            aoMudar={mudar('nome_de_usuario')}
            erros={campos.nome_de_usuario}
            autoComplete="username"
            required
          />
          <Campo
            rotulo="Telefone"
            dica="Opcional. Com DDD, de 8 a 15 dígitos."
            value={dados.telefone}
            aoMudar={mudar('telefone')}
            erros={campos.telefone}
          />
          {!credencial && (
            <Campo
              rotulo="E-mail"
              type="email"
              value={dados.email}
              aoMudar={mudar('email')}
              erros={campos.email}
              required
            />
          )}
          <Campo
            rotulo="Senha"
            dica={DICA_DA_SENHA}
            type="password"
            value={dados.senha}
            aoMudar={mudar('senha')}
            erros={campos.senha}
            autoComplete="new-password"
            required
          />
          {/* Com a conta Google, o e-mail não tem campo na tela: o motivo da recusa dele sai aqui. */}
          <Alerta>{erro ? (credencial && campos.email?.[0]) || mensagemDoErro(erro) : null}</Alerta>
          <Botao type="submit" variante="primario" bloco>
            Cadastrar
          </Botao>
        </form>
      </Cartao>
    </Pagina>
  )
}

export function VerificarEmail() {
  const { token = '' } = useParams()
  const [resultado, definirResultado] = useState<'verificando' | 'ok' | unknown>('verificando')
  const [tentativa, definirTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    acesso
      .verificar(token)
      .then(() => ativo && definirResultado('ok'))
      .catch((falha: unknown) => ativo && definirResultado(falha))
    return () => {
      ativo = false
    }
  }, [token, tentativa])

  function tentarDeNovo() {
    definirResultado('verificando')
    definirTentativa((atual) => atual + 1)
  }

  if (resultado === 'verificando') {
    return (
      <Pagina titulo="Verificação">
        <Cartao className="cartao-acesso">
          <p>Verificando…</p>
        </Cartao>
      </Pagina>
    )
  }
  if (resultado === 'ok') {
    return (
      <Pagina titulo="Verificação">
        <Cartao className="cartao-acesso">
          <p>E-mail verificado. Seu cadastro está concluído.</p>
          <Link to="/entrar">Entrar</Link>
        </Cartao>
      </Pagina>
    )
  }
  const recusado = resultado instanceof ApiError && resultado.code === 'LINK_INVALIDO'
  return (
    <Pagina titulo="Verificação">
      <Cartao className="cartao-acesso">
        {recusado ? (
          <>
            <Alerta>{mensagemDoErro(resultado)}</Alerta>
            <p>
              Se você já usou este link, o e-mail está verificado: tente <Link to="/entrar">entrar</Link>. Se
              ainda faltar verificar, a tela oferece o reenvio.
            </p>
          </>
        ) : (
          <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDoErro(resultado)}</FalhaComNovaTentativa>
        )}
      </Cartao>
    </Pagina>
  )
}

export function RecuperarSenha() {
  const [email, definirEmail] = useState('')
  const [enviado, definirEnviado] = useState(false)
  const [falhou, definirFalhou] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    definirFalhou(false)
    try {
      await acesso.recuperarSenha(email)
    } catch (falha) {
      if (pedidoFalhou(falha)) {
        definirFalhou(true)
        return
      }
    }
    // A resposta é sempre a mesma, exista a conta ou não.
    definirEnviado(true)
  }

  return (
    <Pagina titulo="Recuperar a senha" voltar={{ para: '/entrar', texto: 'Voltar' }}>
      <Cartao className="cartao-acesso">
        {enviado ? (
          <p>Se houver uma conta com esse e-mail, enviamos as instruções para redefinir a senha.</p>
        ) : (
          <form onSubmit={(evento) => void enviar(evento)}>
            <Campo rotulo="E-mail" type="email" value={email} aoMudar={definirEmail} required />
            <Alerta>{falhou ? PEDIDO_NAO_ENVIADO : null}</Alerta>
            <Botao type="submit" variante="primario" bloco>
              {falhou ? 'Tentar de novo' : 'Enviar instruções'}
            </Botao>
          </form>
        )}
      </Cartao>
    </Pagina>
  )
}

export function RedefinirSenha() {
  const { token = '' } = useParams()
  const [senha, definirSenha] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const [trocada, definirTrocada] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    definirErro(null)
    try {
      await acesso.redefinirSenha(token, senha)
      definirTrocada(true)
    } catch (falha) {
      definirErro(falha)
    }
  }

  if (trocada) {
    return (
      <Pagina titulo="Nova senha">
        <Cartao className="cartao-acesso">
          <p>Senha trocada. As sessões abertas foram encerradas.</p>
          <Link to="/entrar">Entrar</Link>
        </Cartao>
      </Pagina>
    )
  }
  if (erro instanceof ApiError && erro.code === 'LINK_INVALIDO') {
    return (
      <Pagina titulo="Nova senha">
        <Cartao className="cartao-acesso">
          <Alerta>{mensagemDoErro(erro)}</Alerta>
          <p>
            <Link to="/recuperar-senha">Pedir outro link</Link>
          </p>
        </Cartao>
      </Pagina>
    )
  }
  return (
    <Pagina titulo="Nova senha">
      <Cartao className="cartao-acesso">
        <form onSubmit={(evento) => void enviar(evento)}>
          <Campo
            rotulo="Nova senha"
            dica={DICA_DA_SENHA}
            type="password"
            value={senha}
            aoMudar={definirSenha}
            erros={errosPorCampo(erro).senha}
            autoComplete="new-password"
            required
          />
          <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
          <Botao type="submit" variante="primario" bloco>
            Trocar a senha
          </Botao>
        </form>
      </Cartao>
    </Pagina>
  )
}
