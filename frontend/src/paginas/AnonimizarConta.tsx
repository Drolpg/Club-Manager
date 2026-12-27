import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { acesso, type Usuario } from '../api/acesso'
import { ApiError } from '../api/client'
import { CampoDeData } from '../CampoDeData'
import { Alerta, Campo } from '../componentes'
import { Desfecho } from '../Desfecho'
import { hoje } from '../formatos'
import { errosPorCampo, mensagemDoErro } from '../mensagens'
import { Botao, Modal } from '../ui'
import { useTravaDeEnvio } from '../useTravaDeEnvio'

const O_QUE_SAI = [
  'Nome, nome de usuário e e-mail, trocados por um código.',
  'Telefone, senha e ligação com o Google.',
  'Modelo dos aparelhos em que a pessoa entrou.',
  'O texto dos avisos que citam o nome dela.',
  'Relatórios já gerados, de qualquer pessoa. Quem precisar gera de novo.',
]

const O_QUE_FICA = [
  'Cobranças, pagamentos, decisões, presenças e histórico, agora com o código.',
  'O nome dela em textos que alguém escreveu, como justificativas, comentários e atas.',
  'Comprovantes e outros arquivos anexados.',
  'Chave Pix e códigos Pix de cobranças antigas, se forem dela.',
  'O que já saiu do sistema: e-mails enviados, recibos e relatórios baixados.',
  'As cópias de segurança já feitas, até serem apagadas.',
]

/** As chaves de `details` de `CONTA_COM_PENDENCIAS`. Cada módulo da API informa as dele. */
const PENDENCIAS: Record<string, [uma: string, varias: string]> = {
  cobrancas: ['cobrança em andamento', 'cobranças em andamento'],
  saidas: ['saída em andamento', 'saídas em andamento'],
  solicitacoes: ['solicitação de gasto sem decisão final', 'solicitações de gasto sem decisão final'],
  eventos: ['evento proposto sem decisão final', 'eventos propostos sem decisão final'],
}

function textoDasPendencias(falha: ApiError): string | null {
  const detalhes = (falha.details ?? {}) as Record<string, unknown>
  const partes = Object.entries(PENDENCIAS).flatMap(([chave, [uma, varias]]) => {
    const quantas = detalhes[chave]
    if (typeof quantas !== 'number' || quantas < 1) return []
    return [`${quantas} ${quantas === 1 ? uma : varias}`]
  })
  if (partes.length === 0) return null
  return (
    `Nada mudou: esta conta ainda tem ${partes.join(' e ')}. ` +
    'Resolva e tente de novo. Se houver outra pendência, ela aparece aqui.'
  )
}

function motivo(falha: unknown): string {
  if (falha instanceof ApiError) {
    if (falha.code === 'CONTA_COM_PENDENCIAS') return textoDasPendencias(falha) ?? falha.message
    if (falha.code === 'USUARIO_NAO_ESTA_INATIVO') return 'Só uma conta desativada pode ser anonimizada.'
  }
  return mensagemDoErro(falha)
}

/** A conta na lista pode não ser mais a que a pessoa está vendo. */
const LISTA_VELHA = ['CONTA_ANONIMIZADA', 'USUARIO_NAO_ESTA_INATIVO', 'ACAO_SEM_RESPOSTA']

function Lista({ titulo, itens }: { titulo: string; itens: string[] }) {
  const id = useId()
  return (
    <div className="ds-modal-topicos">
      <h3 id={id}>{titulo}</h3>
      <ul aria-labelledby={id}>
        {itens.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

interface Props {
  usuario: Usuario
  /** A conta mudou, aqui ou em outro lugar: a lista precisa ser lida de novo. */
  aoMudar: () => void
  aoFechar: () => void
}

/** O diálogo de anonimizar uma conta desativada. Não tem volta: depois do resultado, não há o que reenviar. */
export function AnonimizarConta({ usuario, aoMudar, aoFechar }: Props) {
  const [pedidoEm, definirPedidoEm] = useState('')
  const [nomeDeUsuario, definirNomeDeUsuario] = useState('')
  const [senha, definirSenha] = useState('')
  const [aviso, definirAviso] = useState<string>()
  const [erro, definirErro] = useState<unknown>(null)
  const [resultado, definirResultado] = useState<string | null>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const formulario = useRef<HTMLFormElement>(null)
  const erros = errosPorCampo(erro)
  const noCampo = Boolean(erros.pedido_em || erros.nome_de_usuario || erros.senha)

  useEffect(() => {
    if (erro || aviso) formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [erro, aviso])

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (nomeDeUsuario.trim() !== usuario.nome_de_usuario) {
      definirErro(null)
      definirAviso(`Digite exatamente ${usuario.nome_de_usuario}, com as mesmas maiúsculas e minúsculas.`)
      return
    }
    void travar(async () => {
      definirErro(null)
      try {
        const { nome } = await acesso.anonimizar(usuario.id, {
          pedido_em: pedidoEm,
          nome_de_usuario: nomeDeUsuario.trim(),
          senha,
        })
        definirResultado(`Conta anonimizada. Agora ela aparece como ${nome}.`)
        aoMudar()
      } catch (falha) {
        const codigo = falha instanceof ApiError ? falha.code : ''
        if (codigo === 'CONTA_ANONIMIZADA') definirResultado('Esta conta já estava anonimizada.')
        else definirErro(falha)
        if (LISTA_VELHA.includes(codigo)) aoMudar()
      }
    })
  }

  // Fechar no meio do envio esconderia se ele deu certo.
  function fechar() {
    if (!enviando) aoFechar()
  }

  return (
    <Modal aberto titulo="Anonimizar conta" aoFechar={fechar}>
      {resultado ? (
        <Desfecho>
          <p>{resultado}</p>
          <p>
            Guarde o pedido da pessoa fora do sistema. Peça a quem cuida do servidor uma cópia de segurança agora:
            é ela que impede os dados de voltarem se o sistema for restaurado.
          </p>
          <Botao variante="primario" bloco onClick={aoFechar}>
            Concluir
          </Botao>
        </Desfecho>
      ) : (
        <form ref={formulario} onSubmit={enviar} className="pilha">
          <p>
            <strong>Não tem volta.</strong> Os dados de {usuario.nome} saem do cadastro para sempre, e a conta não
            pode mais ser reativada. Antes, confira que o pedido é mesmo da pessoa.
          </p>
          <Lista titulo="O que sai" itens={O_QUE_SAI} />
          <Lista titulo="O que fica" itens={O_QUE_FICA} />
          <p>O cargo, as datas e os valores ainda podem indicar quem é, sobretudo num clube pequeno.</p>
          <CampoDeData
            rotulo="Data do pedido"
            dica="O dia em que a pessoa pediu ao clube."
            max={hoje()}
            value={pedidoEm}
            aoMudar={definirPedidoEm}
            erros={erros.pedido_em}
            required
          />
          <Campo
            rotulo="Nome de usuário da conta"
            dica={`Digite ${usuario.nome_de_usuario} para confirmar que é esta a conta.`}
            value={nomeDeUsuario}
            aoMudar={(valor) => {
              definirNomeDeUsuario(valor)
              definirAviso(undefined)
            }}
            aviso={aviso}
            erros={erros.nome_de_usuario}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
          <Campo
            rotulo="A sua senha"
            dica="A senha com que você entra no sistema, e não a da pessoa."
            type="password"
            value={senha}
            aoMudar={definirSenha}
            erros={erros.senha}
            autoComplete="current-password"
            required
          />
          <Alerta>{erro && !noCampo ? motivo(erro) : null}</Alerta>
          <div className="grupo-botoes">
            <Botao type="submit" variante="perigo" disabled={enviando}>
              Anonimizar para sempre
            </Botao>
            <Botao disabled={enviando} onClick={fechar}>
              Cancelar
            </Botao>
          </div>
        </form>
      )}
    </Modal>
  )
}
