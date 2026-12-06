import type { ExpoConfig } from 'expo/config'

// Os arquivos .ttf vêm dos pacotes das fontes (OFL); o plugin os embute no build, sem rede (RNF-21).
const FONTES = [
  '@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf',
  '@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf',
  '@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf',
  '@expo-google-fonts/plus-jakarta-sans/500Medium/PlusJakartaSans_500Medium.ttf',
  '@expo-google-fonts/plus-jakarta-sans/700Bold/PlusJakartaSans_700Bold.ttf',
].map((arquivo) => `./node_modules/${arquivo}`)

// Nome e identificador neutros: a identidade do clube vem da API, nunca do build (RNF-12).
export default function configuracaoDoApp(): ExpoConfig {
  return {
    name: 'Club Manager',
    slug: 'club-manager',
    scheme: 'clubmanager',
    version: '0.1.0',
    orientation: 'portrait',
    icon: './assets/icone.png',
    android: {
      package: 'app.clubmanager',
      adaptiveIcon: { foregroundImage: './assets/icone-adaptativo.png', backgroundColor: '#1D4ED8' },
      // O token e o ID de instalação não podem voltar em outro aparelho por backup.
      allowBackup: false,
      // Permissões que o modelo do projeto nativo e as bibliotecas trazem e que nenhuma tela usa (a biometria
      // vem do armazenamento seguro, sem uso aqui). Localização e contas nunca.
      blockedPermissions: [
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.VIBRATE',
        'android.permission.USE_BIOMETRIC',
        'android.permission.USE_FINGERPRINT',
      ],
    },
    plugins: [
      'expo-router',
      'expo-secure-store',
      ['expo-font', { fonts: FONTES }],
      ['expo-splash-screen', { image: './assets/abertura.png', imageWidth: 160, backgroundColor: '#F8FAFC' }],
      '@react-native-google-signin/google-signin',
      './plugins/cmake-do-sdk',
    ],
  }
}
