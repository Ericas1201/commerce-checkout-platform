module.exports = {
  testEnvironment: 'jsdom',
  moduleFileExtensions: ['js', 'json', 'ts', 'vue'],
  transform: {
    '^.+\\.vue$': '<rootDir>/test/vueTransformer.cjs',
    '^.+\\.(t|j)s$': 'babel-jest',
  },
  testMatch: ['**/src/**/*.spec.ts'],
  moduleNameMapper: {
    '\\.(svg)$': '<rootDir>/test/svgMock.cjs',
    '\\.(css|scss)$': '<rootDir>/test/styleMock.cjs',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  collectCoverageFrom: ['src/**/*.{ts,vue}', '!src/main.ts', '!src/env.d.ts'],
  coverageDirectory: 'coverage',
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
};
