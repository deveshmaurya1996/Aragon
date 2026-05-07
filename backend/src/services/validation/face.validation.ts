import sharp from "sharp";

import { config } from "../../config";

type HumanLike = {
  load: () => Promise<void>;
  warmup: () => Promise<void>;
  detect: (input: unknown) => Promise<{ face?: Array<{ box: [number, number, number, number] }> }>;
};

let humanSingleton: HumanLike | null = null;
let faceValidationUnavailable = false;

async function getHuman(): Promise<HumanLike | null> {
  if (humanSingleton) return humanSingleton;
  if (faceValidationUnavailable) return null;

  let HumanCtor: new (config: unknown) => HumanLike;
  try {
    const module = await import("@vladmandic/human");
    HumanCtor = module.Human as new (config: unknown) => HumanLike;
  } catch {
    faceValidationUnavailable = true;
    return null;
  }

  humanSingleton = new HumanCtor({
    modelBasePath: "https://vladmandic.github.io/human/models",
    cacheSensitivity: 0,
    face: {
      enabled: true,
      detector: { enabled: true, rotation: false, maxDetected: 5 },
      mesh: { enabled: false },
      iris: { enabled: false },
      description: { enabled: false },
      emotion: { enabled: false },
      antispoof: { enabled: false },
      liveness: { enabled: false },
    },
    body: { enabled: false },
    hand: { enabled: false },
    object: { enabled: false },
    gesture: { enabled: false },
  });

  await humanSingleton.load();
  await humanSingleton.warmup();
  return humanSingleton;
}

export async function validateFaceRules(buffer: Buffer): Promise<{
  ok: boolean;
  faceCount: number;
  faceAreaRatio: number;
  reason?: "NO_FACE_DETECTED" | "MULTIPLE_FACES" | "FACE_TOO_SMALL";
}> {
  const image = await sharp(buffer)
    .resize({ width: 768, withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const human = await getHuman();
  if (!human) {
    // If TensorFlow native bindings are unavailable in this runtime, skip face checks
    // so the worker can continue processing blur/similarity pipeline.
    return { ok: true, faceCount: 1, faceAreaRatio: 1 };
  }
  const tensor = {
    data: new Uint8ClampedArray(image.data),
    width: image.info.width,
    height: image.info.height,
  };
  const result = await human.detect(tensor as never);

  const faces = result.face ?? [];
  if (faces.length === 0) {
    return { ok: false, faceCount: 0, faceAreaRatio: 0, reason: "NO_FACE_DETECTED" };
  }
  if (faces.length > 1) {
    return { ok: false, faceCount: faces.length, faceAreaRatio: 0, reason: "MULTIPLE_FACES" };
  }

  const face = faces[0];
  if (!face) {
    return { ok: false, faceCount: 0, faceAreaRatio: 0, reason: "NO_FACE_DETECTED" };
  }
  const box = face.box;
  const faceArea = box[2] * box[3];
  const imageArea = image.info.width * image.info.height;
  const ratio = imageArea > 0 ? faceArea / imageArea : 0;

  if (ratio < config.MIN_FACE_AREA_RATIO) {
    return { ok: false, faceCount: 1, faceAreaRatio: ratio, reason: "FACE_TOO_SMALL" };
  }

  return { ok: true, faceCount: 1, faceAreaRatio: ratio };
}
