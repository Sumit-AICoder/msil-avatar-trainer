import { FilesetResolver, ObjectDetector } from '@mediapipe/tasks-vision';

const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-tasks/object_detector/efficientdet_lite0_uint8.tflite';

const PHONE_LABELS = new Set(['cell phone', 'mobile phone', 'phone']);

let detector = null;
let initPromise = null;

export async function initMobilePhoneDetector() {
  if (detector) return detector;
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
    detector = await ObjectDetector.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL },
      runningMode: 'VIDEO',
      maxResults: 8,
      scoreThreshold: 0.5,
    });
    return detector;
  })();
  return initPromise;
}

export function detectMobilePhoneForVideo(video, timestampMs) {
  if (!detector) return { present: false, count: 0, confidence: 0, detections: [] };
  const result = detector.detectForVideo(video, timestampMs);
  const detections = (result?.detections || [])
    .map((detection) => {
      const category = detection.categories?.[0];
      return {
        label: category?.categoryName || category?.displayName || '',
        confidence: category?.score || 0,
        boundingBox: detection.boundingBox,
      };
    })
    .filter((detection) => PHONE_LABELS.has(detection.label.toLowerCase()));

  const confidence = detections.reduce(
    (max, detection) => Math.max(max, detection.confidence),
    0,
  );

  return {
    present: detections.length > 0,
    count: detections.length,
    confidence,
    detections,
  };
}

export function disposeMobilePhoneDetector() {
  if (detector) {
    detector.close();
    detector = null;
    initPromise = null;
  }
}
