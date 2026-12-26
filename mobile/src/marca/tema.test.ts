import { MARCA_NEUTRA } from './marcaNeutra'
import { estiloDaBarra, temaDoApp } from './tema'

const NEUTRO_CLARO = MARCA_NEUTRA.temas.claro

describe('tema do app a partir dos tokens da API', () => {
  it('mapeia os 37 tokens da API para o tema do app', () => {
    const cor = (i: number) => `#0000${String(i).padStart(2, '0')}`
    const tokens = Object.fromEntries(Object.keys(NEUTRO_CLARO).map((chave, i) => [chave, cor(i)]))
    const tema = temaDoApp(tokens, NEUTRO_CLARO)
    expect(tema).toEqual({
      fundo: '#000000',
      superficie: '#000001',
      superficieSutil: '#000002',
      borda: '#000003',
      bordaCampo: '#000004',
      texto: '#000005',
      textoSuave: '#000006',
      ok: '#000007',
      aviso: '#000008',
      erro: '#000009',
      textoSobreErro: '#000010',
      marcaPrimaria: '#000011',
      marcaPrimariaPressionada: '#000012',
      textoSobrePrimaria: '#000013',
      marcaSecundaria: '#000014',
      textoSobreSecundaria: '#000015',
      marcaAcento: '#000016',
      textoSobreAcento: '#000017',
      superficieDestaque: '#000018',
      textoDestaque: '#000019',
      destaqueFundo: '#000020',
      destaqueLuz: '#000021',
      destaqueTexto: '#000022',
      destaqueTextoSuave: '#000023',
      destaqueAviso: '#000024',
      destaqueAcao: '#000025',
      destaqueTextoSobreAcao: '#000026',
      destaqueOk: '#000027',
      destaqueErro: '#000028',
      destaqueBorda: '#000029',
      destaqueFilete: '#000030',
      telaFundo: '#000031',
      telaLuz: '#000032',
      telaLuzSuave: '#000033',
      cartaoFundo: '#000034',
      cartaoSutil: '#000035',
      cartaoBorda: '#000036',
    })
  })

  it('valor ausente ou fora de #RRGGBB usa o do tema neutro; chave desconhecida é ignorada', () => {
    const tokens = { '--fundo': 'red', '--texto': '#12345', '--borda': '#ABCDEF', '--nova': '#000000' }
    const tema = temaDoApp(tokens, NEUTRO_CLARO)
    expect(tema.fundo).toBe(NEUTRO_CLARO['--fundo'])
    expect(tema.texto).toBe(NEUTRO_CLARO['--texto'])
    expect(tema.borda).toBe('#ABCDEF')
    expect(tema.marcaPrimaria).toBe(NEUTRO_CLARO['--marca-primaria'])
    expect(Object.keys(tema)).not.toContain('nova')
  })

  it('sem tokens, vale o tema neutro inteiro', () => {
    expect(temaDoApp(undefined, NEUTRO_CLARO).fundo).toBe(NEUTRO_CLARO['--fundo'])
  })

  it('a barra de status tem texto claro só no tema escuro', () => {
    expect(estiloDaBarra('escuro')).toBe('light')
    expect(estiloDaBarra('claro')).toBe('dark')
    expect(estiloDaBarra('neutro')).toBe('dark')
  })
})
