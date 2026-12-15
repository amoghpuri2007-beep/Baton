import { defineProject } from 'vitest/config';
import { WxtVitest } from 'wxt/testing/vitest-plugin';

export default defineProject({
  // `root` so WXT finds ./entrypoints when Vitest is run from the repo root.
  plugins: [WxtVitest({ root: import.meta.dirname })],
  test: {
    name: 'extension',
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
  },
});
