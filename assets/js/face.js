// Browser face engine (face-api, runs on the visitor's device). Used for upload pre-checks
// (skip paid indexing when a photo has no face) and as the free alternative to AWS Rekognition.
let ready = null;
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
export function init(withRecognition = true) {
  ready ??= (async () => {
    if (!window.faceapi) await loadScript("/assets/vendor/face-api.js");
    const f = window.faceapi;
    await f.nets.tinyFaceDetector.loadFromUri("/assets/models");
    if (withRecognition) {
      await f.nets.faceLandmark68Net.loadFromUri("/assets/models");
      await f.nets.faceRecognitionNet.loadFromUri("/assets/models");
    }
    return f;
  })();
  return ready;
}
const opts = (size = 512) => new window.faceapi.TinyFaceDetectorOptions({ inputSize: size, scoreThreshold: 0.45 });

/** Largest face's 128-d descriptor in a selfie, or null. */
export async function descriptorOf(canvas) {
  const f = await init(true);
  const r = await f.detectSingleFace(canvas, opts(416)).withFaceLandmarks().withFaceDescriptor();
  return r ? r.descriptor : null;
}

/** Quick yes/no for the uploader. */
export async function hasFace(canvas) {
  const f = await init(false);
  const r = await f.detectAllFaces(canvas, opts(608));
  return r.length > 0;
}

/** All faces with descriptors (browser engine indexing). bbox is relative 0..1. */
export async function allFaces(canvas) {
  const f = await init(true);
  const rs = await f.detectAllFaces(canvas, opts(608)).withFaceLandmarks().withFaceDescriptors();
  return rs.slice(0, 60).map((r) => {
    const b = r.detection.box;
    return { bbox: [b.x / canvas.width, b.y / canvas.height, b.width / canvas.width, b.height / canvas.height], descriptor: Array.from(r.descriptor).map((x) => Math.round(x * 1e5) / 1e5) };
  });
}
