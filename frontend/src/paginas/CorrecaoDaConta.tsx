import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { acesso, type Usuario } from '../api/acesso'
import { ApiError } from '../api/client'
import { Alerta, Campo } from '../componentes'
import { ROTULO_DA_CORRECAO, type Correcao } from '../correcoes'
import { Desfecho } from '../Desfecho'
import { errosPorCampo, mensagemDoErro } from '../mensagens'
import { Botao, Modal } from '../ui'
import { useTravaDeEnvio } from '../useTravaDeEnvio'

// O texto geral destes códigos fala de outra ação.
const RECUSA: Record<Correcao, Record<string, string>> = {
  corrigir_nome: {
    USUARIO_NAO_ESTA_ATIVO: 'Quem ainda não verificou o e-mail não pode ter o nome corrigido.',
    MUITAS_TENTATIVAS: 'Muitas correções na última hora. Espere para corrigir de novo.',
  },
  trocar_email: {
    USUARIO_NAO_ESTA_ATIVO: 'Só uma conta ativa pode trocar de e-mail.',
    MUITAS_TENTATIVAS: 'Muitos pedidos de troca na última hora. Espere para pedir de novo.',
  },
}

function motivo(correcao: Correcao, falha: unknown): string {
  return (falha instanceof ApiError && RECUSA[correcao][falha.code]) || mensagemDoErro(falha)
}

interface FormularioProps {
  usuario: Usuario
  enviando: boolean
  /** Corre com o diálogo preso; devolve o que mostrar no lugar do formulário. */
  aoEnviar: (envio: () => Promise<ReactNode>) => void
  erro: unknown
}

function FormularioDoNome({ usuario, enviando, aoEnviar, erro }: FormularioProps) {
  const [nome, definirNome] = useState(usuario.nome)
  const [aviso, definirAviso] = useState<string>()
  const campo = useRef<HTMLInputElement>(null)
  const { nome: erros } = errosPorCampo(erro)

  useEffect(() => {
    if (erros) campo.current?.focus()
    // Só quando chega outra recusa: `erros` é refeito a cada desenho.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [erro])

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    const novo = nome.trim()
    if (novo === usuario.nome) {
      definirAviso('Digite um nome diferente do atual.')
      campo.current?.focus()
      return
    }
    aoEnviar(async () => {
      const corrigido = await acesso.corrigirNome(usuario.id, novo)
      return <p>Nome corrigido para {corrigido.nome}.</p>
    })
  }

  return (
    <form onSubmit={enviar} className="pilha">
      <p>
        O nome novo aparece em todo o sistema, também nos registros antigos. O nome de usuário não muda.
        {usuario.situacao === 'ATIVO' && ' A pessoa recebe um e-mail avisando da correção.'}
      </p>
      <Campo
        ref={campo}
        rotulo="Nome"
        value={nome}
        aoMudar={(valor) => {
          definirNome(valor)
          definirAviso(undefined)
        }}
        aviso={aviso}
        erros={erros}
        maxLength={120}
        autoComplete="off"
        required
      />
      <Alerta>{erro && !erros ? motivo('corrigir_nome', erro) : null}</Alerta>
      <Botao type="submit" variante="primario" bloco disabled={enviando}>
        Corrigir nome
      </Botao>
    </form>
  )
}

function FormularioDoEmail({ usuario, enviando, aoEnviar, erro }: FormularioProps) {
  const [email, definirEmail] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  const { email: erros } = errosPorCampo(erro)

  useEffect(() => {
    if (erros) campo.current?.focus()
    // Só quando chega outra recusa: `erros` é refeito a cada desenho.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [erro])

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    const novo = email.trim()
    aoEnviar(async () => {
      await acesso.trocarEmail(usuario.id, novo)
      return (
        <p>
          Enviamos o link para {novo}. Ele vale 24 horas. O e-mail só muda quando a pessoa abrir o link e
          digitar a senha da conta.
        </p>
      )
    })
  }

  return (
    <form onSubmit={enviar} className="pilha">
      <p>
        E-mail atual de {usuario.nome}: <strong>{usuario.email}</strong>
      </p>
      <p>
        Nada muda agora. Enviamos um link ao e-mail novo, e a troca só acontece quando a pessoa o abrir e
        digitar a senha da conta. O link vale 24 horas, e um pedido novo cancela o anterior.
      </p>
      <p>
        O e-mail atual recebe um aviso. Quando a troca acontecer, as sessões da pessoa terminam, e ela entra de
        novo.
      </p>
      <Campo
        ref={campo}
        rotulo="E-mail novo"
        type="email"
        value={email}
        aoMudar={definirEmail}
        erros={erros}
        maxLength={254}
        autoComplete="off"
        required
      />
      <Alerta>{erro && !erros ? motivo('trocar_email', erro) : null}</Alerta>
      <Botao type="submit" variante="primario" bloco disabled={enviando}>
        Enviar o link
      </Botao>
    </form>
  )
}

/** O diálogo de corrigir o nome ou trocar o e-mail de uma conta. O resultado aparece nele mesmo. */
export function CorrecaoDaConta({
  usuario,
  correcao,
  aoCorrigir,
  aoFechar,
}: {
  usuario: Usuario
  correcao: Correcao
  aoCorrigir: () => void
  aoFechar: () => void
}) {
  const [erro, definirErro] = useState<unknown>(null)
  const [resultado, definirResultado] = useState<ReactNode>(null)
  const { enviando, travar } = useTravaDeEnvio()

  function aoEnviar(envio: () => Promise<ReactNode>) {
    void travar(async () => {
      definirErro(null)
      try {
        definirResultado(await envio())
        aoCorrigir()
      } catch (falha) {
        definirErro(falha)
      }
    })
  }

  const Formulario = correcao === 'corrigir_nome' ? FormularioDoNome : FormularioDoEmail
  return (
    <Modal
      aberto
      titulo={ROTULO_DA_CORRECAO[correcao]}
      // Fechar no meio do envio esconderia se ele deu certo.
      aoFechar={() => {
        if (!enviando) aoFechar()
      }}
    >
      {resultado ? (
        <Desfecho>
          {resultado}
          <Botao type="button" variante="primario" bloco onClick={aoFechar}>
            Concluir
          </Botao>
        </Desfecho>
      ) : (
        <Formulario usuario={usuario} enviando={enviando} aoEnviar={aoEnviar} erro={erro} />
      )}
    </Modal>
  )
}
