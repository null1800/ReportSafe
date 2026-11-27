import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      zod: new URL('../../node_modules/zod/index.cjs', import.meta.url).pathname,
    },
  },
  test: { environment: 'node' },
});
