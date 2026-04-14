# MovIt - Motion Matching Chrome Extension

A Chrome extension that lets users pick a video playing on any webpage, detects body poses from the video, and compares them in real-time with the user's own body via webcam. Aimed at yoga/dance coaching — users mimic motions from the video and get feedback.

---

## Tech Stack Evaluation

This document evaluates and compares the available technology choices across four categories:
1. [Build Tool / Extension Framework](#1-build-tool--extension-framework)
2. [Pose Estimation Library](#2-pose-estimation-library)
3. [UI Framework (Side Panel)](#3-ui-framework-side-panel)
4. [Testing Framework](#4-testing-framework)

Each section contains a comparison table, community/trend analysis, and a justified final decision.

---

## 1. Build Tool / Extension Framework

We need a build system that supports Manifest V3 (MV3), TypeScript, and Chrome extension-specific features (service workers, content scripts, side panels).

### Options

| Tool | Type | Bundler | GitHub Stars | MV3 Support | TS Support | Status (2026) |
|------|------|---------|-------------|-------------|------------|---------------|
| **WXT** | Full framework | Vite | ~9k | Full | First-class | Actively maintained, growing fast |
| **Plasmo** | Full framework | Parcel | ~11k | Full | First-class | Maintenance mode, team focused on commercial products |
| **CRXJS** | Vite plugin | Vite | ~4k | Full | Good | New maintainers took over mid-2025, v2.0 released June 2025 |
| **Vite (manual)** | Bundler only | Vite | ~72k | Manual config | Native | Requires manual extension wiring |
| **Webpack** | Bundler only | Webpack | ~65k | Manual config | Via loader | Verbose config, slower builds |
| **Rollup** | Bundler only | Rollup | ~25k | Manual config | Via plugin | Lightweight but manual setup |
| **Plain tsc** | Compiler only | None | N/A | Manual | Native | No bundling, no HMR, hard to use npm packages |

### Detailed Analysis

#### WXT
- **Strengths**: Framework-agnostic (React, Vue, Svelte, Solid all first-class). Produces ~400KB bundles — ~43% smaller than Plasmo. Built-in HMR, auto-imports, file-based entrypoints. Active community and maintainer (Aaron Kable). Supports all MV3 APIs including side panels. Built on Vite.
- **Weaknesses**: Opinionated project structure. Younger project (less Stack Overflow answers than Plasmo/Webpack). Learning curve for its conventions.
- **Community**: Rapidly growing. Recommended by multiple 2025-2026 framework comparisons as the top choice. Nuxt-inspired architecture resonates with developers.
- **Trend**: Upward. Gaining market share from Plasmo.

#### Plasmo
- **Strengths**: Most popular by star count. Excellent CSUI (Content Script UI) system for injecting React components into pages. Good docs and examples. Large existing community.
- **Weaknesses**: Appears to be in maintenance mode as of early 2026. Team is focused on commercial products (Itero, BPP). Uses Parcel bundler, which lags behind Vite in speed and ecosystem. Cannot use TailwindCSS v4 due to Parcel version lag. React-first; other frameworks are second-class.
- **Community**: Large but concerned. Developer sentiment is shifting away due to maintenance fears.
- **Trend**: Declining. Developers are migrating to WXT.

#### CRXJS
- **Strengths**: Minimal — it's just a Vite plugin, not a framework. Best Vite integration with least overhead. v2.0 finally released (June 2025) after 3+ years in beta.
- **Weaknesses**: Was nearly abandoned (deadline set to archive repo by June 2025). New maintainers took over, but long-term stability is uncertain. Less batteries-included than WXT or Plasmo.
- **Community**: Small but dedicated. Developers like its simplicity but worry about maintenance.
- **Trend**: Stable/uncertain. The maintainer transition creates risk.

#### Plain Bundlers (Vite/Webpack/Rollup) and tsc
- These require manually wiring up all extension-specific concerns (manifest processing, content script injection, HMR, etc.). Viable for experienced developers who want full control, but significantly more setup work and no extension-specific DX features.

### Decision: **WXT**

**Justification**: WXT is the clear leader for new Chrome extension projects in 2026. It combines the best build tool (Vite) with extension-specific DX (auto-reload, file-based entrypoints, type-safe messaging). It's framework-agnostic, actively maintained, produces the smallest bundles, and the community trend is strongly in its favor. Plasmo's maintenance concerns and CRXJS's uncertain stability make them riskier bets. For a new TypeScript project, WXT provides the best foundation.

---

## 2. Pose Estimation Library

We need in-browser body pose detection that runs on two simultaneous video streams (page video + webcam) at near-real-time rates. Key requirements: accuracy for yoga/dance poses, number of body landmarks, and performance.

### Options

| Library | Keypoints | 3D Support | Model Size | Typical FPS | Maintainer | Status (2026) |
|---------|-----------|------------|------------|-------------|------------|---------------|
| **MediaPipe Pose Landmarker** (`@mediapipe/tasks-vision`) | 33 | Yes (x,y,z) | WASM: ~9MB + Model: 4-26MB (lite/full/heavy) | 30-60 FPS | Google AI Edge | v0.10.34 (March 2026), actively maintained |
| **TF.js MoveNet** (`@tensorflow-models/pose-detection`) | 17 | No (2D only) | ~3-6MB (Lightning/Thunder) | 50+ FPS (Lightning), 30+ FPS (Thunder) | Google/TF team | v2.1.3, **last published mid-2023** — stagnant |
| **TF.js BlazePose** (via pose-detection) | 33 | Yes | ~8-12MB (TF.js rt) / ~12MB (MP rt) | 15-30 FPS | Google/TF team | Same stagnant package as MoveNet |
| **PoseNet** (`@tensorflow-models/posenet`) | 17 | No | ~2-7MB | 25-30 FPS | Google | **Deprecated** (5+ years since last publish) |
| **ONNX Runtime Web** (+ YOLO-pose) | 17 (COCO) | No | ~6-25MB | ~30 FPS (WebGPU) | Microsoft | ONNX RT actively maintained; no turnkey pose API |

### Detailed Analysis

#### MediaPipe Pose Landmarker
- **Strengths**: 33 landmarks covering full body including hands, feet, and face. 3D coordinates (x, y, z + visibility score). Three model variants (lite/full/heavy) for quality vs speed tradeoff. Uses WebAssembly + WebGL for GPU acceleration. Segmentation mask output. Official Google package with active development (v0.10.34, March 2026). Best accuracy for yoga-specific pose detection (validated in academic research — see Improved Yoga Pose Detection Using MediaPipe and MoveNet, IIETA 2023). ~33.8k GitHub stars.
- **Weaknesses**: WASM bundle is ~9MB (shared across vision tasks), plus model file is 4-26MB depending on variant. First-time load can take 5-15s on desktop. Requires WebGL 2 context. Two simultaneous instances will consume significant GPU memory. Known issues: landmark jittering ([#4507](https://github.com/google-ai-edge/mediapipe/issues/4507)), console log pollution ([#5619](https://github.com/google-ai-edge/mediapipe/issues/5619)), WebGL context loss after ~2min in offscreen canvas ([#2528](https://github.com/google-ai-edge/mediapipe/issues/2528)).
- **Chrome Extension Notes**: Requires `wasm-unsafe-eval` in CSP (permitted in MV3, publishable to Chrome Web Store). Must run inference in extension pages (side panel, popup, or offscreen document) — NOT in content scripts. WebGL context creation can fail in restricted contexts.
- **Community**: Strong. Used in production by fitness apps, games (Chrome Dino with pose control), and research projects.
- **Trend**: Growing. Google is consolidating ML on the AI Edge platform; MediaPipe Tasks is the canonical approach.

#### TensorFlow.js MoveNet
- **Strengths**: Ultra-fast — Lightning variant runs 50+ FPS on modern hardware. Very small model size (~3MB Lightning, ~6MB Thunder). Low battery/CPU impact. Trained on Google's "Active" dataset (yoga/fitness/dance videos) so joint detection is reliable within its 17-point scope.
- **Weaknesses**: Only 17 keypoints (COCO format). **Missing wrist rotation, ankle detail, and spine granularity** that are critical for yoga/dance pose matching. No 3D coordinates. No segmentation mask. Built on TF.js which is a heavier runtime dependency than MediaPipe's WASM approach. **Last published mid-2023** — effectively in maintenance mode.
- **Community**: ~13.5k GitHub stars (shared tfjs-models repo). Declining adoption as community shifts to MediaPipe.
- **Trend**: Flat/declining. Google's investment is shifting to MediaPipe Tasks.

#### TensorFlow.js BlazePose
- **Strengths**: 33 keypoints (same model architecture as MediaPipe). 3D support. Runs via TF.js ecosystem.
- **Weaknesses**: Slower than native MediaPipe implementation (TF.js overhead). TF.js adds ~1MB+ to bundle. Effectively a port of the same model — MediaPipe's native WASM implementation is faster and more memory-efficient.
- **Community**: Niche. Most developers choosing 33-keypoint detection go directly to MediaPipe.
- **Trend**: Declining. MediaPipe Tasks Vision has made this redundant.

#### PoseNet
- **Deprecated**. Do not use for new projects.

#### ONNX Runtime Web (+ YOLO-pose models)
- **Strengths**: Flexible — can run any ONNX model. First-class WebGPU support (most mature WebGPU inference runtime). Could run YOLOv8-pose or YOLO26-pose models exported to ONNX.
- **Weaknesses**: No turnkey "pose estimation" API — you must export a model to ONNX, load it, handle input tensor creation, and parse output tensors yourself. YOLO-pose models only output 17 keypoints (COCO). Significant engineering effort compared to MediaPipe's ready-to-use API.
- **Trend**: Growing as infrastructure. Promising for future WebGPU-first workflows, but not practical for this use case today without significant custom work.

### The 17 vs 33 Keypoints Question

This is the critical differentiator for a yoga/dance coaching app:

| Body Area | 17-point (MoveNet) | 33-point (MediaPipe) |
|-----------|-------------------|---------------------|
| Shoulders, elbows, wrists | Yes | Yes |
| Hips, knees, ankles | Yes | Yes |
| Feet (heel, toe) | No | **Yes** |
| Hands (pinky, index, thumb) | No | **Yes** |
| Spine detail | No | **Yes (mid-spine)** |
| Face (nose, ears, eyes) | Basic (5) | **Yes (4)** |

For yoga: foot positioning (warrior poses, tree pose) and hand placement (mudras, arm extensions) are essential. **17 keypoints are not sufficient.**

### Decision: **MediaPipe Pose Landmarker** (`@mediapipe/tasks-vision`)

**Justification**: The 33-landmark coverage is non-negotiable for yoga/dance coaching — we need feet, hand detail, and spine tracking. MediaPipe's native WASM+WebGL implementation outperforms the TF.js BlazePose port of the same model. The lite model variant provides a good balance of accuracy and speed for dual-stream processing. Google's active investment in the AI Edge platform ensures long-term maintenance. The model size cost (~10MB for lite) is acceptable for an extension that caches models in IndexedDB after first load.

**Risk mitigation**:
- Validate early that WebGL 2 works inside Chrome's side panel context. If not, run pose detection in an offscreen document.
- Apply a low-pass smoothing filter on landmark output to reduce jittering.
- Cache models in IndexedDB after first download to avoid repeated 5-15s load times.
- Implement WebGL context recovery/re-initialization for long sessions.

---

## 3. UI Framework (Side Panel)

The side panel needs to display: webcam feed with skeleton overlay, video pose skeleton, match score gauge, and per-joint feedback. It's a canvas-heavy, real-time UI — not a typical form/list CRUD app.

### Options

| Framework | Bundle Size | TS Support | Learning Curve | Ecosystem | Extension Suitability |
|-----------|------------|------------|---------------|-----------|----------------------|
| **Vanilla TS** | 0 KB | Native | None | N/A | Excellent |
| **React 19** | ~42-45 KB (min+gzip) | Excellent | Low (widely known) | Massive | Overkill for this UI |
| **Preact** | ~3-4 KB (min+gzip) | Good | Low (React-compatible) | 34k stars, 2.4M npm/wk | Excellent |
| **Svelte 5** | ~1.6-3 KB (compiled) | Good (runes) | Medium | Growing fast | Excellent |
| **Lit 4** | ~5 KB (min+gzip) | Excellent | Medium | Google-backed | Good (Shadow DOM advantage) |
| **Solid.js** | ~7 KB (min+gzip) | Excellent | Medium | Smallest community | Good (fastest benchmarks) |
| **Vue 3** | ~22-34 KB (min+gzip) | Good | Low-Medium | 2nd largest | Moderate (size) |

### Detailed Analysis

#### Vanilla TypeScript
- **Strengths**: Zero bundle overhead. Full control over DOM and canvas operations. No framework abstractions between your code and the browser APIs (WebGL, Canvas2D, MediaStream). Simplest to debug. No build complexity.
- **Weaknesses**: More boilerplate for reactive state management. Manual DOM updates. No component model out of the box. Can become messy as UI grows.
- **Best for**: Canvas-heavy, real-time applications where framework overhead is unwanted.

#### React
- **Strengths**: Most popular framework. Vast ecosystem, easy to hire for. Excellent TypeScript support. Huge component library ecosystem. Plasmo (12.3k stars) was React-first; WXT also supports React as first-class.
- **Weaknesses**: ~42-45KB min+gzip is the heaviest option. With a real UI library, extensions commonly exceed 300KB. Virtual DOM adds overhead for canvas-heavy real-time rendering. React 19's server-centric features (Server Components, Actions) are irrelevant in extensions. React DevTools extension can conflict with your own extension in development.
- **Community consensus**: The "safe default" but many extension developers on Reddit actively call it "overkill for a popup/side panel."

#### Preact
- **Strengths**: 3KB React-compatible alternative. Same API and ecosystem (most React libraries work). Fast rendering. Recommended specifically for Chrome extensions by multiple developer guides.
- **Weaknesses**: Smaller ecosystem than React. Some React libraries need compatibility shims. Slightly less TypeScript ergonomics than React.
- **Community**: Strong niche following. Frequently recommended for performance-sensitive contexts.

#### Svelte 5 (with runes)
- **Strengths**: Compiles away to vanilla JS — no runtime. Tiny output (~1.6-3KB). Svelte 5.38 further optimized tree-shaking (15-30% smaller than Svelte 4). Runes (`$state()`, `$derived()`, `$effect()`) make reactivity explicit and work in `.svelte.ts` files. State of JS 2025: highest satisfaction among all frameworks ("most admired framework"). Near-vanilla JS performance — no virtual DOM, surgical DOM updates. WXT, CRXJS, and Plasmo all support Svelte.
- **Weaknesses**: Smaller ecosystem than React. Runes were a breaking paradigm shift (Oct 2024), so some community tutorials/libraries are still catching up. Svelte DevTools is less mature than React DevTools.
- **Community**: Enthusiastic and growing fast. Developers praise it for "feeling like you're writing HTML that happens to be reactive."
- **Trend**: Strong upward trajectory.

#### Lit 4
- **Strengths**: Web Components standard. ~5KB. Works across any framework. Google-backed. **Killer feature for extensions**: Lit components use Shadow DOM natively, giving automatic CSS isolation when injecting UI into web pages via content scripts. Written in TypeScript with decorators (`@customElement`, `@property`, `@state`).
- **Weaknesses**: Tagged template literals (`html\`...\``) are less ergonomic than JSX or Svelte templates. Smaller community. Shadow DOM can complicate global styling and form participation. Fewer extension-specific guides than React/Svelte.
- **Best for**: Content script UI injection where CSS isolation is critical. For side panels (already isolated pages), this advantage matters less.

#### Solid.js
- **Strengths**: Fine-grained reactivity (no virtual DOM). Usually wins pure runtime benchmarks — fastest raw update performance on this list. Excellent TypeScript support (written in TS). WXT supports Solid as first-class.
- **Weaknesses**: Smallest community of the options. JSX-based but NOT React-compatible (different reactivity model). Fewest ready-made component libraries. Solid DevTools still in early development.
- **Trend**: Growing niche following. State of JS 2025 shows it gaining in "Interest" category.

#### Vue 3
- **Strengths**: Second-largest ecosystem. Gentlest learning curve. Composition API + `<script setup lang="ts">` provides solid TS DX. Pinia for state management is lightweight and well-typed. WXT has excellent Vue integration.
- **Weaknesses**: ~22-34KB bundle is heavier than Svelte/Preact/Lit/Solid. Vue DevTools extension is heavy and can slow development browser.
- **Community**: Well-liked, especially in Asia and Europe. Rarely recommended as first choice specifically for extensions due to bundle size, but not criticized either.

### Key Considerations for This Project

**UI composition**: Our side panel is ~80% canvas rendering (skeleton overlays, video feeds) and ~20% traditional UI (score display, buttons, settings). The framework mainly needs to:
1. Manage a few pieces of reactive state (score, connection status, selected video)
2. Not get in the way of direct canvas/WebGL operations
3. Stay small

This heavily favors lightweight options or vanilla TS.

**Extension-specific note**: Side panels re-mount on close/reopen — state must live in `chrome.storage` or the service worker, not component state. This applies to all frameworks equally. Also, for content script UI (if needed), CSS isolation via Shadow DOM is important to prevent style leakage.

**Community wisdom**: "For a popup or side panel, bundle size barely matters — it loads once and stays in memory. For content scripts injected on every page load, bundle size is critical. Choose accordingly."

### Decision: **Svelte 5**

**Justification**: Svelte compiles to vanilla JS, so we get a component model and reactive state management with near-zero runtime cost. This is ideal for our canvas-heavy side panel — Svelte won't interfere with direct Canvas2D/WebGL operations while still giving us clean, maintainable UI code for the non-canvas parts (score display, video selector, settings). WXT has first-class Svelte support. The bundle size (~1.5-3KB compiled) is the smallest of any framework option. Svelte 5's runes system provides good TypeScript support.

**Why not Vanilla TS**: While viable, as the UI grows (settings panel, session history, joint feedback display), vanilla TS would require reimplementing reactive patterns that Svelte gives us for free at no runtime cost.

**Why not Preact/React**: The virtual DOM reconciliation adds unnecessary overhead for our real-time rendering use case. We're updating canvases at 30fps — we want the framework to stay out of the way.

---

## 4. Testing Framework

We need unit tests primarily for the pose comparison algorithm (angle calculations, normalization, scoring) and potentially E2E tests for the extension.

### Options

| Framework | TS Support | Speed | npm Downloads/week | ESM Native | Vite Integration |
|-----------|-----------|-------|-------------------|------------|-----------------|
| **Vitest** | Native | Very fast (10-20x Jest cold start) | ~20M | Yes | Native |
| **Jest** | Via ts-jest/SWC | Moderate | ~30M | Via experimental flag | Manual config |
| **Mocha + Chai** | Via plugin | Moderate | ~8M | Partial | Manual |
| **Node test runner** | Native | Fast | Built-in | Yes | None |
| **Playwright** | Native | Slow (E2E) | ~9M | Yes | Separate |

### Detailed Analysis

#### Vitest
- **Strengths**: Native TypeScript — zero config for TS files. Uses Vite's transform pipeline so ESM, top-level await, and `import.meta` just work. 10-20x faster cold starts than Jest. Watch mode re-runs affected tests in ~380ms vs Jest's ~3.4s. Compatible with Jest's `expect` API (easy migration). Recommended by Nuxt, SvelteKit, Astro, and Angular tooling. In-source testing support. `jsdom` and `happy-dom` environments available for DOM testing.
- **Weaknesses**: Younger ecosystem. Some niche Jest plugins don't have Vitest equivalents yet. No Chrome API mocking built in (need manual stubs).
- **Community**: ~20M weekly downloads (v3.x) and climbing fast. Expected to match Jest within 12-18 months. State of JS surveys: highest satisfaction among testing frameworks.
- **Trend**: Strong upward. The default recommendation for new projects in 2026.

#### Jest
- **Strengths**: Most mature. Largest ecosystem. ~30M weekly downloads. Enormous Stack Overflow knowledge base. Snapshot testing. `jest-chrome` and `jest-webextension-mock` packages exist specifically for mocking Chrome extension APIs — more extension-specific tooling than any other framework. Jest 30 (2025) improved ESM support.
- **Weaknesses**: Requires `ts-jest` or `@swc/jest` transform for TypeScript (config overhead). ESM support improved in v30 but edge cases with ESM-only packages still cause friction. Slower than Vitest. Described as "the jQuery of testing — ubiquitous, reliable, but no longer exciting."
- **Community**: Still the largest, but growth has stalled. New projects increasingly choose Vitest.
- **Trend**: Flat/declining for new projects.

#### Node Built-in Test Runner
- **Strengths**: Zero dependencies. Ships with Node.js. Fast. Good enough for simple unit tests.
- **Weaknesses**: Limited assertion library. No watch mode (needs external tool). No mocking framework built in. Minimal reporting.
- **Trend**: Growing for simple projects, but not a replacement for full-featured frameworks.

#### Playwright
- **Strengths**: Best E2E testing tool (~70k GitHub stars, ~10-15M npm/wk). **Has explicit support for testing Chrome extensions** via `chromium.launchPersistentContext()` with `--load-extension` args. Can interact with extension popups, content scripts, side panels, and service workers. Trace viewer and codegen tools. Cross-browser. State of JS 2024-2025: highest satisfaction among E2E tools.
- **Weaknesses**: Slow (spins up real browsers). Overkill for unit testing. Extension testing only works with Chromium (not Firefox/WebKit).
- **Best for**: E2E extension testing in Phase 3+, not unit testing.

### Decision: **Vitest** (unit) + **Playwright** (E2E, later)

**Justification**: Vitest is the natural choice for a Vite-based (WXT uses Vite) TypeScript project. Zero config for TS, native ESM, and dramatically faster than Jest. The pose comparison algorithm needs thorough unit testing (angle math, normalization, cosine similarity), and Vitest's watch mode makes iterating on these fast. Playwright can be added later for E2E testing of the full extension flow. Jest's declining momentum and ESM pain points make it the wrong choice for a new project in 2026.

---

## Summary of Decisions

| Category | Choice | Runner-up | Key Reason |
|----------|--------|-----------|------------|
| **Build Tool** | WXT | CRXJS | Best DX, actively maintained, framework-agnostic, smallest bundles |
| **Pose Estimation** | MediaPipe Pose Landmarker | TF.js MoveNet | 33 keypoints (vs 17), 3D coordinates, best yoga/dance accuracy |
| **UI Framework** | Svelte 5 | Preact | Compiles to vanilla JS, zero runtime, ideal for canvas-heavy real-time UI |
| **Testing** | Vitest + Playwright | Jest | Native TS/ESM, 10-20x faster, Vite-native, growing ecosystem |
| **Language** | TypeScript | — | Type safety for complex pose math and Chrome API interactions |

---

## Research Sources

### Build Tools & Extension Frameworks
- [The 2025 State of Browser Extension Frameworks (Plasmo, WXT, CRXJS)](https://redreamality.com/blog/the-2025-state-of-browser-extension-frameworks-a-comparative-analysis-of-plasmo-wxt-and-crxjs/)
- [Top 5 Chrome Extension Frameworks Compared (2026)](https://extensionbooster.com/blog/best-chrome-extension-frameworks-compared/)
- [WXT Official Comparison Page](https://wxt.dev/guide/resources/compare)
- [Best Browser Extension Framework: WXT vs Plasmo](https://kitemetric.com/blogs/how-to-choose-the-best-browser-extension-framework)
- [Chrome Extension Development 2025: Plasmo vs WXT vs Boilerplate](https://www.devkit.best/blog/mdx/chrome-extension-framework-comparison-2025)
- [CRXJS Maintenance Discussion](https://github.com/crxjs/chrome-extension-tools/discussions/872)
- [WXT GitHub](https://github.com/wxt-dev/wxt)
- [Plasmo GitHub](https://github.com/PlasmoHQ/plasmo)

### Pose Estimation
- [MediaPipe Pose Landmarker Web JS Guide](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js)
- [MediaPipe vs TensorFlow: Human Pose Estimation (CodeTrade)](https://www.codetrade.io/blog/mediapipe-vs-tensorflow-battle-of-the-human-pose-estimation-giants/)
- [TF.js Pose Detection Models Comparison](https://github.com/tensorflow/tfjs-models/blob/master/pose-detection/README.md)
- [Improved Yoga Pose Detection Using MediaPipe and MoveNet (IIETA)](https://www.iieta.org/journals/ria/paper/10.18280/ria.370511)
- [Recent Research on Pose Detection Models: BlazePose, MoveNet](https://medium.com/@zh.milo/recent-research-on-pose-detection-models-blazepose-movenet-and-more-7be0e30778d8)
- [@mediapipe/tasks-vision on npm](https://www.npmjs.com/package/@mediapipe/tasks-vision)
- [MediaPipe landmark jittering issue #4507](https://github.com/google-ai-edge/mediapipe/issues/4507)
- [MediaPipe console log pollution #5619](https://github.com/google-ai-edge/mediapipe/issues/5619)
- [MediaPipe loading time issue #5171](https://github.com/google-ai-edge/mediapipe/issues/5171)
- [Open Source Pose Detection: BlazePose, MoveNet, YOLOv11 (Kite Metric)](https://kitemetric.com/blogs/open-source-pose-detection-a-deep-dive-into-blazepose-movenet-and-yolov11)
- [Chrome MV3 Content Security Policy docs](https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy)

### UI Frameworks
- [Best React Alternatives in 2026](https://unanswered.io/guide/best-alternatives-to-react)
- [Choosing a React Alternative in 2026 (Syncfusion)](https://www.syncfusion.com/blogs/post/best-react-alternative)
- [Svelte vs React 2026](https://devtrios.com/blog/svelte-vs-react-which-framework-should-you-choose/)
- [Best Frontend Frameworks 2026 (QuartzDevs)](https://quartzdevs.com/resources/best-frontend-frameworks-2026-every-major-javascript-framework)
- [npm-compare: React vs Preact vs Vue vs Lit vs Svelte](https://npm-compare.com/angular,backbone,inferno,lit,preact,react,svelte,vue)
- [Svelte 5 Performance: Bundle Size & Speed Gains (SvelteTalk)](https://sveltetalk.com/posts/svelte-5-38-performance-wins-bundle-size-speed-gains)
- [How to Build a Chrome Extension Side Panel 2026 (ExtensionFast)](https://www.extensionfast.com/blog/how-to-build-a-chrome-extension-side-panel-in-2026)
- [Shadow DOM in Chrome Extensions (DEV Community)](https://dev.to/learcise_health/what-is-shadow-dom-and-how-its-used-in-chrome-extensions-5e7e)
- [Preact for Extensions (Extension.js docs)](https://extension.js.org/docs/languages-and-frameworks/preact)
- [Frameworks for Developing Browser Extensions (Chuniversiteit)](https://chuniversiteit.nl/programming/developing-chrome-extensions)

### Testing
- [Choosing a TypeScript Testing Framework: Jest vs Vitest vs Playwright (2026)](https://dev.to/agent-tools-dev/choosing-a-typescript-testing-framework-jest-vs-vitest-vs-playwright-vs-cypress-2026-7j9)
- [Vitest vs Jest 2026: Performance Benchmarks and Migration Guide (SitePoint)](https://www.sitepoint.com/vitest-vs-jest-2026-migration-benchmark/)
- [node:test vs Vitest vs Jest 2026 (PkgPulse)](https://www.pkgpulse.com/blog/node-test-vs-vitest-vs-jest-native-test-runner-2026)
- [Vitest vs Jest 2026: Speed, Features, Migration (DevTools Research)](https://devtoolswatch.com/en/vitest-vs-jest-2026)
