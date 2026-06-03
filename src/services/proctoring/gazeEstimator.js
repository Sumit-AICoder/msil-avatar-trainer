// Simple gaze yaw estimate from iris vs eye-corner landmarks.
// MediaPipe Face Landmarker indices:
//   Left eye corners:  33 (outer), 133 (inner)
//   Right eye corners: 263 (outer), 362 (inner)
//   Left iris center:  468  (with iris refinement)
//   Right iris center: 473
// Without iris refinement we fallback to eyelid centroid (159/145 left, 386/374 right).

function center(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function gazeFromLandmarks(landmarks) {
  if (!landmarks || landmarks.length < 400) return null;
  const leftOuter = landmarks[33];
  const leftInner = landmarks[133];
  const rightInner = landmarks[362];
  const rightOuter = landmarks[263];

  // Pupil approximation: use upper/lower eyelid centroid (works without iris refinement)
  const leftPupil = center(landmarks[159], landmarks[145]);
  const rightPupil = center(landmarks[386], landmarks[374]);

  const leftRatio = (leftPupil.x - leftOuter.x) / Math.max(1e-6, leftInner.x - leftOuter.x);
  const rightRatio = (rightPupil.x - rightInner.x) / Math.max(1e-6, rightOuter.x - rightInner.x);

  // ~0.5 = centered; <0.35 = looking outward (left for left eye), >0.65 = inward
  const avg = (leftRatio + rightRatio) / 2;
  // Map to approximate yaw degrees: 0.5 -> 0, 0.2 -> ~25deg, 0.8 -> ~-25deg
  const gazeYaw = (0.5 - avg) * 80;
  return { gazeYaw, leftRatio, rightRatio };
}
