// Preparação comum dos testes do app: a rede do aparelho é sempre a fronteira falsa, começando conectada.
jest.mock('@react-native-community/netinfo', () => jest.requireActual('./src/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  jest.requireActual('./src/test/redeFalsa').definirRede(true)
  jest.requireActual('@tanstack/react-query').onlineManager.setOnline(true)
})
