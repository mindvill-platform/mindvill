"use client";

const SIZE = 512;

/**
 * Cuts the middle square out of a photo and shrinks it. A phone photo of several MB becomes a few
 * dozen KB, so store pages stay quick on mobile data. It also drops the details hidden in photos,
 * like where they were taken.
 */
export async function squarePicture(file: File): Promise<File> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) throw new Error("We couldn't open that picture. Try a JPG or PNG.");
  const side = Math.min(image.width, image.height);
  const size = Math.min(SIZE, side);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const draw = canvas.getContext("2d");
  if (!draw) throw new Error("Your browser couldn't prepare that picture. Try another browser.");
  draw.imageSmoothingQuality = "high";
  draw.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
  image.close();
  // Browsers that can't write WebP hand back a PNG instead
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.88));
  if (!blob) throw new Error("Your browser couldn't prepare that picture. Try another browser.");
  return new File([blob], `store.${blob.type === "image/webp" ? "webp" : "png"}`, { type: blob.type });
}
