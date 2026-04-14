// MediaPipe Pose Landmarker: 33 landmarks
// https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker

export const LANDMARK_NAMES = [
  'nose',
  'left_eye_inner',
  'left_eye',
  'left_eye_outer',
  'right_eye_inner',
  'right_eye',
  'right_eye_outer',
  'left_ear',
  'right_ear',
  'mouth_left',
  'mouth_right',
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
  'left_pinky',
  'right_pinky',
  'left_index',
  'right_index',
  'left_thumb',
  'right_thumb',
  'left_hip',
  'right_hip',
  'left_knee',
  'right_knee',
  'left_ankle',
  'right_ankle',
  'left_heel',
  'right_heel',
  'left_foot_index',
  'right_foot_index',
] as const;

export type LandmarkName = (typeof LANDMARK_NAMES)[number];

// Index lookup
export const LM: Record<LandmarkName, number> = Object.fromEntries(
  LANDMARK_NAMES.map((name, i) => [name, i]),
) as Record<LandmarkName, number>;

// Skeleton connections for drawing
export const SKELETON_CONNECTIONS: [number, number][] = [
  // Torso
  [LM.left_shoulder, LM.right_shoulder],
  [LM.left_shoulder, LM.left_hip],
  [LM.right_shoulder, LM.right_hip],
  [LM.left_hip, LM.right_hip],
  // Left arm
  [LM.left_shoulder, LM.left_elbow],
  [LM.left_elbow, LM.left_wrist],
  [LM.left_wrist, LM.left_pinky],
  [LM.left_wrist, LM.left_index],
  [LM.left_wrist, LM.left_thumb],
  [LM.left_index, LM.left_pinky],
  // Right arm
  [LM.right_shoulder, LM.right_elbow],
  [LM.right_elbow, LM.right_wrist],
  [LM.right_wrist, LM.right_pinky],
  [LM.right_wrist, LM.right_index],
  [LM.right_wrist, LM.right_thumb],
  [LM.right_index, LM.right_pinky],
  // Left leg
  [LM.left_hip, LM.left_knee],
  [LM.left_knee, LM.left_ankle],
  [LM.left_ankle, LM.left_heel],
  [LM.left_ankle, LM.left_foot_index],
  [LM.left_heel, LM.left_foot_index],
  // Right leg
  [LM.right_hip, LM.right_knee],
  [LM.right_knee, LM.right_ankle],
  [LM.right_ankle, LM.right_heel],
  [LM.right_ankle, LM.right_foot_index],
  [LM.right_heel, LM.right_foot_index],
];

// Joint angle triplets: [joint A, vertex, joint B]
// Used for pose comparison — comparing angles is invariant to position/scale
export const ANGLE_JOINTS: [number, number, number][] = [
  // Arms
  [LM.left_shoulder, LM.left_elbow, LM.left_wrist],
  [LM.right_shoulder, LM.right_elbow, LM.right_wrist],
  // Shoulders
  [LM.left_elbow, LM.left_shoulder, LM.left_hip],
  [LM.right_elbow, LM.right_shoulder, LM.right_hip],
  // Hips
  [LM.left_shoulder, LM.left_hip, LM.left_knee],
  [LM.right_shoulder, LM.right_hip, LM.right_knee],
  // Knees
  [LM.left_hip, LM.left_knee, LM.left_ankle],
  [LM.right_hip, LM.right_knee, LM.right_ankle],
  // Ankles
  [LM.left_knee, LM.left_ankle, LM.left_foot_index],
  [LM.right_knee, LM.right_ankle, LM.right_foot_index],
  // Torso bend
  [LM.left_shoulder, LM.left_hip, LM.right_hip],
  [LM.right_shoulder, LM.right_hip, LM.left_hip],
];
