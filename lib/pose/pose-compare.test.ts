import { describe, it, expect } from 'vitest';
import { comparePoses, extractAngles, cosineSimilarity } from './pose-compare';
import type { Point3D } from './pose-normalize';
import { LM } from './landmarks';

// Helper: create a minimal 33-landmark pose with all points at origin
function createBasePose(): Point3D[] {
  return Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    visibility: 1,
  }));
}

// Helper: create a T-pose (arms out, legs straight)
function createTPose(): Point3D[] {
  const pose = createBasePose();
  // Torso
  pose[LM.left_shoulder] = { x: 0.4, y: 0.3, z: 0, visibility: 1 };
  pose[LM.right_shoulder] = { x: 0.6, y: 0.3, z: 0, visibility: 1 };
  pose[LM.left_hip] = { x: 0.45, y: 0.6, z: 0, visibility: 1 };
  pose[LM.right_hip] = { x: 0.55, y: 0.6, z: 0, visibility: 1 };
  // Left arm straight out
  pose[LM.left_elbow] = { x: 0.25, y: 0.3, z: 0, visibility: 1 };
  pose[LM.left_wrist] = { x: 0.1, y: 0.3, z: 0, visibility: 1 };
  // Right arm straight out
  pose[LM.right_elbow] = { x: 0.75, y: 0.3, z: 0, visibility: 1 };
  pose[LM.right_wrist] = { x: 0.9, y: 0.3, z: 0, visibility: 1 };
  // Legs straight down
  pose[LM.left_knee] = { x: 0.45, y: 0.75, z: 0, visibility: 1 };
  pose[LM.right_knee] = { x: 0.55, y: 0.75, z: 0, visibility: 1 };
  pose[LM.left_ankle] = { x: 0.45, y: 0.9, z: 0, visibility: 1 };
  pose[LM.right_ankle] = { x: 0.55, y: 0.9, z: 0, visibility: 1 };
  pose[LM.left_foot_index] = { x: 0.44, y: 0.95, z: 0, visibility: 1 };
  pose[LM.right_foot_index] = { x: 0.56, y: 0.95, z: 0, visibility: 1 };
  // Hands
  pose[LM.left_pinky] = { x: 0.08, y: 0.31, z: 0, visibility: 1 };
  pose[LM.left_index] = { x: 0.08, y: 0.29, z: 0, visibility: 1 };
  pose[LM.left_thumb] = { x: 0.09, y: 0.28, z: 0, visibility: 1 };
  pose[LM.right_pinky] = { x: 0.92, y: 0.31, z: 0, visibility: 1 };
  pose[LM.right_index] = { x: 0.92, y: 0.29, z: 0, visibility: 1 };
  pose[LM.right_thumb] = { x: 0.91, y: 0.28, z: 0, visibility: 1 };
  // Heels
  pose[LM.left_heel] = { x: 0.46, y: 0.91, z: 0, visibility: 1 };
  pose[LM.right_heel] = { x: 0.54, y: 0.91, z: 0, visibility: 1 };
  return pose;
}

// Helper: create a pose with arms raised
function createArmsUpPose(): Point3D[] {
  const pose = createTPose();
  // Raise arms up
  pose[LM.left_elbow] = { x: 0.38, y: 0.15, z: 0, visibility: 1 };
  pose[LM.left_wrist] = { x: 0.35, y: 0.05, z: 0, visibility: 1 };
  pose[LM.right_elbow] = { x: 0.62, y: 0.15, z: 0, visibility: 1 };
  pose[LM.right_wrist] = { x: 0.65, y: 0.05, z: 0, visibility: 1 };
  return pose;
}

describe('cosineSimilarity', () => {
  it('returns 1 for identical vectors', () => {
    const v = [1, 2, 3, 4];
    expect(cosineSimilarity(v, v)).toBeCloseTo(1, 5);
  });

  it('returns 0 for orthogonal vectors', () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 5);
  });

  it('returns -1 for opposite vectors', () => {
    expect(cosineSimilarity([1, 0], [-1, 0])).toBeCloseTo(-1, 5);
  });

  it('returns 0 for empty vectors', () => {
    expect(cosineSimilarity([], [])).toBe(0);
  });

  it('returns 0 for zero vectors', () => {
    expect(cosineSimilarity([0, 0], [0, 0])).toBe(0);
  });
});

describe('extractAngles', () => {
  it('returns an array of angles with correct length', () => {
    const pose = createTPose();
    const angles = extractAngles(pose);
    expect(angles.length).toBe(12); // ANGLE_JOINTS has 12 entries
    angles.forEach((a) => {
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(Math.PI);
    });
  });

  it('returns different angles for different poses', () => {
    const tpose = createTPose();
    const armsUp = createArmsUpPose();
    const anglesT = extractAngles(tpose);
    const anglesUp = extractAngles(armsUp);
    // At least some angles should differ
    const hasDiff = anglesT.some((a, i) => Math.abs(a - anglesUp[i]) > 0.01);
    expect(hasDiff).toBe(true);
  });
});

describe('comparePoses', () => {
  it('returns 100 for identical poses', () => {
    const pose = createTPose();
    const result = comparePoses(pose, pose);
    expect(result.score).toBe(100);
  });

  it('returns a high score for similar poses', () => {
    const pose = createTPose();
    // Slightly perturbed
    const similar = createTPose();
    similar[LM.left_wrist] = { x: 0.12, y: 0.31, z: 0, visibility: 1 };
    const result = comparePoses(pose, similar);
    expect(result.score).toBeGreaterThan(80);
  });

  it('returns a lower score for different poses', () => {
    const tpose = createTPose();
    const armsUp = createArmsUpPose();
    const result = comparePoses(tpose, armsUp);
    expect(result.score).toBeLessThan(100);
    expect(result.score).toBeGreaterThan(0);
    // Arms-up vs T-pose: most joints match (legs, torso) so score is still high
    // but should not be perfect
    expect(result.score).toBeLessThan(95);
  });

  it('returns jointDiffs array matching ANGLE_JOINTS length', () => {
    const pose = createTPose();
    const result = comparePoses(pose, pose);
    expect(result.jointDiffs.length).toBe(12);
    // All diffs should be 0 for identical poses
    result.jointDiffs.forEach((d) => expect(d).toBeCloseTo(0, 3));
  });

  it('is invariant to position in frame', () => {
    const pose1 = createTPose();
    // Same pose but shifted right
    const pose2 = createTPose().map((lm) => ({
      ...lm,
      x: lm.x + 0.2,
    }));
    const result = comparePoses(pose1, pose2);
    expect(result.score).toBe(100);
  });

  it('is invariant to scale', () => {
    const pose1 = createTPose();
    // Same pose but scaled down
    const center = { x: 0.5, y: 0.5 };
    const scaleFactor = 0.5;
    const pose2 = createTPose().map((lm) => ({
      ...lm,
      x: center.x + (lm.x - center.x) * scaleFactor,
      y: center.y + (lm.y - center.y) * scaleFactor,
      z: lm.z * scaleFactor,
    }));
    const result = comparePoses(pose1, pose2);
    expect(result.score).toBe(100);
  });
});
