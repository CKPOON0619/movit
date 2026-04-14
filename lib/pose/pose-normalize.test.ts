import { describe, it, expect } from 'vitest';
import { normalizeLandmarks, computeAngle, type Point3D } from './pose-normalize';
import { LM } from './landmarks';

function createMinimalPose(): Point3D[] {
  const pose: Point3D[] = Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    visibility: 1,
  }));
  pose[LM.left_shoulder] = { x: 0.4, y: 0.3, z: 0, visibility: 1 };
  pose[LM.right_shoulder] = { x: 0.6, y: 0.3, z: 0, visibility: 1 };
  pose[LM.left_hip] = { x: 0.45, y: 0.6, z: 0, visibility: 1 };
  pose[LM.right_hip] = { x: 0.55, y: 0.6, z: 0, visibility: 1 };
  return pose;
}

describe('normalizeLandmarks', () => {
  it('centers on hip midpoint', () => {
    const pose = createMinimalPose();
    const normalized = normalizeLandmarks(pose);

    const leftHip = normalized[LM.left_hip];
    const rightHip = normalized[LM.right_hip];
    const midX = (leftHip.x + rightHip.x) / 2;
    const midY = (leftHip.y + rightHip.y) / 2;

    expect(midX).toBeCloseTo(0, 5);
    expect(midY).toBeCloseTo(0, 5);
  });

  it('scales based on shoulder width', () => {
    const pose = createMinimalPose();
    const normalized = normalizeLandmarks(pose);

    const leftShoulder = normalized[LM.left_shoulder];
    const rightShoulder = normalized[LM.right_shoulder];
    const shoulderWidth = Math.sqrt(
      (leftShoulder.x - rightShoulder.x) ** 2 +
        (leftShoulder.y - rightShoulder.y) ** 2 +
        (leftShoulder.z - rightShoulder.z) ** 2,
    );

    expect(shoulderWidth).toBeCloseTo(1, 5);
  });

  it('returns input unchanged if fewer than 33 landmarks', () => {
    const short = [{ x: 1, y: 2, z: 3 }];
    expect(normalizeLandmarks(short)).toEqual(short);
  });

  it('preserves visibility', () => {
    const pose = createMinimalPose();
    pose[0].visibility = 0.3;
    const normalized = normalizeLandmarks(pose);
    expect(normalized[0].visibility).toBe(0.3);
  });
});

describe('computeAngle', () => {
  it('returns PI for a straight line', () => {
    const a: Point3D = { x: 0, y: 0, z: 0 };
    const b: Point3D = { x: 1, y: 0, z: 0 };
    const c: Point3D = { x: 2, y: 0, z: 0 };
    expect(computeAngle(a, b, c)).toBeCloseTo(Math.PI, 3);
  });

  it('returns PI/2 for a right angle', () => {
    const a: Point3D = { x: 1, y: 0, z: 0 };
    const b: Point3D = { x: 0, y: 0, z: 0 };
    const c: Point3D = { x: 0, y: 1, z: 0 };
    expect(computeAngle(a, b, c)).toBeCloseTo(Math.PI / 2, 3);
  });

  it('returns 0 for coincident points', () => {
    const p: Point3D = { x: 1, y: 1, z: 1 };
    expect(computeAngle(p, p, p)).toBe(0);
  });

  it('works in 3D', () => {
    const a: Point3D = { x: 1, y: 0, z: 0 };
    const b: Point3D = { x: 0, y: 0, z: 0 };
    const c: Point3D = { x: 0, y: 0, z: 1 };
    expect(computeAngle(a, b, c)).toBeCloseTo(Math.PI / 2, 3);
  });
});
