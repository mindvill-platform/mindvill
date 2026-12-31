import { uploadToSignedUrl } from "@/lib/upload";
import { requestUploadAction, setCoverAction } from "../products/actions";

/** Sends the picture and puts it on the course. Returns what went wrong, or null. */
export async function uploadCover(course: string, file: File, onProgress: (fraction: number) => void): Promise<string | null> {
  const ticket = await requestUploadAction(course, { kind: "cover", fileName: file.name, sizeBytes: file.size, mimeType: file.type });
  if (!ticket.ok) return ticket.error;
  try {
    await uploadToSignedUrl(ticket.upload.signedUrl, file, onProgress);
  } catch (error) {
    return (error as Error).message;
  }
  const saved = await setCoverAction(course, ticket.upload.path);
  return saved.ok ? null : saved.error;
}
