import {
  PoseLandmarker,
  FilesetResolver,
  type PoseLandmarkerResult,
} from '@mediapipe/tasks-vision';
import type { Point3D } from './pose-normalize';

let poseLandmarker: PoseLandmarker | null = null;
let initPromise: Promise<PoseLandmarker> | null = null;

/**
 * Initialize the MediaPipe PoseLandmarker. Safe to call multiple times —
 * returns the same instance if already initialized.
 */
export async function initPoseEngine(): Promise<PoseLandmarker> {
  if (poseLandmarker) return poseLandmarker;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm',
    );

    poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    return poseLandmarker;
  })();

  return initPromise;
}

/**
 * Detect pose from a video frame.
 */
export function detectPose(
  video: HTMLVideoElement | HTMLCanvasElement,
  timestampMs: number,
): PoseLandmarkerResult | null {
  if (!poseLandmarker) return null;

  try {
    return poseLandmarker.detectForVideo(video, timestampMs);
  } catch {
    return null;
  }
}

/**
 * Convert MediaPipe NormalizedLandmark[] to our Point3D[].
 */
export function toLandmarks(
  result: PoseLandmarkerResult,
): Point3D[] | null {
  if (!result.landmarks || result.landmarks.length === 0) return null;

  const landmarks = result.landmarks[0];
  const worldLandmarks = result.worldLandmarks?.[0];

  return landmarks.map((lm, i) => ({
    x: lm.x,
    y: lm.y,
    z: worldLandmarks ? worldLandmarks[i].z : lm.z,
    visibility: lm.visibility ?? 1,
  }));
}

/**
 * Clean up the pose engine.
 */
export function destroyPoseEngine(): void {
  if (poseLandmarker) {
    poseLandmarker.close();
    poseLandmarker = null;
    initPromise = null;
  }
}
