import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

let landmarker = null;
let initPromise = null;

export async function initFaceLandmarker() {
  if (landmarker) return landmarker;
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
    landmarker = await FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numFaces: 2,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: true,
    });
    return landmarker;
  })();
  return initPromise;
}

export function detectForVideo(video, timestampMs) {
  if (!landmarker) return null;
  return landmarker.detectForVideo(video, timestampMs);
}

export function disposeFaceLandmarker() {
  if (landmarker) {
    landmarker.close();
    landmarker = null;
    initPromise = null;
  }
}
