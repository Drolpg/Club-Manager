// Reconhece, no texto colado pelo usuário, o link de convite, de verificação ou de redefinição, e extrai o
// token. O endereço colado nunca é aberto nem pedido: só a forma do caminho importa, e o token vai só à API
// do build (RNF-17, RN-025). Função de texto, sem o objeto URL: o do React Native não é o do Node dos testes.
import type { Href } from 'expo-router'

export type TipoDeLink = 'convite' | 'verificacao' | 'redefinicao'

export interface LinkReconhecido {
  tipo: TipoDeLink
  token: string
}

// As telas do fluxo têm nomes próprios, sem o token no caminho; o token fica só na memória do fluxo.
export const ROTA_DO_LINK: Record<TipoDeLink, Href> = {
  convite: '/cadastro',
  verificacao: '/verificacao',
  redefinicao: '/nova-senha',
}

// Os caminhos que o site e os e-mails montam.
const TIPO_DO_CAMINHO: Record<string, TipoDeLink> = {
  convite: 'convite',
  verificar: 'verificacao',
  'redefinir-senha': 'redefinicao',
}

const CANDIDATO = /https?:\/\/[^\s<>"'`]+/gi
// Pontuação de frase depois do link, como na mensagem do WhatsApp; nenhum dos tokens termina com ela.
const PONTUACAO_NO_FIM = /[.,;:!?)\]}»]+$/
const ENDERECO = /^https?:\/\/[^/]+/i
const CAMINHO = /\/(convite|verificar|redefinir-senha)\/([^/]+)\/?$/

// A confirmação do e-mail novo é só do site: o app a reconhece para abri-la lá.
const CAMINHO_DA_TROCA = /\/(confirmar-email)\/([^/]+)\/?$/

function lerCaminho(candidato: string, forma: RegExp): { nome: string; token: string } | null {
  const semPontuacao = candidato.replace(PONTUACAO_NO_FIM, '')
  const caminho = semPontuacao.split(/[?#]/)[0]!.replace(ENDERECO, '')
  const partes = forma.exec(caminho)
  if (!partes) return null
  let token: string
  try {
    token = decodeURIComponent(partes[2]!)
  } catch {
    return null
  }
  // O app não confere o formato do token: quem decide se ele vale é a API.
  if (!token || /\s/.test(token)) return null
  return { nome: partes[1]!, token }
}

function lerCandidato(candidato: string): LinkReconhecido | null {
  const lido = lerCaminho(candidato, CAMINHO)
  return lido && { tipo: TIPO_DO_CAMINHO[lido.nome]!, token: lido.token }
}

/**
 * Onde abrir, no site, o link colado da troca de e-mail, ou `null` se o texto não é um. Do que foi colado só sai
 * o token: o endereço é o do build, o mesmo da API, para um link falso não levar a pessoa a outro site.
 */
export function enderecoDaTrocaNoSite(texto: string, enderecoDoBuild: string | undefined): string | null {
  if (!enderecoDoBuild || reconhecerLink(texto)) return null
  const tokens = (texto.match(CANDIDATO) ?? [])
    .map((candidato) => lerCaminho(candidato, CAMINHO_DA_TROCA)?.token)
    .filter((token) => token !== undefined)
  const [primeiro] = tokens
  if (!primeiro || tokens.some((token) => token !== primeiro)) return null
  return `${enderecoDoBuild.replace(/\/+$/, '')}/confirmar-email/${encodeURIComponent(primeiro)}`
}

export function reconhecerLink(texto: string): LinkReconhecido | null {
  const validos = (texto.match(CANDIDATO) ?? [])
    .map(lerCandidato)
    .filter((link): link is LinkReconhecido => link !== null)
  const [primeiro] = validos
  if (!primeiro) return null
  // O mesmo link repetido (como na prévia do WhatsApp) vale; dois links diferentes, não.
  const todosIguais = validos.every((link) => link.tipo === primeiro.tipo && link.token === primeiro.token)
  return todosIguais ? primeiro : null
}
