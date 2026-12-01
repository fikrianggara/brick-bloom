import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'node',
      include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
      exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**'],
      coverage: {
        provider: 'v8',
        include: ['src/domain/**/*.ts', 'src/persistence/**/*.ts'],
        exclude: ['src/**/*.test.ts', 'src/domain/test-utils.ts'],
        thresholds: {
          'src/domain/**': { lines: 90 },
          'src/persistence/**': { lines: 90 },
        },
      },
    },
  }),
);
