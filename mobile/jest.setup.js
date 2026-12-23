// Preparação comum dos testes do app: a rede do aparelho é sempre a fronteira falsa, começando conectada. A
// autenticação do aparelho e o bloqueio de captura também: biometria cadastrada, confirmando na hora.
jest.mock('@react-native-community/netinfo', () => jest.requireActual('./src/test/redeFalsa').netInfoFalso)
jest.mock('expo-local-authentication', () => jest.requireActual('./src/test/protecaoFalsa').autenticacaoFalsa)
jest.mock('expo-screen-capture', () => jest.requireActual('./src/test/protecaoFalsa').capturaFalsa)

beforeEach(() => {
  jest.requireActual('./src/test/redeFalsa').definirRede(true)
  jest.requireActual('@tanstack/react-query').onlineManager.setOnline(true)
  jest.requireActual('./src/test/protecaoFalsa').reiniciarProtecaoFalsa()
  jest.requireActual('./src/seguranca/confirmacaoForte').reiniciarConfirmacaoForte()
})
