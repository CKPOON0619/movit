import { SKELETON_CONNECTIONS } from './landmarks';
import type { Point3D } from './pose-normalize';

export interface RenderOptions {
  color?: string;
  lineWidth?: number;
  pointRadius?: number;
  /** Per-joint diff in degrees — used for color coding */
  jointDiffs?: number[];
  /** If true, mirror the skeleton horizontally (for webcam) */
  mirror?: boolean;
}

/**
 * Get a color interpolated from green (good) to red (bad) based on diff degrees.
 */
function diffToColor(diffDegrees: number): string {
  const t = Math.min(1, diffDegrees / 45); // 0=perfect, 1=45+ degrees off
  const r = Math.round(255 * t);
  const g = Math.round(255 * (1 - t));
  return `rgb(${r}, ${g}, 60)`;
}

/**
 * Draw a pose skeleton on a canvas.
 */
export function drawSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: Point3D[],
  width: number,
  height: number,
  options: RenderOptions = {},
): void {
  const {
    color = '#00FF66',
    lineWidth = 3,
    pointRadius = 5,
    jointDiffs,
    mirror = false,
  } = options;

  const getX = (lm: Point3D) => (mirror ? 1 - lm.x : lm.x) * width;
  const getY = (lm: Point3D) => lm.y * height;

  // Draw connections
  ctx.lineWidth = lineWidth;
  for (const [startIdx, endIdx] of SKELETON_CONNECTIONS) {
    const start = landmarks[startIdx];
    const end = landmarks[endIdx];
    if (!start || !end) continue;

    // Skip low-visibility landmarks
    if ((start.visibility ?? 1) < 0.5 || (end.visibility ?? 1) < 0.5) continue;

    ctx.strokeStyle = jointDiffs ? diffToColor((jointDiffs[startIdx] ?? 0 + (jointDiffs[endIdx] ?? 0)) / 2) : color;
    ctx.beginPath();
    ctx.moveTo(getX(start), getY(start));
    ctx.lineTo(getX(end), getY(end));
    ctx.stroke();
  }

  // Draw landmarks
  for (let i = 0; i < landmarks.length; i++) {
    const lm = landmarks[i];
    if ((lm.visibility ?? 1) < 0.5) continue;

    ctx.fillStyle = jointDiffs ? diffToColor(jointDiffs[i] ?? 0) : color;
    ctx.beginPath();
    ctx.arc(getX(lm), getY(lm), pointRadius, 0, 2 * Math.PI);
    ctx.fill();
  }
}

/**
 * Clear a canvas.
 */
export function clearCanvas(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.clearRect(0, 0, width, height);
}
