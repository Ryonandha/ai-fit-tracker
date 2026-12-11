import { generateObject } from "ai";
import { NextResponse } from "next/server";
import { getGeminiApiKey, getGeminiModel } from "@/lib/ai";
import { getGoalLabel, type FitnessGoalType } from "@/lib/nutrition";
import { analyzedWorkoutSchema } from "@/lib/plan-schema";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
const DEFAULT_WEIGHT_KG = 60;

function extractImageFromDataUrl(input: string, fallbackMime = "image/jpeg"): {
  image: string;
  mediaType: string;
  approxBytes: number;
} {
  const trimmed = input.trim();
  const dataUrlMatch = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataUrlMatch) {
    const mediaType = dataUrlMatch[1];
    const base64Body = dataUrlMatch[2];
    const approxBytes = Math.floor((base64Body.length * 3) / 4);
    return {
      image: trimmed,
      mediaType,
      approxBytes,
    };
  }

  const approxBytes = Math.floor((trimmed.length * 3) / 4);
  return {
    image: `data:${fallbackMime};base64,${trimmed}`,
    mediaType: fallbackMime,
    approxBytes,
  };
}

async function fetchUserProfileMetrics(): Promise<{
  weightKg: number;
  heightCm: number | null;
  age: number | null;
  genderLabel: string;
  goalLabel: string;
}> {
  try {
    const profile = await prisma.userProfile.findFirst({
      orderBy: { updatedAt: "desc" },
    });

    if (profile && profile.weightKg > 0) {
      return {
        weightKg: profile.weightKg,
        heightCm: profile.heightCm,
        age: profile.age,
        genderLabel: profile.gender === "FEMALE" ? "Perempuan" : "Laki-laki",
        goalLabel: getGoalLabel(profile.goal as FitnessGoalType),
      };
    }
  } catch (err) {
    console.warn("[POST /api/analyze-workout] Gagal membaca UserProfile, menggunakan berat fallback 60 kg:", err);
  }

  return {
    weightKg: DEFAULT_WEIGHT_KG,
    heightCm: null,
    age: null,
    genderLabel: "Tidak disebutkan",
    goalLabel: "Maintenance",
  };
}

export async function POST(req: Request) {
  try {
    if (!getGeminiApiKey()) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY belum dikonfigurasi di environment (.env). Tambahkan kunci API Gemini untuk mengaktifkan analisa latihan AI.",
        },
        { status: 500 }
      );
    }

    let description = "";
    let imageDataUrl: string | null = null;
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
            {
              error:
                "File yang diunggah harus berupa gambar screenshot (JPG, PNG, atau WebP).",
            },
            { status: 400 }
          );
        }
        if (file.size > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            { error: "Ukuran screenshot terlalu besar. Maksimal 8 MB." },
            { status: 400 }
          );
        }
        const buffer = Buffer.from(await file.arrayBuffer());
        imageMediaType = file.type || "image/jpeg";
        imageDataUrl = `data:${imageMediaType};base64,${buffer.toString("base64")}`;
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
        const parsed = extractImageFromDataUrl(
          rawImage,
          body.mimeType || "image/jpeg"
        );
        if (parsed.approxBytes > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            { error: "Ukuran screenshot terlalu besar. Maksimal 8 MB." },
            { status: 400 }
          );
        }
        imageDataUrl = parsed.image;
        imageMediaType = parsed.mediaType;
      }
    }

    if (!description && !imageDataUrl) {
      return NextResponse.json(
        {
          error:
            "Unggah screenshot Strava/smartwatch atau tulis deskripsi aktivitas latihanmu terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    const userMetrics = await fetchUserProfileMetrics();

    const systemPrompt = `Kamu adalah pelatih kebugaran bersertifikat dan ahli fisiologi olahraga. Tugasmu adalah mengekstrak data latihan dari **screenshot aplikasi kebugaran** (seperti Strava, Garmin Connect, Apple Watch Fitness, Mi Fitness, Samsung Health, Coros) dan/atau **deskripsi teks santai Bahasa Indonesia** menjadi data terstruktur.

### PROFIL PENGGUNA UNTUK KALIBRASI KALORI:
- Berat Badan: ${userMetrics.weightKg} kg
${userMetrics.heightCm ? `- Tinggi Badan: ${userMetrics.heightCm} cm\n` : ""}${userMetrics.age ? `- Jenis Kelamin & Usia: ${userMetrics.genderLabel}, ${userMetrics.age} tahun\n` : ""}- Tujuan Program: ${userMetrics.goalLabel}

### ATURAN EKSTRAKSI & PERHITUNGAN:
1. **Jika ada screenshot Strava / smartwatch:**
   - Baca dengan teliti: jenis olahraga, jarak (km), moving time / durasi (konversi ke menit bulat), pace (/km) atau kecepatan rata-rata (km/j), elevasi (elevation gain), dan kalori aktif (kcal/Cal) bila tertera.
   - Jika kalori aktif SUDAH tertulis jelas di screenshot, gunakan angka tersebut (dibulatkan ke integer).
   - Jika kalori TIDAK tertulis di screenshot, hitung secara akurat memakai rumus MET berdasarkan berat badan pengguna (${userMetrics.weightKg} kg), kecepatan/pace, durasi, dan elevasi (acuan dasar: lari ~${userMetrics.weightKg} × jarakKm × 1.03 kkal; bersepeda ~${userMetrics.weightKg} × jarakKm × 0.45 kkal, atau MET × ${userMetrics.weightKg} × durasiMenit/60).
2. **Format \`exerciseName\` yang deskriptif dalam Bahasa Indonesia:**
   - Sertakan jarak & kecepatan/pace serta sumber aplikasi jika tampak pada screenshot.
   - Contoh: \`"Bersepeda (6,25 km • 14,8 km/j - Strava)"\`, \`"Lari (5,0 km • 6:15/km - Garmin)"\`, atau \`"Lari (5,0 km)"\`.
3. **Kategori (\`category\`):**
   - \`CARDIO\`: lari, jogging, bersepeda, renang, jalan cepat, futsal, badminton, HIIT, lompat tali.
   - \`STRENGTH\`: angkat beban, push-up, pull-up, squat, calisthenics, latihan gym.
   - \`MOBILITY\`: stretching, yoga, pilates pemulihan, foam rolling, mobility flow.
4. **Aturan field berdasarkan kategori:**
   - Jika \`category\` adalah \`CARDIO\` atau \`MOBILITY\`, maka \`sets\`, \`reps\`, dan \`weightKg\` WAJIB \`null\`.
   - Jika \`category\` adalah \`STRENGTH\`, isi \`sets\` dan \`reps\` sesuai teks (dan \`weightKg\` \`null\` jika bodyweight).
   - Isi \`distanceKm\` dengan angka desimal km bila ada jarak tempuh (misal \`6.25\` atau \`5\`), atau \`null\` bila latihan tidak berbasis jarak.
5. **Tulis \`note\`** sebagai 1 kalimat ringkas dalam Bahasa Indonesia yang mengonfirmasi metrik yang diekstrak (contoh: *"Terekstrak dari screenshot Strava: bersepeda 6,25 km selama 25 menit (14,8 km/j), estimasi 175 kkal untuk berat badan ${userMetrics.weightKg} kg."*).`;

    const userTextPrompt =
      imageDataUrl && description
        ? `Analisis screenshot latihan ini beserta keterangan pengguna: "${description}". Ekstrak jenis latihan, jarak (km), durasi (menit), dan kalori terbakar yang akurat untuk berat badan ${userMetrics.weightKg} kg.`
        : imageDataUrl
          ? `Analisis screenshot ringkasan latihan ini (Strava/smartwatch). Ekstrak jenis olahraga, jarak (km), moving time/durasi (menit), pace/kecepatan, serta kalori terbakar (gunakan rumus MET dengan berat badan ${userMetrics.weightKg} kg jika kalori tidak tampil di layar).`
          : `Analisis aktivitas latihan berikut: "${description}". Hitung jarak (jika disebut), durasi (menit), dan kalori terbakar akurat untuk berat badan ${userMetrics.weightKg} kg.`;

    const contentParts = imageDataUrl
      ? [
          { type: "text" as const, text: userTextPrompt },
          {
            type: "image" as const,
            image: imageDataUrl,
            mediaType: imageMediaType,
          },
        ]
      : [{ type: "text" as const, text: userTextPrompt }];

    const { object } = await generateObject({
      model: getGeminiModel(),
      schema: analyzedWorkoutSchema,
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: contentParts,
        },
      ],
      temperature: 0.25,
    });

    const isStrength = object.category === "STRENGTH";
    const normalizedDistance =
      object.distanceKm !== null &&
      object.distanceKm !== undefined &&
      object.distanceKm > 0
        ? Number(object.distanceKm.toFixed(2))
        : null;

    return NextResponse.json({
      workout: {
        exerciseName: object.exerciseName,
        category: object.category,
        distanceKm: normalizedDistance,
        durationMinutes: Math.max(1, Math.round(object.durationMinutes)),
        caloriesBurned: Math.max(0, Math.round(object.caloriesBurned)),
        sets: isStrength ? object.sets : null,
        reps: isStrength ? object.reps : null,
        weightKg:
          isStrength && object.weightKg !== null && object.weightKg > 0
            ? Number(object.weightKg.toFixed(1))
            : null,
        note: object.note,
      },
      userWeightKg: userMetrics.weightKg,
    });
  } catch (error) {
    console.error("[POST /api/analyze-workout] Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menganalisis latihan dengan AI. Silakan coba lagi.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
