// Os temas da API vêm com nomes de variáveis CSS (ADR-021); o app os traduz para o próprio tema (ADR-025).
// O contraste já vem garantido pela API: o app não recalcula cor.
import type { NomeDoTema } from '@/sessao/armazenamento'

export interface Tema {
  fundo: string
  superficie: string
  superficieSutil: string
  borda: string
  bordaCampo: string
  texto: string
  textoSuave: string
  ok: string
  aviso: string
  erro: string
  textoSobreErro: string
  marcaPrimaria: string
  marcaPrimariaPressionada: string
  textoSobrePrimaria: string
  marcaSecundaria: string
  textoSobreSecundaria: string
  marcaAcento: string
  textoSobreAcento: string
  superficieDestaque: string
  textoDestaque: string
  destaqueFundo: string
  destaqueLuz: string
  destaqueTexto: string
  destaqueTextoSuave: string
  destaqueAviso: string
  destaqueAcao: string
  destaqueTextoSobreAcao: string
  destaqueOk: string
  destaqueErro: string
  destaqueBorda: string
  destaqueFilete: string
  telaFundo: string
  telaLuz: string
  telaLuzSuave: string
  cartaoFundo: string
  cartaoSutil: string
  cartaoBorda: string
}

// "hover" não existe no toque: a cor vira a do botão pressionado.
const DA_API: Record<keyof Tema, string> = {
  fundo: '--fundo',
  superficie: '--superficie',
  superficieSutil: '--superficie-sutil',
  borda: '--borda',
  bordaCampo: '--borda-campo',
  texto: '--texto',
  textoSuave: '--texto-suave',
  ok: '--ok',
  aviso: '--aviso',
  erro: '--erro',
  textoSobreErro: '--texto-sobre-erro',
  marcaPrimaria: '--marca-primaria',
  marcaPrimariaPressionada: '--marca-primaria-hover',
  textoSobrePrimaria: '--texto-sobre-primaria',
  marcaSecundaria: '--marca-secundaria',
  textoSobreSecundaria: '--texto-sobre-secundaria',
  marcaAcento: '--marca-acento',
  textoSobreAcento: '--texto-sobre-acento',
  superficieDestaque: '--marca-superficie-destaque',
  textoDestaque: '--marca-texto-destaque',
  destaqueFundo: '--destaque-fundo',
  destaqueLuz: '--destaque-luz',
  destaqueTexto: '--destaque-texto',
  destaqueTextoSuave: '--destaque-texto-suave',
  destaqueAviso: '--destaque-aviso',
  destaqueAcao: '--destaque-acao',
  destaqueTextoSobreAcao: '--destaque-texto-sobre-acao',
  destaqueOk: '--destaque-ok',
  destaqueErro: '--destaque-erro',
  destaqueBorda: '--destaque-borda',
  destaqueFilete: '--destaque-filete',
  telaFundo: '--tela-fundo',
  telaLuz: '--tela-luz',
  telaLuzSuave: '--tela-luz-suave',
  cartaoFundo: '--cartao-fundo',
  cartaoSutil: '--cartao-sutil',
  cartaoBorda: '--cartao-borda',
}

const COR = /^#[0-9A-Fa-f]{6}$/

export const ehCor = (valor: string | undefined): valor is string =>
  valor !== undefined && COR.test(valor)

// Valor ausente ou fora de #RRGGBB usa o do tema neutro; chave que o app não conhece é ignorada.
export function temaDoApp(tokens: Record<string, string> | undefined, neutro: Record<string, string>): Tema {
  const tema = {} as Tema
  for (const [campo, chave] of Object.entries(DA_API) as [keyof Tema, string][]) {
    const valor = tokens?.[chave]
    tema[campo] = ehCor(valor) ? valor : (neutro[chave] ?? '#000000')
  }
  return tema
}

export function estiloDaBarra(nome: NomeDoTema): 'light' | 'dark' {
  return nome === 'escuro' ? 'light' : 'dark'
}

// Os nomes de família são os dos arquivos embutidos pelo plugin do expo-font.
export const FONTES = {
  titulo: 'Outfit_600SemiBold',
  texto: 'Inter_400Regular',
  textoForte: 'Inter_600SemiBold',
  textoNegrito: 'Inter_700Bold',
  valor: 'Outfit_500Medium',
} as const
