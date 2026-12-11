import { generateObject } from "ai";
import { NextResponse } from "next/server";
import { getGeminiApiKey, getGeminiModel } from "@/lib/ai";
import { getCurrentWibTimeInfo } from "@/lib/date";
import { analyzedMealSchema } from "@/lib/plan-schema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB

function parseDataUrl(dataUrl: string): {
  bytes: Uint8Array;
  mediaType: string;
} | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  const mediaType = match[1];
  const bytes = Buffer.from(match[2], "base64");
  return { bytes, mediaType };
}

export async function POST(req: Request) {
  try {
    if (!getGeminiApiKey()) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY belum dikonfigurasi di environment (.env). Tambahkan kunci API Gemini untuk mengaktifkan analisa makanan AI.",
        },
        { status: 500 }
      );
    }

    let description = "";
    let imageBytes: Uint8Array | null = null;
    let imageMediaType = "image/jpeg";

    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const rawDescription = formData.get("description");
      if (typeof rawDescription === "string") {
        description = rawDescription.trim();
      }

      const file = formData.get("image");
      if (file instanceof File && file.size > 0) {
        if (!file.type.startsWith("image/")) {
          return NextResponse.json(
            { error: "File yang diunggah harus berupa gambar (JPG, PNG, atau WebP)." },
            { status: 400 }
          );
        }
        if (file.size > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            { error: "Ukuran foto terlalu besar. Maksimal 8 MB." },
            { status: 400 }
          );
        }
        const arrayBuffer = await file.arrayBuffer();
        imageBytes = new Uint8Array(arrayBuffer);
        imageMediaType = file.type || "image/jpeg";
      }
    } else {
      const body = (await req.json()) as {
        description?: string;
        imageBase64?: string;
        mimeType?: string;
      };
      description = typeof body.description === "string" ? body.description.trim() : "";

      if (typeof body.imageBase64 === "string" && body.imageBase64.trim().length > 0) {
        const parsed = parseDataUrl(body.imageBase64.trim());
        if (parsed) {
          imageBytes = parsed.bytes;
          imageMediaType = parsed.mediaType;
        } else {
          imageBytes = Buffer.from(body.imageBase64.trim(), "base64");
          imageMediaType = body.mimeType || "image/jpeg";
        }
        if (imageBytes.byteLength > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            { error: "Ukuran foto terlalu besar. Maksimal 8 MB." },
            { status: 400 }
          );
        }
      }
    }

    if (!description && !imageBytes) {
      return NextResponse.json(
        {
          error:
            "Unggah foto makanan atau tulis deskripsi menu yang kamu makan terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    const { formattedTime, defaultMealType } = getCurrentWibTimeInfo();

    const systemPrompt = `Kamu adalah ahli gizi klinis dan pakar kuliner Indonesia. Tugasmu adalah menganalisis foto makanan dan/atau deskripsi teks santai dalam Bahasa Indonesia untuk memperkirakan kandungan gizi yang realistis.

### ATURAN ANALISA:
1. Gunakan referensi porsi standar Indonesia yang realistis (contoh: sei sapi/campur reguler, nasi goreng ayam, ayam geprek, gado-gado, soto, pecel lele, telur ceplok/dadar, tempe, tahu, kopi susu gula aren, dll.).
2. Pastikan konsistensi antara kalori dan makro: total kalori harus mendekati (protein × 4) + (carbs × 4) + (fat × 9).
3. Tentukan \`mealType\` dari petunjuk teks jika disebut eksplisit (misal "sarapan", "makan malam", "ngemil"); jika tidak disebutkan, gunakan waktu lokal saat ini: ${formattedTime} (waktu makan bawaan: ${defaultMealType}).
4. Tulis \`name\` dan \`note\` (maksimal 1 kalimat ringkas dan informatif) sepenuhnya dalam **Bahasa Indonesia** yang natural.`;

    const userTextPrompt =
      imageBytes && description
        ? `Analisis foto makanan ini bersama keterangan pengguna: "${description}". Hitung estimasi kalori, protein, karbohidrat, lemak, waktu makan, dan catatan singkat 1 kalimat.`
        : imageBytes
          ? "Analisis seluruh makanan/minuman yang tampak pada foto ini. Estimasi ukuran porsi yang terlihat lalu hitung total kalori, protein, karbohidrat, lemak, waktu makan, dan catatan singkat 1 kalimat."
          : `Analisis menu makanan berikut: "${description}". Hitung estimasi total kalori, protein, karbohidrat, lemak, waktu makan, dan catatan singkat 1 kalimat.`;

    const contentParts = imageBytes
      ? [
          { type: "text" as const, text: userTextPrompt },
          {
            type: "image" as const,
            image: imageBytes,
            mediaType: imageMediaType,
          },
        ]
      : [{ type: "text" as const, text: userTextPrompt }];

    const { object } = await generateObject({
      model: getGeminiModel(),
      schema: analyzedMealSchema,
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: contentParts,
        },
      ],
      temperature: 0.3,
    });

    return NextResponse.json({
      meal: {
        ...object,
        calories: Math.max(0, Math.round(object.calories)),
        protein: Number(Math.max(0, object.protein).toFixed(1)),
        carbs: Number(Math.max(0, object.carbs).toFixed(1)),
        fat: Number(Math.max(0, object.fat).toFixed(1)),
      },
    });
  } catch (error) {
    console.error("[POST /api/analyze-meal] Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menganalisis makanan dengan AI. Silakan coba lagi.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
