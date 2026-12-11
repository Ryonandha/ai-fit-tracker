import { generateObject } from "ai";
import { NextResponse } from "next/server";
import { getGeminiApiKey, getGeminiModel } from "@/lib/ai";
import { getCurrentWibTimeInfo } from "@/lib/date";
import {
  parseImageFile,
  parseImageInput,
  type ParsedImageBinary,
} from "@/lib/image-server";
import { analyzedMealSchema } from "@/lib/plan-schema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
    let parsedImage: ParsedImageBinary | null = null;

    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const rawDescription = formData.get("description");
      if (typeof rawDescription === "string") {
        description = rawDescription.trim();
      }

      const file = formData.get("image");
      if (file instanceof File && file.size > 0) {
        try {
          parsedImage = await parseImageFile(file);
        } catch (err) {
          return NextResponse.json(
            {
              error:
                err instanceof Error ? err.message : "File gambar tidak valid.",
            },
            { status: 400 }
          );
        }
      }
    } else {
      const body = (await req.json()) as {
        description?: string;
        imageBase64?: string;
        image?: string;
        mimeType?: string;
      };
      description =
        typeof body.description === "string" ? body.description.trim() : "";

      const rawImage =
        typeof body.imageBase64 === "string"
          ? body.imageBase64
          : typeof body.image === "string"
            ? body.image
            : "";

      if (rawImage.trim().length > 0) {
        try {
          parsedImage = parseImageInput(rawImage, body.mimeType || "image/jpeg");
        } catch (err) {
          return NextResponse.json(
            {
              error:
                err instanceof Error ? err.message : "Data gambar tidak valid.",
            },
            { status: 400 }
          );
        }
      }
    }

    if (!description && !parsedImage) {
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
      parsedImage && description
        ? `Analisis foto makanan ini bersama keterangan pengguna: "${description}". Hitung estimasi kalori, protein, karbohidrat, lemak, waktu makan, dan catatan singkat 1 kalimat.`
        : parsedImage
          ? "Analisis seluruh makanan/minuman yang tampak pada foto ini. Estimasi ukuran porsi yang terlihat lalu hitung total kalori, protein, karbohidrat, lemak, waktu makan, dan catatan singkat 1 kalimat."
          : `Analisis menu makanan berikut: "${description}". Hitung estimasi total kalori, protein, karbohidrat, lemak, waktu makan, dan catatan singkat 1 kalimat.`;

    // Kirim Buffer biner secara langsung agar tidak melewati URL downloader / undici
    const contentParts = parsedImage
      ? [
          { type: "text" as const, text: userTextPrompt },
          {
            type: "image" as const,
            image: parsedImage.image,
            mediaType: parsedImage.mediaType,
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
