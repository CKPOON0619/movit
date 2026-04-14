import { defineConfig } from 'vitest/config';
import { WxtVitest } from 'wxt/testing';

export default defineConfig({
  // WxtVitest returns a Promise<PluginOption[]> — cast needed due to
  // Vite version mismatch between WXT's internal Vite and top-level Vitest
  plugins: [WxtVitest() as any],
});
