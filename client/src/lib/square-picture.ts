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

/**
 * Makes a photo for a post small enough for mobile data: at most 1600 pixels across, usually 100 to 300 KB.
 * Like the square one, it drops where and when the photo was taken.
 */
export async function lightPicture(file: File, most = 1600): Promise<File> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) throw new Error("We couldn't open that picture. Try a JPG or PNG.");
  const scale = Math.min(1, most / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const draw = canvas.getContext("2d");
  if (!draw) throw new Error("Your browser couldn't prepare that picture. Try another browser.");
  draw.imageSmoothingQuality = "high";
  // Browsers that can't write WebP get a JPG, which has no see-through parts
  draw.fillStyle = "#fff";
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const as = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82));
  const webp = await as("image/webp");
  const blob = webp?.type === "image/webp" ? webp : await as("image/jpeg");
  if (!blob) throw new Error("Your browser couldn't prepare that picture. Try another browser.");
  return new File([blob], `picture.${blob.type === "image/webp" ? "webp" : "jpg"}`, { type: blob.type });
}
