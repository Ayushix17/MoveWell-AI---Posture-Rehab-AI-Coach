import type { NormalizedLandmark } from "@mediapipe/tasks-vision";

export type ExerciseId =
  | "desk-posture"
  | "neck-reset"
  | "shoulder-rehab"
  | "squat-rehab"
  | "bridge-flow";

export type CoachSignal = {
  headline: string;
  tone: "good" | "warn" | "info";
  detail: string;
  score: number;
  metrics: Array<{ label: string; value: string }>;
  cues: string[];
  repDetected?: boolean;
};

type Point = { x: number; y: number; z?: number };

const indexes = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

function point(landmarks: NormalizedLandmark[], index: number): Point | null {
  const landmark = landmarks[index];
  return landmark ? { x: landmark.x, y: landmark.y, z: landmark.z ?? 0 } : null;
}

function midpoint(a: Point | null, b: Point | null): Point | null {
  if (!a || !b) return null;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z ?? 0) + (b.z ?? 0)) / 2 };
}

function distance(a: Point | null, b: Point | null) {
  if (!a || !b) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function angleAt(a: Point | null, b: Point | null, c: Point | null) {
  if (!a || !b || !c) return 180;
  const abx = a.x - b.x;
  const aby = a.y - b.y;
  const cbx = c.x - b.x;
  const cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const mag = Math.hypot(abx, aby) * Math.hypot(cbx, cby);
  if (!mag) return 180;
  const cosine = Math.min(1, Math.max(-1, dot / mag));
  return (Math.acos(cosine) * 180) / Math.PI;
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function formatDegrees(value: number) {
  return `${Math.round(value)} deg`;
}

function posturePenaltyFromAngle(angle: number, threshold: number) {
  return Math.max(0, angle - threshold) * 3;
}

function makeSignal(
  headline: string,
  tone: CoachSignal["tone"],
  detail: string,
  score: number,
  metrics: CoachSignal["metrics"],
  cues: string[],
  repDetected = false,
): CoachSignal {
  return {
    headline,
    tone,
    detail,
    score: clampScore(score),
    metrics,
    cues,
    repDetected,
  };
}

export function analyzePose(landmarks: NormalizedLandmark[], exercise: ExerciseId): CoachSignal {
  const ls = point(landmarks, indexes.leftShoulder);
  const rs = point(landmarks, indexes.rightShoulder);
  const lh = point(landmarks, indexes.leftHip);
  const rh = point(landmarks, indexes.rightHip);
  const lk = point(landmarks, indexes.leftKnee);
  const rk = point(landmarks, indexes.rightKnee);
  const la = point(landmarks, indexes.leftAnkle);
  const ra = point(landmarks, indexes.rightAnkle);
  const le = point(landmarks, indexes.leftElbow);
  const re = point(landmarks, indexes.rightElbow);
  const lw = point(landmarks, indexes.leftWrist);
  const rw = point(landmarks, indexes.rightWrist);
  const nose = point(landmarks, indexes.nose);

  const shoulders = midpoint(ls, rs);
  const hips = midpoint(lh, rh);
  const knees = midpoint(lk, rk);

  const shoulderTilt = ls && rs ? Math.abs((ls.y - rs.y) * 100) : 0;
  const torsoLean = shoulders && hips ? Math.abs(Math.atan2(shoulders.x - hips.x, hips.y - shoulders.y) * (180 / Math.PI)) : 0;
  const spineLength = shoulders && hips ? distance(shoulders, hips) : 0;
  const kneeAngleLeft = angleAt(lh, lk, la);
  const kneeAngleRight = angleAt(rh, rk, ra);
  const elbowAngleLeft = angleAt(ls, le, lw);
  const elbowAngleRight = angleAt(rs, re, rw);
  const neckOffset = nose && shoulders ? Math.abs((nose.x - shoulders.x) * 100) : 0;

  const hipDrop = hips && knees ? (hips.y - knees.y) * 100 : 0;

  switch (exercise) {
    case "desk-posture": {
      const penalty =
        posturePenaltyFromAngle(torsoLean, 10) +
        Math.max(0, shoulderTilt - 1.5) * 5 +
        Math.max(0, neckOffset - 4) * 2;
      const score = 100 - penalty;
      const cues = [];

      if (torsoLean > 12) cues.push("Stack ribcage over pelvis.");
      if (shoulderTilt > 2) cues.push("Level both shoulders.");
      if (neckOffset > 5) cues.push("Bring your chin slightly back.");
      if (!cues.length) cues.push("Neutral posture locked in.");

      return makeSignal(
        score > 85 ? "Posture is aligned" : "Desk posture needs a reset",
        score > 85 ? "good" : "warn",
        "Keep the camera centered and let the coach look for shoulder drop, neck drift, and torso lean.",
        score,
        [
          { label: "Torso lean", value: formatDegrees(torsoLean) },
          { label: "Shoulder tilt", value: `${shoulderTilt.toFixed(1)}%` },
          { label: "Neck offset", value: `${neckOffset.toFixed(1)}%` },
        ],
        cues,
      );
    }
    case "neck-reset": {
      const score = 100 - Math.max(0, neckOffset - 2.5) * 9 - Math.max(0, torsoLean - 8) * 2;
      const cues = [];

      if (neckOffset > 4) cues.push("Pull the crown of your head up.");
      if (torsoLean > 10) cues.push("Keep your chest tall and still.");
      if (shoulderTilt > 2.5) cues.push("Relax the upper traps.");
      if (!cues.length) cues.push("Slow, centered neck reset in progress.");

      return makeSignal(
        score > 85 ? "Neck reset looks smooth" : "Head drift detected",
        score > 85 ? "good" : "warn",
        "This drill focuses on reducing forward head posture and keeping the upper back quiet.",
        score,
        [
          { label: "Neck drift", value: `${neckOffset.toFixed(1)}%` },
          { label: "Torso lean", value: formatDegrees(torsoLean) },
          { label: "Shoulder balance", value: `${Math.max(0, 100 - shoulderTilt * 10).toFixed(0)}%` },
        ],
        cues,
      );
    }
    case "shoulder-rehab": {
      const reachBalance = Math.abs(elbowAngleLeft - elbowAngleRight);
      const armOpen = Math.max(elbowAngleLeft, elbowAngleRight);
      const score = 100 - Math.max(0, reachBalance - 10) * 2 - Math.max(0, 150 - armOpen) * 0.9;
      const cues = [];

      if (reachBalance > 18) cues.push("Move both arms through the same range.");
      if (armOpen < 145) cues.push("Straighten the elbows a little more.");
      if (shoulderTilt > 2) cues.push("Keep shoulders level during the rep.");
      if (!cues.length) cues.push("Controlled symmetry. Keep going.");

      return makeSignal(
        score > 82 ? "Shoulder rehab is on track" : "Match the arm path",
        score > 82 ? "good" : "warn",
        "Use this mode for band pull-aparts, wall slides, and scapular control drills.",
        score,
        [
          { label: "Elbow balance", value: `${reachBalance.toFixed(1)} deg` },
          { label: "Arm open", value: formatDegrees(armOpen) },
          { label: "Shoulder tilt", value: `${shoulderTilt.toFixed(1)}%` },
        ],
        cues,
      );
    }
    case "squat-rehab": {
      const avgKneeAngle = (kneeAngleLeft + kneeAngleRight) / 2;
      const depth = Math.max(0, 105 - avgKneeAngle);
      const symmetry = 100 - Math.abs(kneeAngleLeft - kneeAngleRight) * 2;
      const score = 40 + depth * 0.6 + Math.max(0, symmetry) * 0.2 - Math.max(0, torsoLean - 20) * 1.5;
      const bottomDepth = hipDrop > 6 || depth > 20;
      const cues = [];

      if (depth < 18) cues.push("Sit a little deeper into the squat.");
      if (torsoLean > 18) cues.push("Keep the chest from folding forward.");
      if (Math.abs(kneeAngleLeft - kneeAngleRight) > 15) cues.push("Keep both knees tracking together.");
      if (!cues.length) cues.push("Good squat path. Hold the line.");

      return makeSignal(
        score > 82 ? "Squat depth looks strong" : "Deepen the squat with control",
        score > 82 ? "good" : "warn",
        "Use this for sit-to-stand rehab, box squats, or bodyweight squat coaching.",
        score,
        [
          { label: "Depth", value: `${Math.round(depth)}%` },
          { label: "Knee symmetry", value: `${Math.round(Math.max(0, symmetry))}%` },
          { label: "Hip drop", value: `${hipDrop.toFixed(1)}%` },
        ],
        cues,
        bottomDepth,
      );
    }
    case "bridge-flow": {
      const hipDrive = hips && shoulders ? Math.max(0, (shoulders.y - hips.y) * 100) : 0;
      const extension = 180 - Math.min(kneeAngleLeft, kneeAngleRight);
      const score = 40 + hipDrive * 1.2 + extension * 0.5 - Math.max(0, torsoLean - 8) * 2;
      const cues = [];

      if (hipDrive < 6) cues.push("Lift your hips higher.");
      if (extension < 12) cues.push("Press through the heels.");
      if (torsoLean > 12) cues.push("Keep the ribs tucked.");
      if (!cues.length) cues.push("Bridge height and alignment look controlled.");

      return makeSignal(
        score > 82 ? "Bridge position is clean" : "Drive the hips a little higher",
        score > 82 ? "good" : "warn",
        "This mode is useful for glute activation, lumbar control, and early rehab progressions.",
        score,
        [
          { label: "Hip drive", value: `${Math.round(hipDrive)}%` },
          { label: "Knee extension", value: `${Math.round(extension)} deg` },
          { label: "Spine length", value: `${spineLength.toFixed(2)}` },
        ],
        cues,
      );
    }
  }
}

export const exerciseCatalog: Array<{
  id: ExerciseId;
  label: string;
  accent: string;
  description: string;
}> = [
  {
    id: "desk-posture",
    label: "Desk posture",
    accent: "Focus on",
    description: "Shoulder level, neck stack, and torso control for desk work.",
  },
  {
    id: "neck-reset",
    label: "Neck reset",
    accent: "Recover",
    description: "Counter forward head posture with a slow alignment drill.",
  },
  {
    id: "shoulder-rehab",
    label: "Shoulder rehab",
    accent: "Move",
    description: "Track symmetry during pull-aparts, wall slides, and raises.",
  },
  {
    id: "squat-rehab",
    label: "Squat rehab",
    accent: "Track",
    description: "Measure squat depth, torso lean, and left-right control.",
  },
  {
    id: "bridge-flow",
    label: "Bridge flow",
    accent: "Activate",
    description: "Guide glute bridges with hip drive and trunk stability.",
  },
];
