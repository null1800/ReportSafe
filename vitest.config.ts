import path from 'path';

export default {
  resolve: {
    alias: {
      'zod': path.resolve(__dirname, 'apps/api/node_modules/zod'),
      '@reportsafe/ui-tokens': path.resolve(__dirname, 'packages/ui-tokens/src'),
      '@reportsafe/api-client': path.resolve(__dirname, 'packages/api-client/src'),
    },
  },
  test: {
    globals: true,
  },
};
