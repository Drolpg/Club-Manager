import { ErroDaApi } from '@/api/erros'
import { mensagemDoErro, TEXTOS } from '@/textos'

// Os literais esperados ficam escritos aqui, conferidos letra a letra contra o catálogo da especificação.
describe('textos do feed e dos comunicados', () => {
  it.each([
    [TEXTOS.inicioFeed, 'Feed'],
    [TEXTOS.feedTitulo, 'Feed'],
    [TEXTOS.publicarComunicado, 'Publicar comunicado'],
    [TEXTOS.despublicados, 'Despublicados'],
    [TEXTOS.fixados, 'Fixados'],
    [TEXTOS.reacaoComContagem('Ciente', 2), 'Ciente 2'],
    [
      TEXTOS.contagensDeReacao(['Ciente 2', 'De acordo 1', 'Dúvida 0', 'Comemoração 0']),
      'Ciente 2 · De acordo 1 · Dúvida 0 · Comemoração 0',
    ],
    [TEXTOS.comentarios(0), '0 comentários'],
    [TEXTOS.comentarios(1), '1 comentário'],
    [TEXTOS.comentarios(2), '2 comentários'],
    [TEXTOS.despublicadoPor('Ana', 'Revisão'), 'Despublicado por Ana: Revisão'],
    [TEXTOS.documentosDoComunicado, 'Documentos'],
    [TEXTOS.quemReagiu, 'Quem reagiu'],
    [TEXTOS.reacaoComNomes('Ciente', 'Ana, Bia'), 'Ciente: Ana, Bia'],
    [TEXTOS.editarComunicado, 'Editar comunicado'],
    [TEXTOS.fixar, 'Fixar'],
    [TEXTOS.desafixar, 'Desafixar'],
    [TEXTOS.despublicar, 'Despublicar'],
    [TEXTOS.republicar, 'Republicar'],
    [TEXTOS.comentariosTitulo, 'Comentários'],
    [TEXTOS.nenhumComentario, 'Nenhum comentário ainda.'],
    [TEXTOS.campoSeuComentario, 'Seu comentário'],
    [TEXTOS.comentar, 'Comentar'],
    [TEXTOS.carregarMaisComentarios, 'Carregar mais comentários'],
    [TEXTOS.oculto, 'Oculto'],
    [TEXTOS.motivoDoComentario('Fora de pauta'), 'Motivo: Fora de pauta'],
    [TEXTOS.editarComentario, 'Editar comentário'],
    [TEXTOS.salvar, 'Salvar'],
    [TEXTOS.cancelar, 'Cancelar'],
    [TEXTOS.ocultar, 'Ocultar'],
    [TEXTOS.campoMotivoDaOcultacao, 'Motivo da ocultação'],
    [TEXTOS.reexibir, 'Reexibir'],
    [TEXTOS.campoTipoDeComunicado, 'Tipo'],
    [TEXTOS.campoTituloDoComunicado, 'Título'],
    [TEXTOS.campoTextoDoComunicado, 'Texto'],
    [TEXTOS.documentosDaAba, 'Documentos da aba'],
    [TEXTOS.nenhumDocumentoVigenteNaAba, 'Nenhum documento vigente na aba.'],
    [TEXTOS.carregarMaisDocumentos, 'Carregar mais documentos'],
    [TEXTOS.publicar, 'Publicar'],
    [TEXTOS.salvarEdicao, 'Salvar edição'],
    [TEXTOS.nenhumComunicadoPublicado, 'Nenhum comunicado publicado ainda.'],
    [TEXTOS.nenhumComunicadoDespublicado, 'Nenhum comunicado despublicado.'],
    [TEXTOS.comunicadoAtualizado, 'Pronto: o comunicado foi atualizado.'],
  ])('%j é o texto do catálogo', (texto, esperado) => {
    expect(texto).toBe(esperado)
  })

  it('monta a linha do comunicado com ou sem editado e fixado', () => {
    expect(TEXTOS.linhaDoComunicado('Comunicado', 'Ana', '10/12/2026 14:30', false, false)).toBe(
      'Comunicado · Ana · 10/12/2026 14:30',
    )
    expect(TEXTOS.linhaDoComunicado('Pauta', 'Ana', '10/12/2026 14:30', true, false)).toBe(
      'Pauta · Ana · 10/12/2026 14:30 · editado',
    )
    expect(TEXTOS.linhaDoComunicado('Comunicado', 'Ana', '10/12/2026 14:30', false, true)).toBe(
      'Comunicado · Ana · 10/12/2026 14:30 · fixado',
    )
    expect(TEXTOS.linhaDoComunicado('Pauta', 'Ana', '10/12/2026 14:30', true, true)).toBe(
      'Pauta · Ana · 10/12/2026 14:30 · editado · fixado',
    )
  })

  it.each([
    ['COMUNICADO', 'Comunicado'],
    ['PAUTA', 'Pauta'],
  ])('o tipo %s aparece como %s', (codigo, texto) => {
    expect(TEXTOS.tiposDeComunicado[codigo]).toBe(texto)
  })

  it.each([
    ['CIENTE', 'Ciente'],
    ['DE_ACORDO', 'De acordo'],
    ['DUVIDA', 'Dúvida'],
    ['COMEMORACAO', 'Comemoração'],
  ])('a reação %s aparece como %s', (codigo, texto) => {
    expect(TEXTOS.reacoes[codigo]).toBe(texto)
  })

  it.each([
    ['editar_comunicado', 'Editar comunicado'],
    ['despublicar', 'Despublicar'],
    ['republicar', 'Republicar'],
    ['fixar', 'Fixar'],
    ['desafixar', 'Desafixar'],
  ])('a ação %s do comunicado é o botão %s', (codigo, texto) => {
    expect(TEXTOS.acoesDoComunicado[codigo]).toBe(texto)
  })

  it.each([
    ['COMUNICADO_NAO_PUBLICADO', 'O comunicado não está publicado.'],
    ['COMUNICADO_JA_PUBLICADO', 'O comunicado já está publicado.'],
    ['COMUNICADO_JA_DESPUBLICADO', 'O comunicado já está despublicado.'],
    ['JA_ESTA_FIXADO', 'O comunicado já está fixado.'],
    ['NAO_ESTA_FIXADO', 'O comunicado não está fixado.'],
    ['SEM_REACAO', 'Você não tem uma reação neste comunicado.'],
    ['COMENTARIO_JA_OCULTO', 'O comentário já está oculto.'],
    ['COMENTARIO_NAO_ESTA_OCULTO', 'O comentário não está oculto.'],
  ])('%s mostra o texto do catálogo', (codigo, texto) => {
    expect(mensagemDoErro(new ErroDaApi(422, codigo, 'mensagem da API'))).toBe(texto)
  })
})
