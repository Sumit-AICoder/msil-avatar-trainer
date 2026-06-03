// Extract pitch/yaw/roll (degrees) from MediaPipe's facialTransformationMatrixes.
// The 4x4 transformation matrix encodes the head's rotation relative to the camera.

export function eulerFromMatrix(matrix) {
  // matrix is a flat array of 16 numbers in column-major order
  // We need rotation portion (upper-left 3x3)
  const m = matrix;
  // row-major access: m[col * 4 + row]
  const r00 = m[0], r01 = m[4], r02 = m[8];
  const r10 = m[1], r11 = m[5], r12 = m[9];
  const r20 = m[2], r21 = m[6], r22 = m[10];

  // Tait-Bryan angles (X=pitch, Y=yaw, Z=roll)
  const sy = Math.sqrt(r00 * r00 + r10 * r10);
  const singular = sy < 1e-6;
  let pitch, yaw, roll;
  if (!singular) {
    pitch = Math.atan2(r21, r22);
    yaw = Math.atan2(-r20, sy);
    roll = Math.atan2(r10, r00);
  } else {
    pitch = Math.atan2(-r12, r11);
    yaw = Math.atan2(-r20, sy);
    roll = 0;
  }
  const RAD = 180 / Math.PI;
  return { pitch: pitch * RAD, yaw: yaw * RAD, roll: roll * RAD };
}

export function headPoseFromResult(result) {
  const tx = result?.facialTransformationMatrixes?.[0];
  if (!tx) return null;
  return eulerFromMatrix(tx.data);
}
