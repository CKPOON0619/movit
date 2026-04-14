import { MSG, type VideoInfo, type ExtensionMessage } from '@/lib/messaging/messages';

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    let captureInterval: ReturnType<typeof setInterval> | null = null;
    let selectedVideo: HTMLVideoElement | null = null;
    let captureCanvas: HTMLCanvasElement | null = null;
    let captureCtx: CanvasRenderingContext2D | null = null;
    let overlayElements: HTMLElement[] = [];

    function detectVideos(): VideoInfo[] {
      const videos = document.querySelectorAll('video');
      const videoList: VideoInfo[] = [];

      videos.forEach((video, index) => {
        if (video.readyState >= 2 && video.videoWidth > 0) {
          videoList.push({
            index,
            width: video.videoWidth,
            height: video.videoHeight,
            duration: video.duration,
            currentTime: video.currentTime,
            paused: video.paused,
            src: video.src || video.currentSrc || '(blob)',
          });
        }
      });

      return videoList;
    }

    function showVideoOverlays(videos: VideoInfo[]): void {
      removeOverlays();

      const allVideos = document.querySelectorAll('video');
      videos.forEach((info) => {
        const video = allVideos[info.index];
        if (!video) return;

        const overlay = document.createElement('div');
        overlay.style.cssText = `
          position: fixed;
          cursor: pointer;
          background: rgba(99, 102, 241, 0.15);
          border: 3px solid rgba(99, 102, 241, 0.8);
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 2147483647;
          transition: all 0.2s ease;
          backdrop-filter: blur(2px);
        `;

        overlay.innerHTML = `
          <div style="text-align:center;color:white;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;text-shadow:0 2px 8px rgba(0,0,0,0.8)">
            <div style="font-size:48px;margin-bottom:8px">&#127919;</div>
            <div style="font-size:18px;font-weight:600;margin-bottom:4px">Click to track this video</div>
            <div style="font-size:14px;opacity:0.8">${info.width}&times;${info.height}</div>
          </div>
        `;

        overlay.addEventListener('mouseenter', () => {
          overlay.style.background = 'rgba(99, 102, 241, 0.3)';
          overlay.style.borderColor = 'rgba(99, 102, 241, 1)';
        });
        overlay.addEventListener('mouseleave', () => {
          overlay.style.background = 'rgba(99, 102, 241, 0.15)';
          overlay.style.borderColor = 'rgba(99, 102, 241, 0.8)';
        });

        overlay.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          selectVideo(info.index);
          removeOverlays();
        });

        const rect = video.getBoundingClientRect();
        overlay.style.top = `${rect.top}px`;
        overlay.style.left = `${rect.left}px`;
        overlay.style.width = `${rect.width}px`;
        overlay.style.height = `${rect.height}px`;

        document.body.appendChild(overlay);
        overlayElements.push(overlay);
      });
    }

    function removeOverlays(): void {
      overlayElements.forEach((el) => el.remove());
      overlayElements = [];
    }

    function selectVideo(index: number): void {
      stopCapture();
      const videos = document.querySelectorAll('video');
      selectedVideo = videos[index] || null;
      if (!selectedVideo) return;

      captureCanvas = document.createElement('canvas');
      captureCtx = captureCanvas.getContext('2d');
      startCapture();
    }

    function startCapture(): void {
      if (!selectedVideo || !captureCanvas || !captureCtx || captureInterval) return;

      const CAPTURE_FPS = 15;
      captureInterval = setInterval(() => {
        if (!selectedVideo || selectedVideo.paused || selectedVideo.ended) return;
        if (!captureCanvas || !captureCtx) return;

        const targetWidth = 320;
        const scale = targetWidth / selectedVideo.videoWidth;
        const targetHeight = Math.round(selectedVideo.videoHeight * scale);

        captureCanvas.width = targetWidth;
        captureCanvas.height = targetHeight;

        try {
          captureCtx.drawImage(selectedVideo, 0, 0, targetWidth, targetHeight);
          const dataUrl = captureCanvas.toDataURL('image/jpeg', 0.7);

          browser.runtime.sendMessage({
            type: MSG.VIDEO_FRAME,
            imageData: dataUrl,
            width: targetWidth,
            height: targetHeight,
          } satisfies ExtensionMessage);
        } catch {
          console.warn('[MovIt] Cannot capture video frames (cross-origin)');
          stopCapture();
          browser.runtime.sendMessage({
            type: MSG.VIDEO_FRAME,
            error: 'cross-origin',
          } satisfies ExtensionMessage);
        }
      }, 1000 / CAPTURE_FPS);
    }

    function stopCapture(): void {
      if (captureInterval) {
        clearInterval(captureInterval);
        captureInterval = null;
      }
      selectedVideo = null;
    }

    // Listen for messages
    browser.runtime.onMessage.addListener(
      (message: ExtensionMessage) => {
        switch (message.type) {
          case MSG.GET_VIDEOS: {
            const videos = detectVideos();
            browser.runtime.sendMessage({
              type: MSG.VIDEOS_DETECTED,
              videos,
            } satisfies ExtensionMessage);
            if (videos.length > 0) {
              showVideoOverlays(videos);
            }
            break;
          }
          case MSG.START_CAPTURE:
            if (message.videoIndex !== undefined) {
              selectVideo(message.videoIndex);
            }
            break;
          case MSG.STOP_CAPTURE:
            stopCapture();
            removeOverlays();
            break;
        }
      },
    );

    // Observe DOM for dynamically added videos
    const observer = new MutationObserver(() => {
      const videos = detectVideos();
      if (videos.length > 0) {
        browser.runtime.sendMessage({
          type: MSG.VIDEOS_DETECTED,
          videos,
        } satisfies ExtensionMessage).catch(() => {});
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Detect when videos start playing
    document.addEventListener(
      'play',
      (e) => {
        if ((e.target as HTMLElement)?.tagName === 'VIDEO') {
          setTimeout(() => {
            const videos = detectVideos();
            browser.runtime.sendMessage({
              type: MSG.VIDEOS_DETECTED,
              videos,
            } satisfies ExtensionMessage).catch(() => {});
          }, 500);
        }
      },
      true,
    );
  },
});
