// As cinco telas de catálogos com um item ativo e um inativo, para as provas que valem para todas.
import {
  ACOES_DE_APROVACOES,
  ACOES_DE_COMUNICACAO,
  ACOES_DE_EVENTOS,
  ACOES_DO_FINANCEIRO,
} from './painelFalso'
import {
  categoria,
  categoriaFinanceira,
  chavePix,
  CHAVES_PIX,
  idDoCatalogo,
  listaDe,
  motivo,
  MOTIVOS,
  rotaDaCategoria,
  rotaDaChavePix,
  rotaDasCategorias,
  rotaDoMotivo,
} from './catalogosFalsos'

export const ID_ATIVO = idDoCatalogo(1)

export interface TelaDoCatalogo {
  nome: string
  rota: string
  titulo: string
  /** A lista de gestão e o que ela devolve: um item ativo e um inativo. */
  lista: string
  itens: ReturnType<typeof listaDe>
  /** O texto que só aparece depois que a lista chegou. */
  carregado: RegExp
  acoes: string
  /** Desativar o item ativo, a escrita usada nas provas de recusa e de sessão. */
  desativar: string
  cabecalhos: string[]
  /** Todos os botões que escrevem, com um nome de cada. */
  escritas: string[]
  editar: string
  salvar: string
  situacaoInativa: string
}

const DAS_CATEGORIAS_SIMPLES = {
  editar: 'Renomear',
  salvar: 'Salvar',
  escritas: ['Criar categoria', 'Desativar', 'Reativar'],
  situacaoInativa: 'Inativa',
  carregado: /^Categoria 1$/,
}

export const TELAS: TelaDoCatalogo[] = [
  {
    nome: 'Motivos de decisão',
    rota: '/motivos',
    titulo: 'Motivos de decisão',
    lista: MOTIVOS,
    itens: listaDe(motivo(1), motivo(2, { ativo: false })),
    carregado: /^Motivo 1$/,
    acoes: ACOES_DE_APROVACOES,
    desativar: rotaDoMotivo(ID_ATIVO, 'desativar'),
    cabecalhos: ['Motivos de decisão', 'Recusa de teste', 'Estorno de teste'],
    escritas: ['Criar', 'Desativar', 'Reativar'],
    editar: 'Editar',
    salvar: 'Salvar',
    situacaoInativa: 'Inativo',
  },
  {
    ...DAS_CATEGORIAS_SIMPLES,
    nome: 'Categorias financeiras',
    rota: '/categorias-financeiras',
    titulo: 'Categorias financeiras',
    lista: rotaDasCategorias('financeiro'),
    itens: listaDe(categoriaFinanceira(1), categoriaFinanceira(2, { ativa: false })),
    acoes: ACOES_DO_FINANCEIRO,
    desativar: rotaDaCategoria('financeiro', ID_ATIVO, 'desativar'),
    cabecalhos: ['Categorias financeiras', 'Nova categoria'],
    salvar: 'Salvar nome',
  },
  {
    ...DAS_CATEGORIAS_SIMPLES,
    nome: 'Categorias de evento',
    rota: '/categorias-de-evento',
    titulo: 'Categorias de evento',
    lista: rotaDasCategorias('eventos'),
    itens: listaDe(categoria(1), categoria(2, { ativa: false })),
    acoes: ACOES_DE_EVENTOS,
    desativar: rotaDaCategoria('eventos', ID_ATIVO, 'desativar'),
    cabecalhos: ['Categorias de evento', 'Nova categoria de evento'],
  },
  {
    ...DAS_CATEGORIAS_SIMPLES,
    nome: 'Categorias de documento',
    rota: '/categorias-de-documento',
    titulo: 'Categorias de documento',
    lista: rotaDasCategorias('comunicacao'),
    itens: listaDe(categoria(1), categoria(2, { ativa: false })),
    acoes: ACOES_DE_COMUNICACAO,
    desativar: rotaDaCategoria('comunicacao', ID_ATIVO, 'desativar'),
    cabecalhos: ['Categorias de documento', 'Nova categoria de documento'],
  },
  {
    nome: 'Chaves Pix',
    rota: '/chaves-pix',
    titulo: 'Chaves Pix',
    lista: CHAVES_PIX,
    itens: listaDe(chavePix(1), chavePix(2, { ativa: false })),
    carregado: /pix1@clube/,
    acoes: ACOES_DO_FINANCEIRO,
    desativar: rotaDaChavePix(ID_ATIVO, 'desativar'),
    cabecalhos: ['Chaves Pix', 'Nova chave Pix'],
    escritas: ['Cadastrar chave Pix', 'Marcar padrão', 'Desativar', 'Reativar'],
    editar: 'Editar',
    salvar: 'Salvar chave',
    situacaoInativa: 'Inativa',
  },
]
