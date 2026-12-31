import type { ExpoConfig } from 'expo/config'

import { lerEnderecoPublico } from './plugins/endereco-publico'

// Os arquivos .ttf vêm dos pacotes das fontes (OFL); o plugin os embute no build, sem rede (RNF-21).
const FONTES = [
  '@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf',
  '@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf',
  '@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf',
  '@expo-google-fonts/plus-jakarta-sans/500Medium/PlusJakartaSans_500Medium.ttf',
  '@expo-google-fonts/plus-jakarta-sans/700Bold/PlusJakartaSans_700Bold.ttf',
  '@expo-google-fonts/outfit/500Medium/Outfit_500Medium.ttf',
  '@expo-google-fonts/outfit/600SemiBold/Outfit_600SemiBold.ttf',
].map((arquivo) => `./node_modules/${arquivo}`)

// Os caminhos do site que o app trata (src/acesso/link.ts). A troca de e-mail fica de fora: ela é só do site.
const CAMINHOS_DO_SITE = ['/convite/', '/verificar/', '/redefinir-senha/']

// Com a verificação do Android, o link do clube abre direto no app; sem o assetlinks.json no site, não.
function linksDoSite(): Pick<NonNullable<ExpoConfig['android']>, 'intentFilters'> {
  const publico = lerEnderecoPublico(process.env.EXPO_PUBLIC_API_URL)
  if (!publico) return {}
  const data = CAMINHOS_DO_SITE.map((pathPrefix) => ({ scheme: 'https', host: publico.host, pathPrefix }))
  return {
    intentFilters: [{ action: 'VIEW', autoVerify: true, category: ['BROWSABLE', 'DEFAULT'], data }],
  }
}

// O nome que o celular mostra embaixo do ícone e nos avisos. É fixo no build, como o escudo do ícone: são as
// duas exceções à regra de que a identidade do clube vem da API (RNF-12). O pacote, o esquema e o slug seguem
// neutros; mudar o pacote faria o Android tratar o app como outro.
const NOME_NO_CELULAR = 'Unidos do Seis'

export default function configuracaoDoApp(): ExpoConfig {
  // Caminho local do arquivo do Firebase, fora do repositório (mobile/.env.local). Sem ele, o build não tem
  // push e o resto do app funciona igual (ADR-024).
  const arquivoDoFirebase = process.env.GOOGLE_SERVICES_JSON
  // Só o comando de release define CM_RELEASE: o endereço 'exp+club-manager://' serve ao desenvolvimento.
  const soNaRelease: ExpoConfig['plugins'] =
    process.env.CM_RELEASE === '1' ? [['expo-dev-client', { addGeneratedScheme: false }]] : []
  return {
    name: NOME_NO_CELULAR,
    slug: 'club-manager',
    scheme: 'clubmanager',
    version: '1.3.0',
    orientation: 'portrait',
    icon: './assets/icone.png',
    android: {
      package: 'app.clubmanager',
      // Sobe a cada versão distribuída: o Android recusa instalar por cima um código menor (ADR-029).
      versionCode: 4,
      adaptiveIcon: { foregroundImage: './assets/icone-adaptativo.png', backgroundColor: '#FFFFFF' },
      // O token e o ID de instalação não podem voltar em outro aparelho por backup.
      allowBackup: false,
      ...linksDoSite(),
      ...(arquivoDoFirebase ? { googleServicesFile: arquivoDoFirebase } : {}),
      // Permissões que o modelo do projeto nativo e as bibliotecas trazem e que nenhuma tela usa. A biometria
      // fica liberada para a confirmação nas ações sensíveis (ADR-027), e também a de digital, que é a que
      // vale no Android 7 e 8. Localização e contas nunca.
      blockedPermissions: [
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.VIBRATE',
        // Trazida pela biblioteca de bloqueio de captura só para o aviso de captura, que o app não usa.
        'android.permission.READ_MEDIA_IMAGES',
        // Selo no ícone de fabricantes, da biblioteca de selos que as notificações trazem: o app não usa
        // selo, e o ponto de notificação do Android 8 em diante não depende delas.
        'android.permission.READ_APP_BADGE',
        'com.anddoes.launcher.permission.UPDATE_COUNT',
        'com.android.launcher.permission.INSTALL_SHORTCUT',
        'com.android.launcher.permission.READ_SETTINGS',
        'com.android.launcher.permission.UNINSTALL_SHORTCUT',
        'com.android.launcher.permission.WRITE_SETTINGS',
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
        // Vínculo com a loja para saber a origem da instalação, trazido junto com as notificações: o app não
        // usa.
        'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
      ],
    },
    plugins: [
      ...soNaRelease,
      // Sem o mapa de rotas (`/_sitemap`) que o roteador cria sozinho: o app não usa, e a tela dele quebra.
      ['expo-router', { sitemap: false }],
      'expo-secure-store',
      ['expo-font', { fonts: FONTES }],
      ['expo-splash-screen', { image: './assets/abertura.png', imageWidth: 160, backgroundColor: '#F8FAFC' }],
      '@react-native-google-signin/google-signin',
      './plugins/cmake-do-sdk',
      './plugins/assinatura-de-release',
      './plugins/escrita-sem-repeticao',
      './plugins/fonte-sem-recriar',
      './plugins/aviso-ja-aberto',
      './plugins/ultimo-aviso-tocado',
      // O canal padrão recebe o aviso que pede ação: o servidor manda `pedem_acao`, que o app troca por este
      // (src/notificacoes/sistema.ts).
      [
        'expo-notifications',
        { icon: './assets/icone-do-aviso.png', color: '#1D4ED8', defaultChannel: 'pedem_acao_com_vibracao' },
      ],
      [
        'expo-image-picker',
        {
          cameraPermission: `O ${NOME_NO_CELULAR} usa a câmera para fotografar comprovantes de pagamento.`,
          microphonePermission: false,
        },
      ],
    ],
    // Destino de rota que não existe falha no tsc; os tipos saem de `expo customize`, sem servidor (ADR-025).
    experiments: { typedRoutes: true },
    extra: { pushDisponivel: Boolean(arquivoDoFirebase) },
  }
}
