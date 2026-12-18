import { ErroDaApi } from '@/api/erros'
import { mensagemDoErro, TEXTOS } from '@/textos'

// Os literais esperados ficam escritos aqui. Conferi-los contra o catálogo da especificação é parte da
// revisão.
describe('textos dos documentos e das atas', () => {
  it.each([
    [TEXTOS.inicioDocumentos, 'Documentos'],
    [TEXTOS.documentosTitulo, 'Documentos'],
    [TEXTOS.enviarDocumento, 'Enviar documento'],
    [TEXTOS.registrarAta, 'Registrar ata'],
    [TEXTOS.filtroTipo, 'Tipo'],
    [TEXTOS.filtroTodosOsTipos, 'Todos'],
    [TEXTOS.filtroArquivados, 'Arquivados'],
    [TEXTOS.reuniaoDe('12/12/2026'), 'reunião de 12/12/2026'],
    [
      TEXTOS.linhaDoDocumento('Ata', 'reunião de 12/12/2026', 3, 'Ana'),
      'Ata · reunião de 12/12/2026 · versão 3 · enviado por Ana',
    ],
    [
      TEXTOS.linhaDoCabecalhoDoDocumento('Documento', 'Institucional', 'Ana', '12/12/2026'),
      'Documento · Institucional · enviado por Ana em 12/12/2026',
    ],
    [TEXTOS.abrirAVersaoVigente, 'Abrir a versão vigente'],
    [TEXTOS.abrirAVersao(2), 'Abrir a versão 2'],
    [TEXTOS.versoes, 'Versões'],
    [TEXTOS.versaoComSituacao(2, 'Substituída'), 'Versão 2 · Substituída'],
    [TEXTOS.nomeETamanho('estatuto.pdf', '850 KB'), 'estatuto.pdf · 850 KB'],
    [TEXTOS.enviadaPorEm('Ana', '12/12/2026'), 'enviada por Ana em 12/12/2026'],
    [TEXTOS.motivoDaVersao('Correção'), 'Motivo: Correção'],
    [TEXTOS.comunicadosQueIndexam, 'Comunicados que indexam'],
    [TEXTOS.nenhumDocumento, 'Nenhum documento encontrado.'],
    [TEXTOS.campoTituloDoDocumento, 'Título'],
    [TEXTOS.campoCategoriaDoDocumento, 'Categoria'],
    [TEXTOS.campoDataDaReuniao, 'Data da reunião (dd/mm/aaaa)'],
    [TEXTOS.campoArquivo, 'Arquivo'],
    [TEXTOS.arquivoEscolhido('estatuto.pdf'), 'Arquivo escolhido: estatuto.pdf'],
    [TEXTOS.campoMotivoDaVersao, 'Motivo'],
    [TEXTOS.documentoAtualizado, 'Pronto: o documento foi atualizado.'],
  ])('%j é o texto do catálogo', (texto, esperado) => {
    expect(texto).toBe(esperado)
  })

  it('a origem some quando o documento não tem categoria nem data de reunião', () => {
    expect(TEXTOS.linhaDoDocumento('Documento', '', 1, 'Ana')).toBe('Documento · versão 1 · enviado por Ana')
    expect(TEXTOS.linhaDoCabecalhoDoDocumento('Documento', '', 'Ana', '12/12/2026')).toBe(
      'Documento · enviado por Ana em 12/12/2026',
    )
  })

  it('o aviso de dado pessoal é o do site, palavra por palavra', () => {
    expect(TEXTOS.avisoDeDadoPessoal).toBe(
      'Este documento ficará visível a todos os diretores. Não envie dado pessoal desnecessário.',
    )
  })

  it.each([
    ['DOCUMENTO', 'Documento'],
    ['ATA', 'Ata'],
  ])('o tipo %s aparece como %s', (codigo, texto) => {
    expect(TEXTOS.tiposDeDocumento[codigo]).toBe(texto)
  })

  it.each([
    ['VIGENTE', 'Vigente'],
    ['ARQUIVADO', 'Arquivado'],
  ])('a situação %s do documento aparece como %s', (codigo, texto) => {
    expect(TEXTOS.situacoesDoDocumento[codigo]).toBe(texto)
  })

  it.each([
    ['VIGENTE', 'Vigente'],
    ['SUBSTITUIDA', 'Substituída'],
  ])('a situação %s da versão aparece como %s', (codigo, texto) => {
    expect(TEXTOS.situacoesDaVersao[codigo]).toBe(texto)
  })

  it.each([
    ['nova_versao', 'Enviar nova versão'],
    ['arquivar', 'Arquivar'],
    ['desarquivar', 'Desarquivar'],
  ])('a ação %s do documento é o botão %s', (codigo, texto) => {
    expect(TEXTOS.acoesDoDocumento[codigo]).toBe(texto)
  })

  it.each([
    ['DOCUMENTO_ARQUIVADO', 'O documento está arquivado.'],
    ['DOCUMENTO_JA_ARQUIVADO', 'O documento já está arquivado.'],
    ['DOCUMENTO_NAO_ESTA_ARQUIVADO', 'O documento não está arquivado.'],
    ['CATEGORIA_INATIVA', 'Esta categoria está inativa.'],
  ])('%s mostra o texto do catálogo', (codigo, texto) => {
    expect(mensagemDoErro(new ErroDaApi(422, codigo, 'mensagem da API'))).toBe(texto)
  })

  it('a data futura mostra a mensagem da API, porque o código também é usado pelos eventos', () => {
    const erro = new ErroDaApi(422, 'DATA_FUTURA', 'A data da reunião não pode estar no futuro.')

    expect(mensagemDoErro(erro)).toBe('A data da reunião não pode estar no futuro.')
  })
})
