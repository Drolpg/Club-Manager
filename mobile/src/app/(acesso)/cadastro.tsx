import { Redirect, router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'

import { AvisoDePrivacidade } from '@/acesso/AvisoDePrivacidade'
import { cadastrar, consultarConvite, tokenRecusado } from '@/acesso/chamadas'
import { useFluxo, useTokenDo } from '@/acesso/fluxo'
import { voltar } from '@/acesso/navegacao'
import { TelaDoFluxo } from '@/acesso/TelaDoFluxo'
import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Texto } from '@/ui'

type Situacao = 'conferindo' | 'invalido' | 'erro' | 'formulario'

// Os códigos de conflito que a API devolve para um campo do formulário: o texto aparece no campo.
const CAMPO_DO_CODIGO: Record<string, string> = {
  NOME_DE_USUARIO_EM_USO: 'nome_de_usuario',
  EMAIL_EM_USO: 'email',
}

function campoDoErro(erro: unknown): string | null {
  return erro instanceof ErroDaApi ? (CAMPO_DO_CODIGO[erro.codigo] ?? null) : null
}

// Nenhuma tela do fluxo lê parâmetro de rota: o token vem só do link colado, em memória. Aberta sem ele (por
// exemplo, pelo esquema do app), a tela volta a "Abrir um link" sem nenhum pedido (RNF-17).
export default function Cadastro() {
  const token = useTokenDo('convite')
  const [semLink] = useState(() => token === null)
  if (semLink) return <Redirect href="/abrir-link" />
  return <CadastroPorConvite />
}

function CadastroPorConvite() {
  const api = useApi()
  const { descartar } = useFluxo()
  const token = useTokenDo('convite')
  const conectado = useConectado()
  const [situacao, definirSituacao] = useState<Situacao>('conferindo')
  const [erroDaConsulta, definirErroDaConsulta] = useState<unknown>(null)
  // Um pedido por vez: a montagem dupla do modo estrito não consulta o convite duas vezes.
  const consultando = useRef(false)

  // Sem rede, a consulta espera; quando a rede volta, ela sai (RF-171).
  useEffect(() => {
    if (situacao !== 'conferindo' || !conectado || !token || consultando.current) return
    consultando.current = true
    consultarConvite(api, token)
      .then(() => definirSituacao('formulario'))
      .catch((erro: unknown) => {
        if (tokenRecusado(erro)) {
          descartar()
          definirSituacao('invalido')
          return
        }
        definirErroDaConsulta(erro)
        definirSituacao('erro')
      })
      .finally(() => {
        consultando.current = false
      })
  }, [api, conectado, descartar, situacao, token])

  function conviteInvalido() {
    descartar()
    definirSituacao('invalido')
  }

  return (
    <TelaDoFluxo titulo={TEXTOS.cadastroTitulo}>
      {situacao === 'conferindo' && <Texto>{TEXTOS.conferindoConvite}</Texto>}
      {situacao === 'invalido' && (
        <>
          <Texto variante="erro" accessibilityRole="alert">
            {TEXTOS.conviteInvalido}
          </Texto>
          <Texto>{TEXTOS.conviteInvalidoAjuda}</Texto>
        </>
      )}
      {situacao === 'erro' && (
        <>
          <Texto variante="erro" accessibilityRole="alert">
            {mensagemDoErro(erroDaConsulta)}
          </Texto>
          <Botao
            rotulo={TEXTOS.tentarDeNovo}
            aoTocar={() => definirSituacao('conferindo')}
            desabilitado={!conectado}
            testID="cadastro-tentar-de-novo"
          />
        </>
      )}
      {situacao === 'formulario' && <Formulario aoConviteInvalido={conviteInvalido} />}
      <Botao rotulo={TEXTOS.voltar} variante="secundario" aoTocar={voltar} testID="cadastro-voltar" />
    </TelaDoFluxo>
  )
}

function Formulario({ aoConviteInvalido }: { aoConviteInvalido: () => void }) {
  const api = useApi()
  const { descartar, informarEmail } = useFluxo()
  const token = useTokenDo('convite')
  const conectado = useConectado()
  const [dados, definirDados] = useState({ nome: '', nome_de_usuario: '', telefone: '', email: '' })
  const [senha, definirSenha] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const [enviando, definirEnviando] = useState(false)
  const bloqueado = enviando || !conectado

  const mudar = (campo: keyof typeof dados) => (valor: string) =>
    definirDados((atuais) => ({ ...atuais, [campo]: valor }))

  async function enviar() {
    if (!token) return
    // A senha sai do estado da tela antes de esperar a resposta, com sucesso ou erro (RNF-17).
    const senhaDigitada = senha
    definirSenha('')
    definirErro(null)
    definirEnviando(true)
    try {
      await cadastrar(api, { token, ...dados, senha: senhaDigitada })
      informarEmail(dados.email)
      descartar()
      router.replace('/verifique-o-email')
    } catch (falha) {
      if (tokenRecusado(falha)) aoConviteInvalido()
      else definirErro(falha)
    } finally {
      definirEnviando(false)
    }
  }

  const campoEmUso = campoDoErro(erro)
  const campos = campoEmUso ? { [campoEmUso]: [mensagemDoErro(erro)] } : errosPorCampo(erro)

  return (
    <>
      <AvisoDePrivacidade />
      <Campo
        rotulo={TEXTOS.rotuloNome}
        valor={dados.nome}
        aoMudar={mudar('nome')}
        autoComplete="name"
        erros={campos.nome}
        testID="cadastro-nome"
      />
      <Campo
        rotulo={TEXTOS.rotuloNomeDeUsuario}
        valor={dados.nome_de_usuario}
        aoMudar={mudar('nome_de_usuario')}
        autoComplete="username-new"
        erros={campos.nome_de_usuario}
        testID="cadastro-nome-de-usuario"
      />
      <Campo
        rotulo={TEXTOS.campoTelefone}
        valor={dados.telefone}
        aoMudar={mudar('telefone')}
        autoComplete="tel"
        keyboardType="phone-pad"
        erros={campos.telefone}
        testID="cadastro-telefone"
      />
      <Campo
        rotulo={TEXTOS.rotuloEmail}
        valor={dados.email}
        aoMudar={mudar('email')}
        autoComplete="email"
        keyboardType="email-address"
        erros={campos.email}
        testID="cadastro-email"
      />
      <Campo
        rotulo={TEXTOS.campoSenha}
        valor={senha}
        aoMudar={definirSenha}
        segredo
        autoComplete="new-password"
        erros={campos.senha}
        testID="cadastro-senha"
      />
      {erro !== null && !campoEmUso && (
        <Texto variante="erro" accessibilityRole="alert" testID="cadastro-erro">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      <Botao
        rotulo={TEXTOS.cadastrar}
        aoTocar={() => void enviar()}
        desabilitado={bloqueado}
        testID="cadastro-cadastrar"
      />
    </>
  )
}
