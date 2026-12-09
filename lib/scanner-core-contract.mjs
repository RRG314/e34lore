export const scannerCoreDirectory = '/scanner-runtime/ocr/core/r2';
const core = /^(\/?scanner-runtime\/ocr\/core)(?:\/r2)?(\/tesseract-core(?:-simd|-relaxedsimd)?-lstm\.wasm\.js)$/;

export function scannerCorePayloadPath(path) {
  const match = core.exec(path);
  return match ? match[1] + match[2] + '.bin' : null;
}
