# MovIt - Development Guide

This guide covers how to set up the development environment, run tests, create production builds, and publish the extension.

---

## Prerequisites

- **Node.js** >= 18 (recommended: 20+)
- **pnpm** (recommended) or npm/yarn
- **Google Chrome** or **Chromium** (for loading the extension)

```bash
# Install pnpm if you don't have it
npm install -g pnpm
```

---

## Project Setup

### 1. Initialize the project

The project uses [WXT](https://wxt.dev) as the extension framework with Svelte 5 and TypeScript.

```bash
# Clone the repo
git clone <repo-url>
cd movit

# Install dependencies
pnpm install
```

### 2. If starting fresh (from scratch)

```bash
# Scaffold a new WXT project (interactive — pick "Svelte" when prompted)
npx wxt@latest init movit
cd movit

# Install the Svelte module and MediaPipe
pnpm i svelte @mediapipe/tasks-vision
pnpm i -D @wxt-dev/module-svelte
```

Then configure `wxt.config.ts`:

```ts
import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-svelte'],
});
```

> **Note**: Do NOT manually add `@sveltejs/vite-plugin-svelte` — the WXT Svelte module handles it automatically.

---

## Project Structure

WXT uses a convention-based project layout. Entrypoint file/folder names determine their role in the extension.

```
movit/
  entrypoints/               # All extension entrypoints
    background.ts            # Service worker (background script)
    sidepanel/               # Side panel UI
      index.html
      main.ts
      App.svelte
    content.ts               # Content script (video detection)
    content.css              # Content script styles
  components/                # Shared Svelte components
  lib/                       # Shared utilities (pose engine, comparison, etc.)
    pose/
      pose-engine.ts         # MediaPipe PoseLandmarker wrapper
      pose-compare.ts        # Pose comparison algorithm
      pose-normalize.ts      # Skeleton normalization
      pose-renderer.ts       # Canvas skeleton drawing
      landmarks.ts           # Landmark constants
    messaging/
      messages.ts            # Message type definitions
  public/                    # Static assets (copied as-is to output)
    icons/
      icon16.png
      icon48.png
      icon128.png
  assets/                    # Assets processed by Vite
  wxt.config.ts              # WXT configuration
  vitest.config.ts           # Unit test configuration
  playwright.config.ts       # E2E test configuration
  tsconfig.json
  package.json
  .output/                   # Build output (gitignored)
    chrome-mv3-dev/          # Dev build
    chrome-mv3/              # Production build
  .wxt/                      # Auto-generated types (gitignored)
```

### Key conventions

- **File names are magic**: `background`, `sidepanel`, `content`, `popup`, `options`, etc. are recognized by WXT and wired into the manifest automatically.
- **Named content scripts** use the pattern `{name}.content.ts` (e.g., `youtube.content.ts`).
- **Manifest is auto-generated** from entrypoints and `wxt.config.ts` — you do not write `manifest.json` by hand.
- Content script options (matches, run_at, etc.) are defined inside the entrypoint file via `defineContentScript()`.

---

## Development

### Start the dev server

```bash
# Chrome (default)
pnpm dev
# or directly:
wxt

# Firefox
wxt -b firefox

# Edge
wxt -b edge
```

This will:
1. Build the extension in dev mode to `.output/chrome-mv3-dev/`
2. Auto-open Chrome with the extension loaded
3. Enable **HMR** for side panel, popup, and options pages
4. Auto-reload content scripts on file save
5. Full extension reload on background script changes

### Load manually (if auto-open is disabled)

1. Open `chrome://extensions`
2. Enable **Developer mode** (toggle in top-right)
3. Click **Load unpacked**
4. Select the `.output/chrome-mv3-dev/` directory

### Useful dev commands

```bash
# Regenerate auto-imports and types (useful after adding new entrypoints)
wxt prepare

# Clean build output
wxt clean
```

---

## Testing

### Unit Tests (Vitest)

Unit tests cover the pose comparison algorithm, normalization math, and extension logic.

#### Setup

```bash
pnpm i -D vitest
```

Create `vitest.config.ts` in the project root:

```ts
import { defineConfig } from 'vitest/config';
import { WxtVitest } from 'wxt/testing/vitest-plugin';

export default defineConfig({
  plugins: [WxtVitest()],
});
```

The `WxtVitest()` plugin automatically:
- Polyfills `browser.*` APIs with `@webext-core/fake-browser` (in-memory)
- Merges Vite settings from `wxt.config.ts`
- Sets up `import.meta.env.BROWSER`, `import.meta.env.MANIFEST_VERSION`, etc.

#### Running unit tests

```bash
# Run all unit tests
pnpm test

# Watch mode (re-runs on file change)
pnpm test:watch

# Run with coverage
pnpm test -- --coverage

# Run a specific test file
pnpm test -- lib/pose/pose-compare.test.ts
```

Add these scripts to `package.json`:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

#### Writing unit tests

```ts
// lib/pose/pose-compare.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { comparePoses } from './pose-compare';

beforeEach(() => {
  fakeBrowser.reset();  // Reset mocked browser state between tests
});

describe('comparePoses', () => {
  it('returns 100% for identical poses', () => {
    const pose = [/* landmarks */];
    expect(comparePoses(pose, pose).score).toBe(100);
  });
});
```

> **Gotcha**: You cannot mock from `#imports`. Look up the real path in `.wxt/types/imports-module.d.ts` and mock that instead.

---

### E2E Tests (Playwright)

E2E tests verify the full extension flow in a real Chromium browser.

#### Setup

```bash
pnpm i -D @playwright/test
npx playwright install chromium
```

Create `playwright.config.ts`:

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  use: {
    // Extensions require headed mode — headless is NOT supported
    headless: false,
  },
});
```

Create a custom test fixture at `e2e/fixtures.ts`:

```ts
import { test as base, chromium, type BrowserContext } from '@playwright/test';
import path from 'path';

export const test = base.extend<{
  context: BrowserContext;
  extensionId: string;
}>({
  context: async ({}, use) => {
    const extensionPath = path.join(__dirname, '..', '.output', 'chrome-mv3');
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      args: [
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
      ],
    });
    await use(context);
    await context.close();
  },
  extensionId: async ({ context }, use) => {
    let [sw] = context.serviceWorkers();
    if (!sw) sw = await context.waitForEvent('serviceworker');
    const extensionId = sw.url().split('/')[2];
    await use(extensionId);
  },
});

export const expect = test.expect;
```

#### Running E2E tests

```bash
# Build the extension first (E2E tests use the production build)
wxt build

# Run E2E tests
pnpm test:e2e
```

Add to `package.json`:

```json
{
  "scripts": {
    "test:e2e": "playwright test"
  }
}
```

#### Important E2E gotchas

- **Must use `channel: 'chromium'`** — Google Chrome and Edge removed the CLI flags needed to sideload extensions. Playwright's bundled Chromium still supports them.
- **Headless mode does NOT support extensions.** On CI, use `xvfb-run` on Linux:
  ```bash
  xvfb-run pnpm test:e2e
  ```
- **Always test against the production build** (`.output/chrome-mv3/`), not the dev output.
- MV3 service workers suspend after ~30s of inactivity. Playwright handles reconnection, but in-flight `evaluate()` calls may throw.

---

## Production Build

### Build the extension

```bash
# Chrome (default)
wxt build

# Firefox
wxt build -b firefox

# Analyze bundle sizes
wxt build --analyze
```

Output goes to `.output/chrome-mv3/`.

### Create a distributable zip

```bash
# Chrome
wxt zip

# Firefox (includes sources zip, required by AMO)
wxt zip -b firefox --sources
```

Zip output: `.output/{name}-{version}-chrome.zip`

### Verify the build

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select `.output/chrome-mv3/`
5. Test the extension manually before submitting

---

## Publishing

### Chrome Web Store

#### First-time setup

1. Register as a [Chrome Web Store developer](https://chrome.google.com/webstore/devconsole/) ($5 one-time fee)
2. Create an OAuth client for the Chrome Web Store API:
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create OAuth 2.0 credentials (Client ID + Client Secret)
   - Generate a Refresh Token

3. Run the interactive credential setup:
   ```bash
   wxt submit init
   ```
   This creates/updates a `.env` file with your store credentials.

Required environment variables:
```env
CHROME_EXTENSION_ID=your-extension-id
CHROME_CLIENT_ID=your-client-id
CHROME_CLIENT_SECRET=your-client-secret
CHROME_REFRESH_TOKEN=your-refresh-token
```

> **Important**: Add `.env` to `.gitignore`. Never commit credentials.

#### Submit for review

```bash
# Build and zip
wxt zip

# Submit to Chrome Web Store
wxt submit --chrome-zip .output/movit-0.1.0-chrome.zip
```

#### Upload without submitting for review

```bash
wxt submit --chrome-zip .output/movit-0.1.0-chrome.zip --chrome-skip-submit-review
```

#### Dry run (test auth without uploading)

```bash
wxt submit --dry-run --chrome-zip .output/movit-0.1.0-chrome.zip
```

### Firefox Add-ons (AMO)

```bash
wxt zip -b firefox --sources

wxt submit \
  --firefox-zip .output/movit-0.1.0-firefox.zip \
  --firefox-sources-zip .output/movit-0.1.0-sources.zip
```

Required environment variables:
```env
FIREFOX_JWT_ISSUER=your-jwt-issuer
FIREFOX_JWT_SECRET=your-jwt-secret
```

### Edge Add-ons

```bash
wxt submit --edge-zip .output/movit-0.1.0-chrome.zip
```

Required environment variables:
```env
EDGE_PRODUCT_ID=your-product-id
EDGE_CLIENT_ID=your-client-id
EDGE_API_KEY=your-api-key
```

### Multi-store submission (all at once)

```bash
wxt submit \
  --chrome-zip .output/movit-0.1.0-chrome.zip \
  --firefox-zip .output/movit-0.1.0-firefox.zip \
  --firefox-sources-zip .output/movit-0.1.0-sources.zip \
  --edge-zip .output/movit-0.1.0-chrome.zip
```

### Self-Hosting

If you don't want to publish to a store, you can distribute the extension directly:

1. Build and zip: `wxt zip`
2. Host the `.zip` file on any static file server (S3, GitHub Releases, your own server)
3. Users install by:
   - Downloading and unzipping
   - Going to `chrome://extensions` > Developer mode > Load unpacked
   - Selecting the unzipped folder

> **Note**: Self-hosted extensions won't auto-update unless you configure an [update URL](https://developer.chrome.com/docs/extensions/how-to/distribute/host-extensions) in your manifest. Chrome also restricts sideloaded extensions on Windows and Mac — enterprise policy or developer mode is required.

---

## CI/CD

### GitHub Actions example

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install
      - run: pnpm test          # Unit tests
      - run: wxt build           # Production build
      - run: xvfb-run pnpm test:e2e  # E2E (needs xvfb for headed Chromium)

  publish:
    needs: test
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install
      - run: wxt zip
      - run: wxt submit --chrome-zip .output/*.zip
        env:
          CHROME_EXTENSION_ID: ${{ secrets.CHROME_EXTENSION_ID }}
          CHROME_CLIENT_ID: ${{ secrets.CHROME_CLIENT_ID }}
          CHROME_CLIENT_SECRET: ${{ secrets.CHROME_CLIENT_SECRET }}
          CHROME_REFRESH_TOKEN: ${{ secrets.CHROME_REFRESH_TOKEN }}
```

---

## Command Reference

| Task | Command |
|------|---------|
| Install dependencies | `pnpm install` |
| Dev server (Chrome) | `pnpm dev` / `wxt` |
| Dev server (Firefox) | `wxt -b firefox` |
| Generate types | `wxt prepare` |
| Unit tests | `pnpm test` |
| Unit tests (watch) | `pnpm test:watch` |
| E2E tests | `wxt build && pnpm test:e2e` |
| Production build | `wxt build` |
| Bundle analysis | `wxt build --analyze` |
| Create zip | `wxt zip` |
| Publish | `wxt submit --chrome-zip <path>` |
| Setup publish creds | `wxt submit init` |
| Clean output | `wxt clean` |
