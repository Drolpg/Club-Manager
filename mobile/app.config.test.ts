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
  it('tem nome e identificador neutros, sem identidade de clube', () => {
    expect(config.name).toBe('Club Manager')
    expect(config.slug).toBe('club-manager')
    expect(config.android?.package).toBe('app.clubmanager')
  })

  it('usa ícone, ícone adaptativo e tela de abertura neutros, do próprio projeto', () => {
    expect(config.icon).toBe('./assets/icone.png')
    expect(config.android?.adaptiveIcon).toEqual({
      foregroundImage: './assets/icone-adaptativo.png',
      backgroundColor: '#1D4ED8',
    })
    const abertura = config.plugins?.find((item) => Array.isArray(item) && item[0] === 'expo-splash-screen')
    expect(abertura).toEqual([
      'expo-splash-screen',
      { image: './assets/abertura.png', imageWidth: 160, backgroundColor: '#F8FAFC' },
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
