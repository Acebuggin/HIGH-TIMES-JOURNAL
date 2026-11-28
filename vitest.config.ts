import { defineConfig } from 'vitest/config';
import path from 'node:path';

const root = path.resolve(__dirname);

export default defineConfig({
  resolve: {
    alias: {
      'server-only': path.join(root, 'tests/stubs/server-only.ts'),
      '@htt/engine': path.join(root, 'packages/engine/src/index.ts'),
      '@htt/analytics': path.join(root, 'packages/analytics/src/index.ts'),
      '@htt/import': path.join(root, 'packages/import/src/index.ts'),
      '@htt/db/schema': path.join(root, 'packages/db/src/schema.ts'),
      '@htt/db': path.join(root, 'packages/db/src/index.ts'),
      '@htt/validation': path.join(root, 'packages/validation/src/index.ts'),
      '@': path.join(root, 'apps/web'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },
  },
});
