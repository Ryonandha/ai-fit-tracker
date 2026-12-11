export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB

export interface ParsedImageBinary {
  image: Buffer;
  mediaType: string;
}

/**
 * Mengonversi data URL (`data:image/...;base64,...`) atau raw base64 string menjadi Node.js Buffer biner.
 * Menghindari pengiriman string `data:` ke Vercel AI SDK agar tidak memicu `download()` / `undici` di serverless.
 */
export function parseImageInput(
  imageInput: string,
  fallbackMime = "image/jpeg"
): ParsedImageBinary {
  const trimmed = imageInput.trim();
  if (!trimmed) {
    throw new Error("Data gambar tidak boleh kosong.");
  }

  let mediaType = fallbackMime || "image/jpeg";
  let base64Data = trimmed;

  if (trimmed.startsWith("data:")) {
    const mimeMatch = trimmed.match(/^data:([^;]+);base64,/i);
    if (mimeMatch?.[1]) {
      mediaType = mimeMatch[1].toLowerCase();
    }
    base64Data = trimmed.replace(/^data:[^;]+;base64,/i, "").trim();
  }

  if (!mediaType.startsWith("image/")) {
    throw new Error(
      "Format file tidak didukung. Gunakan gambar JPG, PNG, atau WebP."
    );
  }

  const buffer = Buffer.from(base64Data, "base64");
  if (buffer.byteLength === 0) {
    throw new Error("Data gambar base64 tidak valid atau rusak.");
  }

  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error("Ukuran gambar terlalu besar. Maksimal 8 MB.");
  }

  return {
    image: buffer,
    mediaType,
  };
}

/**
 * Mengonversi objek File dari multipart/form-data menjadi Node.js Buffer biner.
 */
export async function parseImageFile(file: File): Promise<ParsedImageBinary> {
  if (!file.type.startsWith("image/")) {
    throw new Error(
      "File yang diunggah harus berupa gambar (JPG, PNG, atau WebP)."
    );
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Ukuran gambar terlalu besar. Maksimal 8 MB.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.byteLength === 0) {
    throw new Error("File gambar kosong.");
  }

  return {
    image: buffer,
    mediaType: file.type || "image/jpeg",
  };
}
