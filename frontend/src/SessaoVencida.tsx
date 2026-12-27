import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { acesso, type Usuario } from './api/acesso'
import { Alerta, BotaoGoogle, Campo } from './componentes'
import { mensagemDoErro } from './mensagens'
import { useEsquecerFormularios } from './saidaProtegida'
import { useSessao } from './sessao'
import { Botao, Modal } from './ui'
import { useTravaDeEnvio } from './useTravaDeEnvio'

function FormularioParaVoltar({
  usuario,
  aoEntrar,
}: {
  usuario: Usuario
  aoEntrar: (novo: Usuario | null) => void
}) {
  const { googleClientId } = useSessao()
  const [identificador, definirIdentificador] = useState(usuario.nome_de_usuario)
  const [senha, definirSenha] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const { enviando, travar } = useTravaDeEnvio()

  function entrar(pedir: () => Promise<{ usuario: Usuario | null }>) {
    void travar(async () => {
      definirErro(null)
      try {
        aoEntrar((await pedir()).usuario)
      } catch (falha) {
        definirErro(falha)
      }
    })
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    entrar(() => acesso.entrar(identificador, senha))
  }

  return (
    <form onSubmit={enviar} className="pilha">
      <p>O que você digitou nesta tela continua aqui.</p>
      <Campo
        rotulo="Nome de usuário ou e-mail"
        dica="Se o seu e-mail foi trocado, use o novo ou o seu nome de usuário."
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
      <Botao type="submit" variante="primario" bloco disabled={enviando}>
        Entrar
      </Botao>
      <BotaoGoogle
        clientId={googleClientId}
        aoReceber={(credencial) => entrar(() => acesso.entrarComGoogle(credencial))}
      />
    </form>
  )
}

/**
 * A sessão acabou com a tela aberta. A pessoa entra de novo num diálogo, sem sair do lugar nem perder o que
 * digitou. Se quem entra é outra pessoa, ela começa do Início, e nada da primeira continua na tela.
 */
export function SessaoVencida({ aoVoltar }: { aoVoltar: (porAqui: boolean) => void }) {
  const { usuario, vencida, definirUsuario } = useSessao()
  const navegar = useNavigate()
  const esquecerFormularios = useEsquecerFormularios()
  const [entrando, definirEntrando] = useState(false)
  const esperando = useRef(false)

  // A mesma pessoa entrou em outra aba: esta segue de onde parou, sem tirar o foco de onde ela está.
  useEffect(() => {
    if (vencida) {
      esperando.current = true
      return
    }
    if (!esperando.current) return
    esperando.current = false
    definirEntrando(false)
    aoVoltar(false)
  }, [vencida, aoVoltar])

  if (!usuario || !vencida) return null

  function entrou(novo: Usuario | null) {
    esperando.current = false
    definirEntrando(false)
    definirUsuario(novo)
    if (novo?.id === usuario?.id) aoVoltar(true)
    else {
      esquecerFormularios()
      void navegar('/')
    }
  }

  return (
    // O Esc fecha só este diálogo: o que estiver aberto por trás dele tem o que a pessoa digitou.
    <div
      className="sessao-vencida-regiao"
      onKeyDown={(evento) => {
        if (evento.key !== 'Escape' || !entrando) return
        evento.stopPropagation()
        definirEntrando(false)
      }}
    >
      <div className="sessao-vencida" role="status">
        <p>
          <strong>A sua sessão acabou.</strong> Entre de novo para continuar de onde parou.
        </p>
        <Botao type="button" variante="primario" tamanho="pequeno" onClick={() => definirEntrando(true)}>
          Entrar de novo
        </Botao>
      </div>
      <Modal aberto={entrando} titulo="Entrar de novo" aoFechar={() => definirEntrando(false)}>
        <FormularioParaVoltar usuario={usuario} aoEntrar={entrou} />
      </Modal>
    </div>
  )
}
