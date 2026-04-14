import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-svelte'],
  manifest: {
    name: 'MovIt',
    description:
      'Mirror and match body poses from any video with real-time feedback for yoga and dance coaching',
    permissions: ['activeTab', 'sidePanel', 'storage'],
    host_permissions: ['<all_urls>'],
    icons: {
      16: 'icons/movit-logo-16x16.png',
      48: 'icons/movit-logo-48x48.png',
      128: 'icons/movit-logo-128x128.png',
    },
    action: {
      default_icon: {
        16: 'icons/movit-logo-16x16.png',
        48: 'icons/movit-logo-48x48.png',
        128: 'icons/movit-logo-128x128.png',
      },
      default_title: 'MovIt - Motion Matching',
    },
  },
});
