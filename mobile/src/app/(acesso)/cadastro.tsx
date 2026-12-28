import { Redirect, router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'

import { AvisoDePrivacidade } from '@/acesso/AvisoDePrivacidade'
import { cadastrar, consultarConvite, tokenRecusado } from '@/acesso/chamadas'
import { useFluxo, useTokenDo } from '@/acesso/fluxo'
import { useGoogleDisponivel } from '@/acesso/googleDisponivel'
import { levarAEntrada, voltar } from '@/acesso/navegacao'
import { LinkDoFluxo, TelaDoFluxo } from '@/acesso/TelaDoFluxo'
import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'
import { useConectado } from '@/rede/conexao'
import { useBloqueioDeCaptura } from '@/seguranca/captura'
import * as google from '@/sessao/google'
import { useSessao } from '@/sessao/ProvedorDeSessao'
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
  useBloqueioDeCaptura('cadastro')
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
      {situacao === 'conferindo' && <Texto variante="suave">{TEXTOS.conferindoConvite}</Texto>}
      {situacao === 'invalido' && (
        <>
          <Texto variante="erro" accessibilityRole="alert">
            {TEXTOS.conviteInvalido}
          </Texto>
          <Texto variante="suave">{TEXTOS.conviteInvalidoAjuda}</Texto>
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
      <LinkDoFluxo rotulo={TEXTOS.voltar} aoTocar={voltar} testID="cadastro-voltar" />
    </TelaDoFluxo>
  )
}

function Formulario({ aoConviteInvalido }: { aoConviteInvalido: () => void }) {
  const api = useApi()
  const { cadastrarComGoogle } = useSessao()
  const { descartar, informarEmail } = useFluxo()
  const token = useTokenDo('convite')
  const conectado = useConectado()
  const googleDisponivel = useGoogleDisponivel()
  const [dados, definirDados] = useState({ nome: '', nome_de_usuario: '', telefone: '', email: '' })
  const [senha, definirSenha] = useState('')
  // A credencial do Google fica em memória só até o envio do cadastro (RNF-17).
  const [credencial, definirCredencial] = useState<string | null>(null)
  const [peloGoogle, definirPeloGoogle] = useState(false)
  // Uma conta escolhida que ainda não foi enviada: sair da tela também desfaz a escolha na biblioteca.
  const escolhaPendente = useRef(false)
  const [erro, definirErro] = useState<unknown>(null)
  const [enviando, definirEnviando] = useState(false)
  const bloqueado = enviando || !conectado

  useEffect(
    () => () => {
      if (escolhaPendente.current) void google.desfazer()
    },
    [],
  )

  const mudar = (campo: keyof typeof dados) => (valor: string) =>
    definirDados((atuais) => ({ ...atuais, [campo]: valor }))

  // Cancelar a escolha de conta não faz nada nem mostra texto.
  async function continuarComGoogle() {
    definirErro(null)
    const escolha = await google.entrar()
    if (escolha.tipo === 'cancelado') return
    if (escolha.tipo === 'indisponivel') {
      definirErro(new ErroDaApi(0, 'GOOGLE_INDISPONIVEL_NO_APARELHO', TEXTOS.googleIndisponivel))
      return
    }
    escolhaPendente.current = true
    definirCredencial(escolha.credencial)
    definirPeloGoogle(true)
    const { nome } = escolha
    if (nome) definirDados((atuais) => (atuais.nome ? atuais : { ...atuais, nome }))
  }

  async function enviar() {
    if (!token) return
    // A senha e a credencial saem do estado da tela antes de esperar a resposta, com sucesso ou erro
    // (RNF-17). Recusado o envio, quem quiser segue pelo Google de novo ou com senha.
    const senhaDigitada = senha
    const credencialEscolhida = peloGoogle ? credencial : null
    // Enviada, a escolha é desfeita pela sessão, com sucesso ou erro.
    escolhaPendente.current = false
    definirSenha('')
    definirCredencial(null)
    definirErro(null)
    definirEnviando(true)
    try {
      if (credencialEscolhida) {
        // A sessão abre e as telas do fluxo saem da pilha; a conta usa o e-mail do Google.
        await cadastrarComGoogle({
          token,
          credencial: credencialEscolhida,
          nome: dados.nome,
          nome_de_usuario: dados.nome_de_usuario,
          telefone: dados.telefone,
          senha: senhaDigitada,
        })
        return
      }
      await cadastrar(api, { token, ...dados, senha: senhaDigitada })
      informarEmail(dados.email)
      descartar()
      router.replace('/verifique-o-email')
    } catch (falha) {
      definirPeloGoogle(false)
      if (tokenRecusado(falha)) aoConviteInvalido()
      else definirErro(falha)
    } finally {
      definirEnviando(false)
    }
  }

  const campoEmUso = campoDoErro(erro)
  const campos = campoEmUso ? { [campoEmUso]: [mensagemDoErro(erro)] } : errosPorCampo(erro)
  const contaJaExiste = erro instanceof ErroDaApi && erro.codigo === 'CONTA_JA_EXISTE'

  return (
    <>
      <AvisoDePrivacidade />
      {googleDisponivel && !peloGoogle && (
        <Botao
          rotulo={TEXTOS.continuarComGoogle}
          variante="secundario"
          aoTocar={() => void continuarComGoogle()}
          desabilitado={bloqueado}
          testID="cadastro-google"
        />
      )}
      {peloGoogle && <Texto testID="cadastro-google-confirmada">{TEXTOS.contaGoogleConfirmada}</Texto>}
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
        autoCapitalize="none"
        dica={TEXTOS.dicaDoNomeDeUsuario}
        erros={campos.nome_de_usuario}
        testID="cadastro-nome-de-usuario"
      />
      <Campo
        rotulo={TEXTOS.campoTelefone}
        valor={dados.telefone}
        aoMudar={mudar('telefone')}
        autoComplete="tel"
        keyboardType="phone-pad"
        dica={TEXTOS.dicaDoTelefone}
        erros={campos.telefone}
        testID="cadastro-telefone"
      />
      {!peloGoogle && (
        <Campo
          rotulo={TEXTOS.rotuloEmail}
          valor={dados.email}
          aoMudar={mudar('email')}
          autoComplete="email"
          keyboardType="email-address"
          erros={campos.email}
          testID="cadastro-email"
        />
      )}
      <Campo
        rotulo={TEXTOS.campoSenha}
        valor={senha}
        aoMudar={definirSenha}
        segredo
        autoComplete="new-password"
        dica={TEXTOS.dicaDaSenhaNova}
        erros={campos.senha}
        testID="cadastro-senha"
      />
      {erro !== null && !campoEmUso && (
        <Texto variante="erro" accessibilityRole="alert" testID="cadastro-erro">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      {contaJaExiste && (
        <Botao
          rotulo={TEXTOS.irParaEntrada}
          variante="secundario"
          aoTocar={levarAEntrada}
          testID="cadastro-ir-para-entrada"
        />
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
