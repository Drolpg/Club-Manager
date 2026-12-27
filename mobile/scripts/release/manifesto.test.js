const { PERMISSOES, manifestoDeExemplo } = require('./exemplos')
const { conferirConteudo, conferirManifesto } = require('./manifesto')

const ESPERADO = {
  pacote: 'app.clubmanager',
  versionCode: 1,
  versionName: '1.0.0',
  esquema: 'clubmanager',
  arquiteturas: ['arm64-v8a'],
  host: 'clube.exemplo.org',
  push: true,
}

describe('manifesto do aplicativo pronto', () => {
  it('aceita o manifesto certo, com o esquema https só nas consultas', () => {
    expect(conferirManifesto(manifestoDeExemplo(), ESPERADO)).toEqual([])
  })

  it('aceita as travas escritas como falso', () => {
    const manifesto = manifestoDeExemplo({ debuggable: 'false', usesCleartextTraffic: 'false' })
    expect(conferirManifesto(manifesto, ESPERADO)).toEqual([])
  })

  it.each([
    [{ pacote: 'app.outro' }, /Pacote.*app\.outro/],
    [{ versionCode: '2' }, /Código da versão/],
    [{ versionName: '0.1.0' }, /Nome da versão/],
    [{ debuggable: 'true' }, /depurável/],
    [{ testOnly: 'true' }, /só de teste/],
    [{ allowBackup: 'true' }, /backup/],
    [{ allowBackup: null }, /backup/],
    [{ usesCleartextTraffic: 'true' }, /sem TLS/],
    [{ networkSecurityConfig: '@0x7f150002' }, /networkSecurityConfig/],
    [{ permissoes: [...PERMISSOES, 'android.permission.READ_CONTACTS'] }, /a mais: .*READ_CONTACTS/],
    [{ permissoes: PERMISSOES.slice(1) }, /falta: android\.permission\.INTERNET/],
    [{ esquemas: ['clubmanager', 'exp+club-manager'] }, /inesperado: exp\+club-manager/],
    [{ esquemas: [] }, /Falta o esquema clubmanager/],
    [{ configChanges: '0x80003fb4' }, /fontScale/],
    [{ telas: ['expo.modules.devlauncher.launcher.DevLauncherActivity'] }, /cliente de desenvolvimento/],
  ])('reprova o desvio %j', (mudanca, mensagem) => {
    const erros = conferirManifesto(manifestoDeExemplo(mudanca), ESPERADO)
    expect(erros).toHaveLength(1)
    expect(erros[0]).toMatch(mensagem)
  })

  it('reprova o que não consegue ler, em vez de aprovar no escuro', () => {
    expect(conferirManifesto('', ESPERADO)).toEqual(['O manifesto não pôde ser lido.'])
    const semTela = manifestoDeExemplo().replace('.MainActivity" (', '.Outra" (')
    expect(conferirManifesto(semTela, ESPERADO)).toEqual(['Falta a MainActivity.'])
  })
})

describe('conteúdo do aplicativo pronto', () => {
  const CERTO = {
    lista: ['lib/arm64-v8a/libapp.so', 'assets/index.android.bundle'],
    codigo: Buffer.from('\u0000https://clube.exemplo.org\u0000'),
    configuracao: Buffer.from('{"extra":{"pushDisponivel":true}}'),
  }

  it('aceita a arquitetura pedida, o endereço da API e os avisos ligados', () => {
    expect(conferirConteudo(CERTO, ESPERADO)).toEqual([])
  })

  it.each([
    [{ lista: ['lib/arm64-v8a/a.so', 'lib/x86_64/a.so'] }, /Arquiteturas/],
    [{ lista: [] }, /Arquiteturas/],
    [{ codigo: null }, /JavaScript não foi/],
    [{ codigo: Buffer.from('http://localhost:8000') }, /endereço da API/],
    [{ configuracao: Buffer.from('{"extra":{"pushDisponivel":false}}') }, /Avisos/],
    [{ configuracao: null }, /Avisos/],
  ])('reprova %j', (mudanca, mensagem) => {
    const erros = conferirConteudo({ ...CERTO, ...mudanca }, ESPERADO)
    expect(erros).toHaveLength(1)
    expect(erros[0]).toMatch(mensagem)
  })
})
