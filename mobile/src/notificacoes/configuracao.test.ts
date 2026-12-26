import configuracaoDoApp from '../../app.config'

const VARIAVEL = 'GOOGLE_SERVICES_JSON'
const original = process.env[VARIAVEL]

afterEach(() => {
  if (original === undefined) delete process.env[VARIAVEL]
  else process.env[VARIAVEL] = original
})

function pluginDasNotificacoes(config: ReturnType<typeof configuracaoDoApp>): unknown {
  return config.plugins?.find((item) => Array.isArray(item) && item[0] === 'expo-notifications')
}

describe('configuração do push no build', () => {
  it('liga o arquivo do Firebase e o push só quando a variável local aponta o arquivo', () => {
    process.env[VARIAVEL] = 'C:/fora-do-repositorio/google-services.json'
    const config = configuracaoDoApp()
    expect(config.android?.googleServicesFile).toBe('C:/fora-do-repositorio/google-services.json')
    expect(config.extra?.pushDisponivel).toBe(true)
  })

  it('sem a variável, o build não tem arquivo do Firebase e o push fica indisponível', () => {
    delete process.env[VARIAVEL]
    const config = configuracaoDoApp()
    expect(config.android).not.toHaveProperty('googleServicesFile')
    expect(config.extra?.pushDisponivel).toBe(false)
  })

  it('usa o plugin das notificações com o ícone neutro do aviso e o canal que vibra como padrão', () => {
    expect(pluginDasNotificacoes(configuracaoDoApp())).toEqual([
      'expo-notifications',
      { icon: './assets/icone-do-aviso.png', color: '#1D4ED8', defaultChannel: 'pedem_acao_com_vibracao' },
    ])
  })
})
