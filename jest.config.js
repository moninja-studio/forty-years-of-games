/** اختبارات المحرك فقط: Node + ts-jest بدون React Native. */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/__tests__'],
  testMatch: ['**/*.test.ts'],
  transform: {
    '^.+\\.ts$': ['ts-jest', {
      tsconfig: { module: 'commonjs', target: 'es2020', strict: true, esModuleInterop: true, skipLibCheck: true, types: ['jest', 'node'] },
    }],
  },
};
