// Conferências que leem os arquivos do app. Em JavaScript para não pedir os tipos do Node só por elas.
const { readdirSync, readFileSync, statSync } = require('node:fs')
const { join, relative } = require('node:path')

const { lerCatalogo } = require('../test/catalogoDePermissoes')

const RAIZ = join(__dirname, '..')
const CATALOGO = lerCatalogo(join(RAIZ, '..', '..', 'backend'))
const MODULOS = [
  'acesso',
  'permissoes',
  'auditoria',
  'notificacoes',
  'aprovacoes',
  'financeiro',
  'eventos',
  'comunicacao',
  'marca',
  'relatorios',
].join('|')
// Os códigos do catálogo usam o recurso ("cobrancas.criar"), que nem sempre é o nome do módulo: por isso,
// além de "modulo.acao", procura cada código exato. Só conta entre aspas ou crases, para não confundir com
// rota ("/cobrancas/criar"), chave de consulta ("cobrancas") nem propriedade (textos.eventos.cancelar).
const CODIGOS = CATALOGO.map((codigo) => codigo.replaceAll('.', String.raw`\.`)).join('|')
const PROIBIDO = new RegExp(
  String.raw`\btem_cargo\b|\.admin\b|(['"\x60])(?:(?:${MODULOS})\.[a-z_]+|${CODIGOS})\1`,
  'g',
)
// Os tipos de decisão do financeiro não são permissões, mas "financeiro.estornar" é o código dos dois. Só
// neste arquivo, e só como valor da lista, um "financeiro.*" é aceito; outro código continua proibido.
const TIPOS_DE_DECISAO = join('financeiro', 'tiposDeDecisao.ts')
const VALOR_DE_TIPO_DE_DECISAO = /: 'financeiro\.[a-z_]+',/g
// O tipo de um aviso também não é permissão. Só estes dois, e só no arquivo de destinos.
const DESTINO = join('notificacoes', 'destino.ts')
const AVISOS_COM_LISTA = [
  "'financeiro.diretor_desativado_com_saidas'",
  "'financeiro.diretor_desativado_com_cobrancas'",
]

function arquivosDoApp(pasta) {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) return arquivosDoApp(caminho)
    return /\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : []
  })
}

function usosProibidos(caminho) {
  const texto = readFileSync(caminho, 'utf8')
  let conferido = caminho.endsWith(TIPOS_DE_DECISAO) ? texto.replace(VALOR_DE_TIPO_DE_DECISAO, '') : texto
  if (caminho.endsWith(DESTINO)) {
    for (const aviso of AVISOS_COM_LISTA) conferido = conferido.replace(aviso, '')
  }
  return (conferido.match(PROIBIDO) ?? []).map((uso) => `${relative(RAIZ, caminho)}: ${uso}`)
}

describe('código do app', () => {
  it('não declara armazenamento comum entre as dependências', () => {
    const pacote = JSON.parse(readFileSync(join(RAIZ, '..', 'package.json'), 'utf8'))
    const todas = Object.keys({ ...pacote.dependencies, ...pacote.devDependencies })
    expect(todas.filter((nome) => /async-storage|mmkv|sqlite/i.test(nome))).toEqual([])
  })

  it('lê do backend o catálogo de permissões', () => {
    // Um código de cada módulo que declara permissões: se a leitura de um deles vier vazia, falha aqui.
    expect(CATALOGO).toEqual(
      expect.arrayContaining([
        'acesso.total',
        'cobrancas.criar',
        'comunicacao.publicar',
        'convites.gerenciar',
        'eventos.propor',
        'marca.gerenciar',
        'solicitacoes.reabrir',
      ]),
    )
  })

  it('nenhuma tela decide por cargo, papel de admin ou código de permissão', () => {
    const achados = arquivosDoApp(RAIZ)
      .filter((caminho) => !caminho.endsWith(join('api', 'esquema.ts')))
      .filter((caminho) => !caminho.includes(join('src', 'test')))
      .flatMap(usosProibidos)
    expect(achados).toEqual([])
  })
})
