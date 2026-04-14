import { LM } from './landmarks';

export interface Point3D {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

/**
 * Normalize landmarks to be position/scale invariant.
 * - Translates so hip midpoint is at origin
 * - Scales so shoulder width = 1
 */
export function normalizeLandmarks(landmarks: Point3D[]): Point3D[] {
  if (landmarks.length < 33) return landmarks;

  const leftHip = landmarks[LM.left_hip];
  const rightHip = landmarks[LM.right_hip];
  const leftShoulder = landmarks[LM.left_shoulder];
  const rightShoulder = landmarks[LM.right_shoulder];

  // Hip midpoint as origin
  const originX = (leftHip.x + rightHip.x) / 2;
  const originY = (leftHip.y + rightHip.y) / 2;
  const originZ = (leftHip.z + rightHip.z) / 2;

  // Shoulder width as scale reference
  const shoulderWidth = Math.sqrt(
    (leftShoulder.x - rightShoulder.x) ** 2 +
      (leftShoulder.y - rightShoulder.y) ** 2 +
      (leftShoulder.z - rightShoulder.z) ** 2,
  );

  // Avoid division by zero
  const scale = shoulderWidth > 0.001 ? shoulderWidth : 1;

  return landmarks.map((lm) => ({
    x: (lm.x - originX) / scale,
    y: (lm.y - originY) / scale,
    z: (lm.z - originZ) / scale,
    visibility: lm.visibility,
  }));
}

/**
 * Compute angle (in radians) at vertex B, given points A-B-C
 */
export function computeAngle(a: Point3D, b: Point3D, c: Point3D): number {
  const ba = { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
  const bc = { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z };

  const dot = ba.x * bc.x + ba.y * bc.y + ba.z * bc.z;
  const magBA = Math.sqrt(ba.x ** 2 + ba.y ** 2 + ba.z ** 2);
  const magBC = Math.sqrt(bc.x ** 2 + bc.y ** 2 + bc.z ** 2);

  if (magBA < 0.0001 || magBC < 0.0001) return 0;

  const cosAngle = Math.max(-1, Math.min(1, dot / (magBA * magBC)));
  return Math.acos(cosAngle);
}
