"use client";

/*
 * Préparation des photos dans le navigateur : vérification du format,
 * redimensionnement et compression en JPEG avant l'envoi.
 */
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_INPUT_BYTES = 20 * 1024 * 1024;

export type ImageError = "type" | "size" | "decode";

export type Processed = { blob: Blob; width: number; height: number };

export async function processImage(
  file: File,
  { maxSize, square = false, quality = 0.82 }: { maxSize: number; square?: boolean; quality?: number },
): Promise<Processed | ImageError> {
  if (!ACCEPTED_TYPES.includes(file.type)) return "type";
  if (file.size > MAX_INPUT_BYTES) return "size";
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return "decode";
  }
  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;
  if (square) {
    const side = Math.min(sw, sh);
    sx = (sw - side) / 2;
    sy = (sh - side) / 2;
    sw = sh = side;
  }
  const scale = Math.min(1, maxSize / Math.max(sw, sh));
  const width = Math.round(sw * scale);
  const height = Math.round(sh * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "decode";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  return blob ? { blob, width, height } : "decode";
}
