import configuracaoDoApp from './app.config'

const config = configuracaoDoApp()

function chavesDe(valor: unknown, caminho = ''): string[] {
  if (Array.isArray(valor)) return valor.flatMap((item, indice) => chavesDe(item, `${caminho}[${indice}]`))
  if (typeof valor !== 'object' || valor === null) return []
  return Object.entries(valor).flatMap(([chave, filho]) => {
    const aqui = `${caminho}.${chave}`
    return [aqui, ...chavesDe(filho, aqui)]
  })
}

describe('configuração do app', () => {
  it('mostra o nome do clube no celular e mantém neutro o que identifica o app', () => {
    expect(config.name).toBe('Unidos do Seis')
    expect(config.scheme).toBe('clubmanager')
    expect(config.slug).toBe('club-manager')
    expect(config.android?.package).toBe('app.clubmanager')
  })

  it('usa o escudo do clube no ícone, no ícone adaptativo e na abertura', () => {
    expect(config.icon).toBe('./assets/icone.png')
    expect(config.android?.adaptiveIcon).toEqual({
      foregroundImage: './assets/icone-adaptativo.png',
      backgroundColor: '#FFFFFF',
    })
    const abertura = config.plugins?.find((item) => Array.isArray(item) && item[0] === 'expo-splash-screen')
    expect(abertura).toEqual([
      'expo-splash-screen',
      { image: './assets/abertura.png', imageWidth: 160, backgroundColor: '#F8FAFC' },
    ])
  })

  it('pede a câmera com o mesmo nome que aparece no celular', () => {
    const fotos = config.plugins?.find((item) => Array.isArray(item) && item[0] === 'expo-image-picker')
    expect(fotos).toEqual([
      'expo-image-picker',
      {
        cameraPermission: 'O Unidos do Seis usa a câmera para fotografar comprovantes de pagamento.',
        microphonePermission: false,
      },
    ])
  })

  it('fica em retrato e com o backup automático do Android desligado', () => {
    expect(config.orientation).toBe('portrait')
    expect(config.android?.allowBackup).toBe(false)
  })

  it('não liga tráfego sem TLS em lugar nenhum', () => {
    expect(JSON.stringify(config)).not.toMatch(/cleartext/i)
  })

  it('bloqueia as permissões do modelo nativo que o app não usa e nunca pede localização nem contas', () => {
    expect(config.android?.blockedPermissions?.slice().sort()).toEqual([
      'android.permission.READ_APP_BADGE',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'com.anddoes.launcher.permission.UPDATE_COUNT',
      'com.android.launcher.permission.INSTALL_SHORTCUT',
      'com.android.launcher.permission.READ_SETTINGS',
      'com.android.launcher.permission.UNINSTALL_SHORTCUT',
      'com.android.launcher.permission.WRITE_SETTINGS',
      'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
      'com.htc.launcher.permission.READ_SETTINGS',
      'com.htc.launcher.permission.UPDATE_SHORTCUT',
      'com.huawei.android.launcher.permission.CHANGE_BADGE',
      'com.huawei.android.launcher.permission.READ_SETTINGS',
      'com.huawei.android.launcher.permission.WRITE_SETTINGS',
      'com.majeur.launcher.permission.UPDATE_BADGE',
      'com.oppo.launcher.permission.READ_SETTINGS',
      'com.oppo.launcher.permission.WRITE_SETTINGS',
      'com.sec.android.provider.badge.permission.READ',
      'com.sec.android.provider.badge.permission.WRITE',
      'com.sonyericsson.home.permission.BROADCAST_BADGE',
      'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
      'me.everything.badger.permission.BADGE_COUNT_READ',
      'me.everything.badger.permission.BADGE_COUNT_WRITE',
    ])
    // No Android 7 e 8 é ela que deixa conferir a digital; sem ela, a confirmação das ações sensíveis falha.
    expect(config.android?.blockedPermissions).not.toContain('android.permission.USE_FINGERPRINT')
    expect(JSON.stringify(config.android?.permissions ?? [])).not.toMatch(/LOCATION|ACCOUNTS|CONTACTS/)
  })

  it('não guarda client id nem segredo', () => {
    expect(chavesDe(config).filter((chave) => /client|secret|segredo|key/i.test(chave))).toEqual([])
    expect(JSON.stringify(config)).not.toMatch(/googleusercontent/)
  })

  it('aponta o CMake do SDK pelo plugin do próprio app, sem caminho da máquina', () => {
    expect(config.plugins).toContain('./plugins/cmake-do-sdk')
    expect(JSON.stringify(config)).not.toMatch(/cmake[\\/]\d/i)
  })

  it('desliga o mapa de rotas que o Expo Router cria sozinho', () => {
    expect(config.plugins).toContainEqual(['expo-router', { sitemap: false }])
  })

  it('tem código de versão inteiro positivo e a mesma versão do package.json', () => {
    expect(Number.isInteger(config.android?.versionCode)).toBe(true)
    expect(config.android?.versionCode).toBeGreaterThan(0)
    expect(config.version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(config.version).toBe(jest.requireActual<{ version: string }>('./package.json').version)
  })

  it('assina a release pelo plugin do próprio app, sem nada da chave na configuração', () => {
    expect(config.plugins).toContain('./plugins/assinatura-de-release')
    expect(JSON.stringify(config)).not.toMatch(/CM_ASSINATURA|\.p12|\.jks|\.keystore/)
  })

  it('tira o esquema de desenvolvimento só na release', () => {
    const original = process.env.CM_RELEASE
    const doCliente = () =>
      configuracaoDoApp().plugins?.filter((item) => [item].flat()[0] === 'expo-dev-client')
    try {
      delete process.env.CM_RELEASE
      expect(doCliente()).toEqual([])
      process.env.CM_RELEASE = '1'
      expect(doCliente()).toEqual([['expo-dev-client', { addGeneratedScheme: false }]])
    } finally {
      if (original === undefined) delete process.env.CM_RELEASE
      else process.env.CM_RELEASE = original
    }
  })

  it('embute as sete fontes no build pelo plugin do expo-font', () => {
    const plugin = config.plugins?.find((item) => Array.isArray(item) && item[0] === 'expo-font')
    expect(plugin).toBeDefined()
    const { fonts } = (plugin as [string, { fonts: string[] }])[1]
    const fontes = fonts.map((caminho) => caminho.split('/').pop())
    expect(fontes.sort()).toEqual([
      'Inter_400Regular.ttf',
      'Inter_600SemiBold.ttf',
      'Inter_700Bold.ttf',
      'Outfit_500Medium.ttf',
      'Outfit_600SemiBold.ttf',
      'PlusJakartaSans_500Medium.ttf',
      'PlusJakartaSans_700Bold.ttf',
    ])
  })
})
