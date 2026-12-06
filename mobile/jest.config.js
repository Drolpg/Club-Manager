/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/api/esquema.ts', '!src/test/**', '!src/**/*.d.ts'],
  coverageThreshold: {
    global: { lines: 80, branches: 80, functions: 80, statements: 80 },
  },
  // A primeira renderização do roteador, com a cobertura ligada, passa de 5 s no Windows.
  testTimeout: 30000,
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/'],
}
