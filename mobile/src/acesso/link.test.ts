import { reconhecerLink, ROTA_DO_LINK } from './link'

// Endereços quaisquer: o reconhecimento olha só a forma do caminho, nunca o endereço.
const H = 'http://localhost:5173'
const S = 'https://clube.exemplo.org'

const convite = (token: string) => ({ tipo: 'convite', token })
const verificacao = (token: string) => ({ tipo: 'verificacao', token })
const redefinicao = (token: string) => ({ tipo: 'redefinicao', token })

describe('reconhecimento do link colado', () => {
  it.each([
    [`${H}/convite/AbC_d-9`, convite('AbC_d-9')],
    [`${S}/verificar/eyJ1Ijo:1vX:assin`, verificacao('eyJ1Ijo:1vX:assin')],
    [
      `${S}/redefinir-senha/0190a0b0-0000-7000-8000-0000000000a1.cbf-3a9f`,
      redefinicao('0190a0b0-0000-7000-8000-0000000000a1.cbf-3a9f'),
    ],
    [`  ${H}/convite/abc  `, convite('abc')],
    [`\n${H}/convite/abc\n`, convite('abc')],
    [`Olá! Use este link: ${H}/convite/abc\nAté logo.`, convite('abc')],
    [`Seu convite: ${H}/convite/abc.`, convite('abc')],
    [`(${H}/convite/abc)`, convite('abc')],
    [`${H}/convite/abc/`, convite('abc')],
    [`${H}/convite/abc?origem=zap`, convite('abc')],
    [`${H}/convite/abc#topo`, convite('abc')],
    [`${S}/verificar/eyJ1Ijo%3A1vX%3Aassin`, verificacao('eyJ1Ijo:1vX:assin')],
    [`${S}/app/convite/abc`, convite('abc')],
    ['HTTPS://clube.exemplo.org/convite/abc', convite('abc')],
    [`${H}/convite/abc e de novo ${H}/convite/abc`, convite('abc')],
    [`<${H}/convite/abc>`, convite('abc')],
  ])('reconhece %j', (texto, esperado) => {
    expect(reconhecerLink(texto)).toEqual(esperado)
  })

  it.each([
    [`${H}/convite/abc e ${H}/convite/xyz`],
    [`${H}/convite/abc e ${S}/verificar/def`],
    [''],
    ['   '],
    ['abc'],
    [`${H}/entrar`],
    [`${H}/convite/`],
    [`${H}/convite`],
    [`${H}/Convite/abc`],
    [`${H}/convite/abc/extra`],
    [`${S}/verificar/abc%2`],
    [`${S}/verificar/abc%ZZ`],
    [`${S}/convite/a%20b`],
    ['clubmanager://convite/abc'],
    ['clube.exemplo.org/convite/abc'],
  ])('não reconhece %j', (texto) => {
    expect(reconhecerLink(texto)).toBeNull()
  })

  it('cada tipo de link leva à tela do fluxo, por um caminho sem o token', () => {
    expect(ROTA_DO_LINK).toEqual({
      convite: '/cadastro',
      verificacao: '/verificacao',
      redefinicao: '/nova-senha',
    })
  })
})
