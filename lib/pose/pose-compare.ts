import { ANGLE_JOINTS } from './landmarks';
import { type Point3D, normalizeLandmarks, computeAngle } from './pose-normalize';

export interface PoseComparisonResult {
  /** Overall match score 0-100 */
  score: number;
  /** Per-joint angle differences in degrees */
  jointDiffs: number[];
  /** Angle vectors for debugging */
  anglesA: number[];
  anglesB: number[];
}

/**
 * Extract angle vector from landmarks using predefined joint triplets.
 */
export function extractAngles(landmarks: Point3D[]): number[] {
  return ANGLE_JOINTS.map(([a, vertex, b]) =>
    computeAngle(landmarks[a], landmarks[vertex], landmarks[b]),
  );
}

/**
 * Cosine similarity between two vectors. Returns value in [-1, 1].
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;

  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }

  magA = Math.sqrt(magA);
  magB = Math.sqrt(magB);

  if (magA < 0.0001 || magB < 0.0001) return 0;

  return dot / (magA * magB);
}

/**
 * Compare two poses and return a match score.
 *
 * Uses angle-based comparison which is invariant to:
 * - Distance from camera
 * - Body proportions
 * - Position in frame
 *
 * @param landmarksA - Reference pose (from video)
 * @param landmarksB - User pose (from webcam)
 * @returns PoseComparisonResult with score 0-100
 */
export function comparePoses(
  landmarksA: Point3D[],
  landmarksB: Point3D[],
): PoseComparisonResult {
  const normA = normalizeLandmarks(landmarksA);
  const normB = normalizeLandmarks(landmarksB);

  const anglesA = extractAngles(normA);
  const anglesB = extractAngles(normB);

  // Per-joint angle differences (in degrees)
  const jointDiffs = anglesA.map((a, i) => {
    const diffRad = Math.abs(a - anglesB[i]);
    return (diffRad * 180) / Math.PI;
  });

  // Cosine similarity mapped to 0-100
  const similarity = cosineSimilarity(anglesA, anglesB);

  // Also factor in per-joint accuracy: penalize large individual deviations
  const avgDiffDegrees =
    jointDiffs.reduce((sum, d) => sum + d, 0) / jointDiffs.length;
  // avgDiffDegrees: 0 = perfect, 90 = completely off
  const anglePenalty = Math.max(0, 1 - avgDiffDegrees / 90);

  // Blend cosine similarity (global shape) with angle penalty (per-joint)
  const blendedScore = similarity * 0.6 + anglePenalty * 0.4;
  const score = Math.round(Math.max(0, Math.min(100, blendedScore * 100)));

  return { score, jointDiffs, anglesA, anglesB };
}
