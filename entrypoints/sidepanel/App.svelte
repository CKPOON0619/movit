<script lang="ts">
  import { SidepanelController, type PanelState } from '@/lib/sidepanel-controller';
  import type { ExtensionMessage } from '@/lib/messaging/messages';
  import ScoreGauge from '@/components/ScoreGauge.svelte';

  let state = $state<PanelState>({
    status: 'loading',
    statusMessage: 'Initializing...',
    videos: [],
    score: 0,
    comparison: null,
  });

  let webcamVideo = $state<HTMLVideoElement>(undefined!);
  let webcamCanvas = $state<HTMLCanvasElement>(undefined!);
  let videoCanvas = $state<HTMLCanvasElement>(undefined!);

  const controller = new SidepanelController((patch) => {
    state = { ...state, ...patch };
  });

  $effect(() => {
    if (webcamVideo && webcamCanvas && videoCanvas) {
      controller.init(webcamVideo, webcamCanvas, videoCanvas);

      browser.runtime.onMessage.addListener((message: ExtensionMessage) => {
        controller.handleMessage(message);
      });
    }

    return () => controller.destroy();
  });
</script>

<div class="panel">
  <header class="header">
    <h1>MovIt</h1>
    <p class="status">{state.statusMessage}</p>
  </header>

  {#if state.status === 'tracking'}
    <div class="score-section">
      <ScoreGauge score={state.score} />
      <button class="btn btn-stop" onclick={() => controller.stopTracking()}>
        Stop Tracking
      </button>
    </div>
  {/if}

  <div class="streams">
    <div class="stream-container">
      <h3>You</h3>
      <div class="video-wrapper">
        <!-- svelte-ignore element_invalid_self_closing_tag -->
        <video bind:this={webcamVideo} class="webcam-video" autoplay playsinline muted />
        <canvas bind:this={webcamCanvas} class="overlay-canvas" width="640" height="480"></canvas>
      </div>
    </div>

    {#if state.status === 'tracking'}
      <div class="stream-container">
        <h3>Video Pose</h3>
        <div class="video-wrapper">
          <canvas bind:this={videoCanvas} class="video-canvas" width="320" height="240"></canvas>
        </div>
      </div>
    {/if}
  </div>

  {#if state.videos.length > 0 && state.status !== 'tracking'}
    <div class="video-list">
      <h3>Videos on page</h3>
      {#each state.videos as video, i}
        <button class="btn btn-video" onclick={() => controller.selectVideo(video.index)}>
          Video {i + 1} &mdash; {video.width}&times;{video.height}
          {#if video.paused}(paused){/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<!-- Hidden canvas for video pose (always in DOM for controller access) -->
{#if state.status !== 'tracking'}
  <canvas bind:this={videoCanvas} width="320" height="240" style="display:none"></canvas>
{/if}

<style>
  :global(body) {
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background: #0f0f14;
    color: #e4e4e7;
  }

  .panel {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-height: 100vh;
  }

  .header h1 {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    background: linear-gradient(135deg, #6366f1, #a78bfa);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .status {
    margin: 4px 0 0;
    font-size: 13px;
    color: #a1a1aa;
  }

  .score-section {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .streams {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .stream-container h3 {
    margin: 0 0 6px;
    font-size: 13px;
    font-weight: 600;
    color: #a1a1aa;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .video-wrapper {
    position: relative;
    border-radius: 10px;
    overflow: hidden;
    background: #1a1a24;
    border: 1px solid #27272a;
  }

  .webcam-video {
    width: 100%;
    display: block;
    transform: scaleX(-1);
  }

  .overlay-canvas {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .video-canvas {
    width: 100%;
    display: block;
    background: #1a1a24;
  }

  .video-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .video-list h3 {
    margin: 0 0 4px;
    font-size: 13px;
    font-weight: 600;
    color: #a1a1aa;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .btn {
    border: none;
    border-radius: 8px;
    padding: 10px 16px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .btn-video {
    background: #27272a;
    color: #e4e4e7;
    text-align: left;
  }

  .btn-video:hover {
    background: #3f3f46;
  }

  .btn-stop {
    background: #dc2626;
    color: white;
    flex-shrink: 0;
  }

  .btn-stop:hover {
    background: #ef4444;
  }
</style>
