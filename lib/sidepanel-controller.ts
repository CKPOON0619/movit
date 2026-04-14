import { MSG, type ExtensionMessage, type VideoInfo } from '@/lib/messaging/messages';
import { initPoseEngine, detectPose, toLandmarks, destroyPoseEngine } from '@/lib/pose/pose-engine';
import { comparePoses, type PoseComparisonResult } from '@/lib/pose/pose-compare';
import { drawSkeleton, clearCanvas } from '@/lib/pose/pose-renderer';
import type { Point3D } from '@/lib/pose/pose-normalize';

export type PanelStatus = 'loading' | 'ready' | 'webcam-denied' | 'no-videos' | 'tracking';

export interface PanelState {
  status: PanelStatus;
  statusMessage: string;
  videos: VideoInfo[];
  score: number;
  comparison: PoseComparisonResult | null;
}

export type StateUpdater = (patch: Partial<PanelState>) => void;

export class SidepanelController {
  private webcamVideo: HTMLVideoElement | null = null;
  private webcamCanvas: HTMLCanvasElement | null = null;
  private webcamCtx: CanvasRenderingContext2D | null = null;
  private videoCanvas: HTMLCanvasElement | null = null;
  private videoCtx: CanvasRenderingContext2D | null = null;
  private videoFrameImg: HTMLImageElement | null = null;
  private videoPoseLandmarks: Point3D[] | null = null;
  private webcamAnimationId: number | null = null;
  private updateState: StateUpdater;

  constructor(updateState: StateUpdater) {
    this.updateState = updateState;
  }

  async init(webcamVideo: HTMLVideoElement, webcamCanvas: HTMLCanvasElement, videoCanvas: HTMLCanvasElement): Promise<void> {
    this.webcamVideo = webcamVideo;
    this.webcamCanvas = webcamCanvas;
    this.videoCanvas = videoCanvas;
    this.webcamCtx = webcamCanvas.getContext('2d');
    this.videoCtx = videoCanvas.getContext('2d');

    try {
      this.updateState({ status: 'loading', statusMessage: 'Initializing pose engine...' });
      await initPoseEngine();

      this.updateState({ statusMessage: 'Requesting webcam access...' });
      await this.startWebcam();

      this.updateState({
        status: 'ready',
        statusMessage: 'Ready! Open a page with a video and click the extension icon.',
      });

      browser.runtime.sendMessage({ type: MSG.PANEL_READY } satisfies ExtensionMessage);
    } catch (err) {
      this.updateState({ statusMessage: `Failed to initialize: ${err}` });
    }
  }

  private async startWebcam(): Promise<void> {
    if (!this.webcamVideo) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
      });
      this.webcamVideo.srcObject = stream;
      await this.webcamVideo.play();
      this.startWebcamPoseLoop();
    } catch {
      this.updateState({
        status: 'webcam-denied',
        statusMessage: 'Webcam access denied. Please allow camera access and reload.',
      });
    }
  }

  private startWebcamPoseLoop(): void {
    const loop = (): void => {
      if (!this.webcamVideo || this.webcamVideo.readyState < 2 || !this.webcamCtx || !this.webcamCanvas) {
        this.webcamAnimationId = requestAnimationFrame(loop);
        return;
      }

      const result = detectPose(this.webcamVideo, performance.now());
      if (result) {
        const w = this.webcamCanvas.width;
        const h = this.webcamCanvas.height;
        clearCanvas(this.webcamCtx, w, h);

        const landmarks = toLandmarks(result);
        if (landmarks) {
          if (this.videoPoseLandmarks) {
            const cmp = comparePoses(this.videoPoseLandmarks, landmarks);
            this.updateState({ score: cmp.score, comparison: cmp });

            drawSkeleton(this.webcamCtx, landmarks, w, h, {
              mirror: true,
              jointDiffs: cmp.jointDiffs,
            });
          } else {
            drawSkeleton(this.webcamCtx, landmarks, w, h, {
              color: '#00FF66',
              mirror: true,
            });
          }
        }
      }

      this.webcamAnimationId = requestAnimationFrame(loop);
    };

    this.webcamAnimationId = requestAnimationFrame(loop);
  }

  handleVideoFrame(imageDataUrl: string, width: number, height: number): void {
    if (!this.videoCtx || !this.videoCanvas) return;

    if (!this.videoFrameImg) {
      this.videoFrameImg = new Image();
    }

    this.videoFrameImg.onload = () => {
      if (!this.videoCtx || !this.videoFrameImg || !this.videoCanvas) return;

      this.videoCanvas.width = width;
      this.videoCanvas.height = height;
      this.videoCtx.drawImage(this.videoFrameImg, 0, 0);

      const result = detectPose(this.videoCanvas, performance.now());
      if (result) {
        const landmarks = toLandmarks(result);
        if (landmarks) {
          this.videoPoseLandmarks = landmarks;
          drawSkeleton(this.videoCtx, landmarks, width, height, {
            color: '#6366F1',
          });
        }
      }
    };

    this.videoFrameImg.src = imageDataUrl;
  }

  handleMessage(message: ExtensionMessage): void {
    switch (message.type) {
      case MSG.VIDEO_LIST:
        if (message.videos) {
          if (message.videos.length === 0) {
            this.updateState({
              videos: [],
              status: 'no-videos',
              statusMessage: 'No videos found on the current page.',
            });
          } else {
            this.updateState({
              videos: message.videos,
              status: 'ready',
              statusMessage: `Found ${message.videos.length} video(s). Select one to track.`,
            });
          }
        }
        break;

      case MSG.VIDEO_FRAME:
        if (message.error) {
          this.updateState({ statusMessage: 'Cannot capture video (cross-origin restriction).' });
        } else if (message.imageData && message.width && message.height) {
          this.updateState({ status: 'tracking' });
          this.handleVideoFrame(message.imageData, message.width, message.height);
        }
        break;
    }
  }

  selectVideo(index: number): void {
    browser.runtime.sendMessage({
      type: MSG.SELECT_VIDEO,
      videoIndex: index,
    } satisfies ExtensionMessage);
    this.updateState({ status: 'tracking', statusMessage: 'Tracking video...' });
  }

  stopTracking(): void {
    browser.runtime.sendMessage({
      type: MSG.STOP_CAPTURE,
    } satisfies ExtensionMessage);
    this.videoPoseLandmarks = null;
    this.updateState({
      status: 'ready',
      statusMessage: 'Stopped tracking.',
      score: 0,
      comparison: null,
    });
  }

  destroy(): void {
    if (this.webcamAnimationId) {
      cancelAnimationFrame(this.webcamAnimationId);
      this.webcamAnimationId = null;
    }
    destroyPoseEngine();
  }
}
