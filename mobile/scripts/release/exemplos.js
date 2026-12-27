// Só para os testes: um manifesto certo na forma do `aapt2 dump xmltree`, com as mudanças pedidas.
const ANDROID = 'http://schemas.android.com/apk/res/android'

const PERMISSOES = [
  'android.permission.INTERNET',
  'android.permission.USE_BIOMETRIC',
  'android.permission.USE_FINGERPRINT',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.ACCESS_WIFI_STATE',
  'android.permission.CAMERA',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.DETECT_SCREEN_CAPTURE',
  'android.permission.WAKE_LOCK',
  'com.google.android.c2dm.permission.RECEIVE',
  'app.clubmanager.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
]

const texto = (nome, valor) => `A: ${ANDROID}:${nome}(0x01010003)="${valor}" (Raw: "${valor}")`
const outro = (nome, valor) => `A: ${ANDROID}:${nome}(0x01010280)=${valor}`

function manifestoDeExemplo(mudancas = {}) {
  const {
    pacote = 'app.clubmanager',
    versionCode = '1',
    versionName = '1.0.0',
    permissoes = PERMISSOES,
    esquemas = ['clubmanager'],
    configChanges = '0xc0003fb4',
    telas = [],
    allowBackup = 'false',
    ...daAplicacao
  } = mudancas
  const atributos = Object.entries({ allowBackup, ...daAplicacao }).filter(([, valor]) => valor !== null)
  return [
    `N: android=${ANDROID} (line=2)`,
    '  E: manifest (line=2)',
    `    ${outro('versionCode', versionCode)}`,
    `    ${texto('versionName', versionName)}`,
    `    A: package="${pacote}" (Raw: "${pacote}")`,
    ...permissoes.flatMap((nome) => ['      E: uses-permission (line=11)', `        ${texto('name', nome)}`]),
    '      E: queries (line=15)',
    '        E: intent (line=16)',
    '          E: data (line=21)',
    `            ${texto('scheme', 'https')}`,
    '      E: application (line=90)',
    ...atributos.map(([nome, valor]) => `        ${outro(nome, valor)}`),
    '        E: activity (line=136)',
    `          ${texto('name', 'app.clubmanager.MainActivity')}`,
    `          ${outro('configChanges', configChanges)}`,
    '          E: intent-filter (line=149)',
    ...esquemas.flatMap((nome) => [
      '            E: data (line=155)',
      `              ${texto('scheme', nome)}`,
    ]),
    ...telas.flatMap((nome) => ['        E: activity (line=170)', `          ${texto('name', nome)}`]),
    '',
  ].join('\n')
}

module.exports = { PERMISSOES, manifestoDeExemplo }
