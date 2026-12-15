import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'Baton',
    description: 'Move AI chat context between assistants.',
    // Only what M0 uses. Add permissions with the feature that needs them (CLAUDE.md hard rule 5).
    permissions: ['sidePanel'],
    action: { default_title: 'Open Baton' },
  },
});
