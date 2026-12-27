import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { acesso, type TrocaDeEmail } from '../api/acesso'
import { ApiError } from '../api/client'
import { Alerta, Campo, FalhaComNovaTentativa, Pagina } from '../componentes'
import { Desfecho } from '../Desfecho'
import { errosPorCampo, mensagemDoErro } from '../mensagens'
import { useSessao } from '../sessao'
import { Botao, Cartao } from '../ui'
import { useTravaDeEnvio } from '../useTravaDeEnvio'

type Fim = { como: 'trocado'; email: string } | { como: 'invalido' } | { como: 'em-uso' }

/** A recusa que encerra o link, ou `null` se ainda dá para tentar com ele. */
function fimDaRecusa(falha: unknown): Fim | null {
  if (!(falha instanceof ApiError)) return null
  if (falha.code === 'EMAIL_EM_USO') return { como: 'em-uso' }
  const invalido = falha.code === 'LINK_INVALIDO' || !!errosPorCampo(falha).token
  return invalido ? { como: 'invalido' } : null
}

/** Queda ou resposta estranha depois de o pedido sair: a API pode ter trocado o e-mail. */
function semSaberSeTrocou(falha: unknown): boolean {
  if (!(falha instanceof ApiError) || falha.comChave || falha.code === 'INDISPONIVEL') return false
  return falha.status === 0 || falha.status >= 500 || falha.code === 'UNEXPECTED_RESPONSE'
}

function motivoDaFalha(falha: unknown): string {
  if (!semSaberSeTrocou(falha)) return mensagemDoErro(falha)
  return (
    'O servidor não respondeu, e a troca pode ter sido feita. Tente de novo. Se o link não valer mais, entre ' +
    'com o e-mail novo.'
  )
}

function Quadro({ children }: { children: ReactNode }) {
  return (
    <Pagina titulo="Confirmar o e-mail novo">
      <Cartao className="cartao-acesso">{children}</Cartao>
    </Pagina>
  )
}

function Resultado({ fim }: { fim: Fim }) {
  const { googleClientId } = useSessao()
  if (fim.como === 'trocado') {
    return (
      <Desfecho>
        <p>
          E-mail trocado. A conta agora usa <strong>{fim.email}</strong>.
        </p>
        <p>
          A sua sessão foi encerrada em todos os aparelhos, no site e no aplicativo. Entre de novo com o e-mail
          novo ou com o seu nome de usuário.
          {googleClientId && ' Se a conta estava ligada ao Google, essa ligação foi desfeita.'}
        </p>
        <Link to="/entrar">Entrar</Link>
      </Desfecho>
    )
  }
  if (fim.como === 'em-uso') {
    return (
      <Desfecho>
        <Alerta>
          Outra conta passou a usar este e-mail. A troca foi cancelada, e nada mudou na sua conta.
        </Alerta>
        <p>Se você ainda quer trocar o e-mail, fale com o administrador do clube.</p>
      </Desfecho>
    )
  }
  return (
    <Desfecho>
      <Alerta>Este link é inválido ou venceu.</Alerta>
      <p>
        Se você já confirmou a troca, <Link to="/entrar">entre</Link> com o e-mail novo. Se não, peça outra troca
        ao administrador do clube.
      </p>
    </Desfecho>
  )
}

function Troca({ token, aoTerminar }: { token: string; aoTerminar: (fim: Fim) => void }) {
  const [troca, definirTroca] = useState<TrocaDeEmail | null>(null)
  const [falhaDaConsulta, definirFalhaDaConsulta] = useState<unknown>(null)
  const [tentativa, definirTentativa] = useState(0)
  const [senha, definirSenha] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const campoDaSenha = useRef<HTMLInputElement>(null)
  const { senha: errosDaSenha } = errosPorCampo(erro)

  useEffect(() => {
    let ativo = true
    acesso
      .consultarTrocaDeEmail(token)
      .then((lida) => ativo && definirTroca(lida))
      .catch((falha: unknown) => {
        if (!ativo) return
        const fim = fimDaRecusa(falha)
        if (fim) aoTerminar(fim)
        else definirFalhaDaConsulta(falha)
      })
    return () => {
      ativo = false
    }
  }, [token, tentativa, aoTerminar])

  useEffect(() => {
    if (errosDaSenha) campoDaSenha.current?.focus()
    // Só quando chega outra recusa: a lista é refeita a cada desenho.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [erro])

  function tentarDeNovo() {
    definirFalhaDaConsulta(null)
    definirTentativa((atual) => atual + 1)
  }

  if (falhaDaConsulta) {
    return (
      <>
        <p>Não foi possível conferir o link.</p>
        <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDoErro(falhaDaConsulta)}</FalhaComNovaTentativa>
      </>
    )
  }
  if (!troca) return <p role="status">Conferindo o link…</p>

  const { email_novo: email, exige_senha: exigeSenha } = troca

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void travar(async () => {
      definirErro(null)
      try {
        await acesso.confirmarTrocaDeEmail(token, exigeSenha ? senha : undefined)
      } catch (falha) {
        const fim = fimDaRecusa(falha)
        if (fim) aoTerminar(fim)
        else definirErro(falha)
        return
      }
      aoTerminar({ como: 'trocado', email })
    })
  }

  return (
    <form onSubmit={enviar} className="pilha">
      <p>
        A sua conta vai passar a usar <strong>{email}</strong>.
      </p>
      <p>
        Só continue se este endereço é seu: quem o usa pode pedir uma senha nova e entrar na conta. Depois da
        troca, você entra de novo em todos os aparelhos.
      </p>
      {exigeSenha && (
        <>
          <Campo
            ref={campoDaSenha}
            rotulo="Senha da conta"
            dica={`A senha que você já usa para entrar. Ela confirma a troca para ${email}.`}
            type="password"
            value={senha}
            aoMudar={definirSenha}
            erros={errosDaSenha}
            autoComplete="current-password"
            required
          />
          <p className="ajuda">
            Não lembra dela? Use <Link to="/recuperar-senha">Esqueci a senha</Link> com o e-mail atual da conta e
            depois abra este link de novo.
          </p>
        </>
      )}
      <Alerta>{erro && !errosDaSenha ? motivoDaFalha(erro) : null}</Alerta>
      <Botao type="submit" variante="primario" bloco disabled={enviando}>
        Trocar o e-mail
      </Botao>
    </form>
  )
}

/**
 * A tela do link enviado ao e-mail novo. Enquanto a troca está pendente, o token fica no endereço, para a página
 * poder ser recarregada; quando o link termina, ele sai do endereço e do histórico do navegador.
 */
export function ConfirmarEmail() {
  const { token } = useParams()
  const navegar = useNavigate()
  const { recarregar } = useSessao()
  const [fim, definirFim] = useState<Fim | null>(null)

  const terminar = useCallback(
    (novo: Fim) => {
      definirFim(novo)
      void navegar('/confirmar-email', { replace: true })
      // A troca encerra também a sessão deste navegador, se havia uma.
      if (novo.como === 'trocado') void recarregar()
    },
    [navegar, recarregar],
  )

  return (
    <Quadro>
      {fim && <Resultado fim={fim} />}
      {!fim && token && <Troca key={token} token={token} aoTerminar={terminar} />}
      {!fim && !token && (
        <p>
          Abra o link que enviamos ao e-mail novo. Se ele não chegou, fale com o administrador do clube, que pode
          pedir outro.
        </p>
      )}
    </Quadro>
  )
}
