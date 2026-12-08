// As chamadas às rotas abertas do app usadas fora da sessão. Diretas, fora do cache de consultas e de
// mutações, e pela instância aberta, que nunca manda o token de acesso: o token do link e a senha vão só no
// corpo do pedido (RNF-17, ADR-023). Quem decide se o convite ou o link vale é a API.
import { resultado, type ClienteDaApi } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'

type Api = { aberta: ClienteDaApi }
export type DadosDoCadastro = components['schemas']['CadastroRequest']

export async function consultarConvite(api: Api, token: string): Promise<void> {
  await resultado(api.aberta.POST('/api/v1/acesso/app/convites/consultar/', { body: { token } }))
}

export async function cadastrar(api: Api, dados: DadosDoCadastro): Promise<void> {
  await resultado(api.aberta.POST('/api/v1/acesso/app/cadastros/', { body: dados }))
}

export async function verificar(api: Api, token: string): Promise<void> {
  await resultado(api.aberta.POST('/api/v1/acesso/app/verificacoes/', { body: { token } }))
}

// A resposta é a mesma, exista ou não a conta (RN-025).
export async function reenviarVerificacao(api: Api, identificador: string): Promise<void> {
  await resultado(api.aberta.POST('/api/v1/acesso/app/verificacoes/reenviar/', { body: { identificador } }))
}

// A resposta é a mesma, exista ou não a conta (RN-025).
export async function recuperarSenha(api: Api, email: string): Promise<void> {
  await resultado(api.aberta.POST('/api/v1/acesso/app/senhas/recuperar/', { body: { email } }))
}

export async function redefinirSenha(api: Api, token: string, senha: string): Promise<void> {
  await resultado(api.aberta.POST('/api/v1/acesso/app/senhas/redefinir/', { body: { token, senha } }))
}

const TOKEN_QUE_NAO_VALE = new Set(['CONVITE_INVALIDO', 'LINK_INVALIDO'])

/** O convite ou o link não vale. Um token recusado pelo formato é, para o usuário, um link que não vale. */
export function tokenRecusado(erro: unknown): boolean {
  if (!(erro instanceof ErroDaApi)) return false
  if (TOKEN_QUE_NAO_VALE.has(erro.codigo)) return true
  if (erro.codigo !== 'VALIDATION_ERROR' || typeof erro.detalhes !== 'object' || erro.detalhes === null) {
    return false
  }
  const campos = Object.keys(erro.detalhes)
  return campos.length > 0 && campos.every((campo) => campo === 'token')
}
