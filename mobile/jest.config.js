/** @type {import('jest').Config} */
module.exports = {
  // O app é Android primeiro: os testes rodam com Platform.OS = 'android'.
  preset: 'jest-expo/android',
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/api/esquema.ts', '!src/test/**', '!src/**/*.d.ts'],
  coverageThreshold: {
    global: { lines: 80, branches: 80, functions: 80, statements: 80 },
  },
  // A primeira renderização do roteador, com a cobertura ligada, passa de 5 s no Windows.
  testTimeout: 30000,
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/'],
}
