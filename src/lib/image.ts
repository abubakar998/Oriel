/**
 * Client-side image downscaling, run before the Storage upload.
 *
 * Phone cameras produce 4000px+ / 10MB+ files; the feed renders them at ~700px.
 * Resizing in the browser keeps the upload (and the bytes every future reader
 * downloads) small, and means a big photo is optimized rather than rejected.
 */

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const MAX_EDGE = 1920; // generous for a feed image, still far below camera output
const START_QUALITY = 0.85;
const MIN_QUALITY = 0.4;
const QUALITY_STEP = 0.15;

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, type, quality),
  );
}

// toBlob silently falls back to PNG for a format the browser cannot encode, so
// feature-detect rather than trusting the type we asked for.
function supportsWebp() {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  return c.toDataURL("image/webp").startsWith("data:image/webp");
}

function draw(bitmap: ImageBitmap, w: number, h: number, opaque: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  // JPEG has no alpha: without this, transparent PNG regions encode as black.
  if (opaque) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  return canvas;
}

/**
 * Returns a downscaled copy of `file`, or `file` itself when resizing would not
 * help. Never throws for image reasons — a file we cannot decode is passed
 * through untouched and left to the server's own validation.
 */
export async function prepareImage(file: File): Promise<File> {
  // A canvas keeps only the first frame, so resizing an animated GIF destroys it.
  if (file.type === "image/gif") return file;

  let bitmap: ImageBitmap;
  try {
    // Cameras store rotation in EXIF; decoding "from-image" bakes it in, so the
    // resized copy is not silently rotated relative to the original.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }

  try {
    const longEdge = Math.max(bitmap.width, bitmap.height);
    const scale = Math.min(1, MAX_EDGE / longEdge);

    // Small enough on both axes and already under the cap: re-encoding would only
    // throw away quality.
    if (scale === 1 && file.size <= MAX_UPLOAD_BYTES) return file;

    const type = supportsWebp() ? "image/webp" : "image/jpeg";
    let width = Math.round(bitmap.width * scale);
    let height = Math.round(bitmap.height * scale);
    let best: Blob | null = null;

    // Drop quality first (cheap, barely visible), and only then resolution, until
    // the result fits. Bounded: quality floor, then two halvings.
    for (let attempt = 0; attempt < 3; attempt++) {
      const canvas = draw(bitmap, width, height, type === "image/jpeg");
      if (!canvas) return file;

      for (let q = START_QUALITY; q >= MIN_QUALITY; q -= QUALITY_STEP) {
        const blob = await toBlob(canvas, type, q);
        if (!blob) return file;
        best = blob;
        if (blob.size <= MAX_UPLOAD_BYTES) break;
      }
      if (best && best.size <= MAX_UPLOAD_BYTES) break;

      width = Math.round(width / 2);
      height = Math.round(height / 2);
    }

    if (!best) return file;
    // A tiny source can encode larger than it started; keep whichever is smaller.
    if (best.size >= file.size) return file;

    const ext = type === "image/webp" ? "webp" : "jpg";
    const name = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([best], `${name}.${ext}`, { type });
  } finally {
    bitmap.close();
  }
}
