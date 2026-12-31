// O nome corrigido e a troca de e-mail pedidas pelo admin (RF-181 e RF-182), dentro da tela do usuário. As
// regras são da API; aqui só há o que evita um pedido sem sentido.
import { useState, type ReactNode } from 'react'

import { mudou, usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { useSessao } from '@/sessao/ProvedorDeSessao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Secao, Texto } from '@/ui'

import { confirmar, useEnvio } from './envio'
import { chaveDoHistorico } from './Historico'
import { useComandosDeUsuario, type Usuario } from './usuarios'

/** As correções que o app conhece, na ordem em que aparecem. */
export const CORRECOES = ['corrigir_nome', 'trocar_email'] as const
export type Correcao = (typeof CORRECOES)[number]

export const ROTULO_DA_CORRECAO: Record<Correcao, string> = {
  corrigir_nome: TEXTOS.administracao.corrigirNome.titulo,
  trocar_email: TEXTOS.administracao.trocarEmail.titulo,
}

const MAXIMO_DO_NOME = 120
const MAXIMO_DO_EMAIL = 254

// O nome aparece em quase toda tela: tudo o que já foi carregado é pedido de novo.
const TUDO = [[]] as const

interface Props {
  usuario: Usuario
  aoFechar: () => void
  /** Com o que a tela diz depois; na correção do nome, também com o usuário como ficou. */
  aoConcluir: (texto: string, atualizado?: Usuario) => void
}

interface PropsDaMoldura {
  titulo: string
  /** Os textos dos códigos cuja mensagem geral fala de outra ação. */
  recusas: Record<string, string>
  campo: string
  erro: unknown
  enviar: string
  aoEnviar: () => void
  bloqueado: boolean
  ocupado: boolean
  aoFechar: () => void
  testID: string
  children: ReactNode
}

function Moldura(props: PropsDaMoldura) {
  const { titulo, recusas, campo, erro, enviar, aoEnviar, bloqueado, ocupado, aoFechar, testID, children } = props
  return (
    <Secao titulo={titulo}>
      {children}
      {erro !== null && !errosPorCampo(erro)[campo] && (
        <Texto variante="erro" accessibilityRole="alert">
          {mensagemDoErro(erro, recusas)}
        </Texto>
      )}
      <Botao rotulo={enviar} aoTocar={aoEnviar} desabilitado={bloqueado} testID={`${testID}-enviar`} />
      {/* Fechar no meio do envio esconderia se ele deu certo. */}
      <Botao
        rotulo={TEXTOS.fechar}
        variante="secundario"
        aoTocar={aoFechar}
        desabilitado={ocupado}
        testID={`${testID}-fechar`}
      />
    </Secao>
  )
}

function FormularioDoNome({ usuario, aoFechar, aoConcluir }: Props) {
  const textos = TEXTOS.administracao.corrigirNome
  const { corrigir_nome: corrigir } = useComandosDeUsuario(usuario.id)
  const { usuario: eu, atualizar } = useSessao()
  const { enviar, erro, ocupado, bloqueado } = useEnvio()
  const [inicial] = useState(usuario.nome)
  const [nome, definirNome] = useState(inicial)
  const [igual, definirIgual] = useState(false)
  usePerguntarAntesDeDescartar(mudou(nome, inicial) && !ocupado)

  function aoEnviar() {
    const novo = nome.trim()
    if (novo === usuario.nome) {
      definirIgual(true)
      return
    }
    confirmar(textos.titulo, textos.confirmacao(usuario.nome, novo), () => {
      void enviar(async () => {
        const atualizado = await corrigir(novo)
        aoConcluir(textos.feito(atualizado.nome), atualizado)
        // A saudação e o "Mais" mostram o nome que a sessão guarda.
        if (usuario.id === eu?.id) void atualizar()
      }, TUDO)
    })
  }

  return (
    <Moldura
      titulo={textos.titulo}
      recusas={textos.recusas}
      campo="nome"
      erro={erro}
      enviar={textos.enviar}
      aoEnviar={aoEnviar}
      bloqueado={bloqueado || nome.trim() === ''}
      ocupado={ocupado}
      aoFechar={aoFechar}
      testID="corrigir-nome"
    >
      <Texto>
        {usuario.situacao === 'ATIVO' ? `${textos.explicacao} ${textos.avisoPorEmail}` : textos.explicacao}
      </Texto>
      <Campo
        rotulo={textos.campo}
        valor={nome}
        aoMudar={(valor) => {
          definirNome(valor)
          definirIgual(false)
        }}
        maxLength={MAXIMO_DO_NOME}
        autoCapitalize="words"
        autoComplete="off"
        erros={igual ? [textos.igual] : errosPorCampo(erro).nome}
        testID="corrigir-nome-campo"
      />
    </Moldura>
  )
}

function FormularioDoEmail({ usuario, aoFechar, aoConcluir }: Props) {
  const textos = TEXTOS.administracao.trocarEmail
  const { trocar_email: trocar } = useComandosDeUsuario(usuario.id)
  const { enviar, erro, ocupado, bloqueado } = useEnvio()
  const [email, definirEmail] = useState('')
  usePerguntarAntesDeDescartar(email !== '' && !ocupado)

  function aoEnviar() {
    const novo = email.trim()
    confirmar(textos.enviar, textos.confirmacao(novo), () => {
      void enviar(async () => {
        await trocar(novo)
        aoConcluir(textos.feito(novo))
      }, [chaveDoHistorico(usuario.id)])
    })
  }

  return (
    <Moldura
      titulo={textos.titulo}
      recusas={textos.recusas}
      campo="email"
      erro={erro}
      enviar={textos.enviar}
      aoEnviar={aoEnviar}
      bloqueado={bloqueado || email.trim() === ''}
      ocupado={ocupado}
      aoFechar={aoFechar}
      testID="trocar-email"
    >
      <Texto>{textos.atual(usuario.nome, usuario.email)}</Texto>
      <Texto>{textos.nadaMudaAgora}</Texto>
      <Texto>{textos.depoisDaTroca}</Texto>
      <Campo
        rotulo={textos.campo}
        valor={email}
        aoMudar={definirEmail}
        maxLength={MAXIMO_DO_EMAIL}
        keyboardType="email-address"
        autoComplete="off"
        erros={errosPorCampo(erro).email}
        testID="trocar-email-campo"
      />
    </Moldura>
  )
}

/** O formulário de uma correção da conta. */
export function CorrecaoDaConta({ correcao, ...props }: Props & { correcao: Correcao }) {
  const Formulario = correcao === 'corrigir_nome' ? FormularioDoNome : FormularioDoEmail
  return <Formulario {...props} />
}
