import type { AcaoDeUsuario } from './api/acesso'
import type { TipoDeItem } from './api/permissoes'

// O que cada ação sensível do admin faz. Ao mudar um texto, veja o do aplicativo (`mobile/src/textos.ts`).

export const DO_USUARIO: Record<AcaoDeUsuario, (nome: string) => string> = {
  desativar: (nome) => `${nome} perde o acesso agora, no site e no app, e sai de todos os aparelhos.`,
  reativar: (nome) => `${nome} volta a poder entrar.`,
  'tornar-admin': (nome) =>
    `${nome} passa a poder tudo no sistema, inclusive gerenciar usuários e permissões.`,
  'remover-admin': (nome) => `${nome} deixa de ser admin agora.`,
}

// O cadastro que aguarda verificação (RF-206 e RF-207).

export const REENVIAR_VERIFICACAO = (nome: string, email: string, ate: string) =>
  `Enviamos outro link de verificação para ${email}, o e-mail de ${nome}. O prazo continua o mesmo: ${ate}.`

export const VERIFICACAO_REENVIADA = (email: string) =>
  `Pedimos o envio de outro link para ${email}. Se ele não chegar, confira com a pessoa se a caixa dela está ` +
  'cheia ou se o e-mail foi digitado errado.'

export const EXCLUIR_CADASTRO = (nome: string) =>
  `O cadastro de ${nome} sai do sistema, e não dá para desfazer. O nome de usuário e o e-mail ficam livres, ` +
  'e a pessoa precisa de outro convite.'

export const CADASTRO_EXCLUIDO =
  'Cadastro excluído. O nome de usuário e o e-mail ficaram livres. Gere outro convite.'

/** Outro admin excluiu, ou o sistema descartou, enquanto a lista estava aberta. */
export const CADASTRO_JA_SAIU =
  'Este cadastro não existe mais: ele foi excluído ou o prazo para verificar o e-mail acabou. Se a pessoa ainda ' +
  'precisar do acesso, gere outro convite.'

export const DO_CONVITE = {
  regenerar: 'O link atual deixa de funcionar e um novo é criado, com 24 horas.',
  revogar: 'O link deixa de funcionar.',
}

const ITEM: Record<TipoDeItem, string> = { cargos: 'cargo', setores: 'setor' }

export const DO_ITEM = {
  desativar: (tipo: TipoDeItem, nome: string) =>
    `O ${ITEM[tipo]} ${nome} sai das opções de classificação e deixa de conceder permissões.`,
  reativar: (tipo: TipoDeItem, nome: string) =>
    `O ${ITEM[tipo]} ${nome} volta a aparecer nas opções e as concessões ligadas a ele voltam a valer.`,
}

export const DA_PERMISSAO = {
  conceder: (permissao: string, alvo: string) => `Conceder "${permissao}" a ${alvo}?`,
  revogar: (permissao: string) =>
    `Quem só tinha "${permissao}" por esta concessão perde a permissão na hora.`,
  concederAcessoTotal: (nome: string) =>
    `${nome} passa a ter todas as permissões do catálogo, menos auto-aprovação e a administração do ` +
    'sistema. A pessoa é notificada.',
  revogarAcessoTotal: (nome: string) =>
    `${nome} perde na hora as permissões vindas do acesso total. A pessoa é notificada.`,
}

export const DA_CLASSIFICACAO = {
  salvar: (nome: string) =>
    `A classificação de ${nome} passa a valer na hora. A pessoa é notificada.`,
  tirarCargo: (nome: string) =>
    `${nome} fica sem cargo e sem setores, volta ao dashboard básico. A pessoa é notificada.`,
}

export const DESATIVAR_NO_CATALOGO = {
  motivo:
    'Este motivo deixa de aparecer nas novas decisões. Decisões já registradas mantêm o texto original.',
  categoriaFinanceira: (nome: string) =>
    `A categoria "${nome}" sai das opções para novos lançamentos. Os registros antigos mantêm a categoria.`,
  categoriaDeEvento: (nome: string) =>
    `A categoria "${nome}" sai das opções para novos eventos. Eventos antigos mantêm a categoria.`,
  categoriaDeDocumento: (nome: string) =>
    `A categoria "${nome}" sai das opções para novos documentos. Documentos antigos mantêm a categoria.`,
}

export const DA_CHAVE_PIX = {
  cadastrar:
    'A chave passa a poder ser escolhida em cobranças e recorrências. Confira a chave e o recebedor.',
  cadastrarPadrao:
    'Ela passa a ser a chave padrão, e as próximas cobranças a usam. Confira a chave e o recebedor.',
  salvar: 'As próximas cobranças com esta chave usam os dados novos. Confira a chave e o recebedor.',
  marcarPadrao:
    'Esta chave passa a ser usada por padrão nas novas cobranças, no lugar da chave padrão atual.',
  desativar:
    'Esta chave deixa de aparecer nas novas cobranças. Cobranças já emitidas mantêm a chave gravada.',
  desativarPadrao:
    'Esta chave deixa de ser a padrão e sai das novas cobranças. Cobranças já emitidas mantêm a chave ' +
    'gravada.',
  reativar:
    'A chave volta a poder ser escolhida, e as recorrências paradas por ela voltam a gerar cobranças.',
}

export const RESTAURAR_MARCA =
  'Nome, cores e tema padrão voltam ao neutro e o escudo, o símbolo e os ícones atuais são ' +
  'desvinculados. Os registros continuam na auditoria. Os estilos do clube não mudam.'

export const RETIRAR_VERSAO_DO_APLICATIVO = (versao: string) =>
  `Retirar a versão ${versao}? Ela deixa de ser oferecida. Quem já instalou continua com ela. Para corrigir, ` +
  'publique outra com código maior.'

export const DESATIVAR_ESTILO = (nome: string, base: 'claro' | 'escuro') =>
  `Desativar "${nome}"? Quem usa este estilo volta para o tema ${base === 'claro' ? 'Claro' : 'Escuro'}. ` +
  'Você pode reativar depois.'
