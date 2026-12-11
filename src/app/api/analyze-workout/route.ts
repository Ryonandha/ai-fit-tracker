import { generateObject } from "ai";
import { NextResponse } from "next/server";
import { getGeminiApiKey, getGeminiModel } from "@/lib/ai";
import { getFitnessSnapshot } from "@/lib/fitness-data";
import { getGoalLabel } from "@/lib/nutrition";
import { analyzedWorkoutSchema } from "@/lib/plan-schema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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

    const body = (await req.json()) as { description?: string };
    const description =
      typeof body.description === "string" ? body.description.trim() : "";

    if (!description) {
      return NextResponse.json(
        { error: "Tulis deskripsi latihan atau aktivitas fisikmu terlebih dahulu." },
        { status: 400 }
      );
    }

    // Ambil berat badan dan profil pengguna dari UserProfile agar estimasi kalori terbakar akurat
    const snapshot = await getFitnessSnapshot();
    const { profile } = snapshot;

    const systemPrompt = `Kamu adalah pelatih kebugaran bersertifikat dan ahli fisiologi olahraga. Tugasmu adalah mem-parsing deskripsi santai latihan dalam Bahasa Indonesia menjadi data terstruktur dan menghitung kalori terbakar yang realistis menggunakan rumus MET (Metabolic Equivalent of Task):
Kalori Terbakar ≈ MET × berat badan (kg) × (durasi menit / 60).

### PROFIL PENGGUNA SAAT INI:
- Berat Badan: ${profile.weightKg} kg
- Tinggi Badan: ${profile.heightCm} cm
- Jenis Kelamin & Usia: ${profile.gender === "MALE" ? "Laki-laki" : "Perempuan"}, ${profile.age} tahun
- Tujuan Program: ${getGoalLabel(profile.goal)}

### ATURAN WAJIB:
1. Tentukan \`category\` dengan tepat:
   - \`STRENGTH\`: angkat beban, push-up, pull-up, squat, calisthenics, gym hipertrofi/kekuatan.
   - \`CARDIO\`: lari, jogging, bersepeda, renang, jalan cepat, futsal, badminton, HIIT, lompat tali.
   - \`MOBILITY\`: stretching, yoga, pilates pemulihan, foam rolling, mobility flow.
2. Jika \`category\` adalah \`CARDIO\` atau \`MOBILITY\`, maka \`sets\`, \`reps\`, dan \`weightKg\` WAJIB bernilai \`null\`.
3. Jika \`category\` adalah \`STRENGTH\`, isi \`sets\` dan \`reps\` sesuai deskripsi (atau estimasi wajar jika tidak disebut); jika latihan bodyweight (seperti push-up/pull-up tanpa beban tambahan), isi \`weightKg\` dengan \`null\`. Jika durasi tidak disebut, estimasikan durasi wajar (termasuk istirahat antar set).
4. Hitung \`caloriesBurned\` secara akurat berdasarkan berat badan pengguna (${profile.weightKg} kg) dan intensitas aktivitas.
5. Tulis \`exerciseName\` dan \`note\` (1 kalimat ringkas yang menyebut berat badan pengguna) dalam **Bahasa Indonesia**.`;

    const { object } = await generateObject({
      model: getGeminiModel(),
      schema: analyzedWorkoutSchema,
      system: systemPrompt,
      prompt: `Analisis aktivitas latihan berikut: "${description}"`,
      temperature: 0.3,
    });

    const isStrength = object.category === "STRENGTH";

    return NextResponse.json({
      workout: {
        exerciseName: object.exerciseName,
        category: object.category,
        sets: isStrength ? object.sets : null,
        reps: isStrength ? object.reps : null,
        weightKg:
          isStrength && object.weightKg !== null && object.weightKg > 0
            ? Number(object.weightKg.toFixed(1))
            : null,
        durationMinutes: Math.max(1, Math.round(object.durationMinutes)),
        caloriesBurned: Math.max(0, Math.round(object.caloriesBurned)),
        note: object.note,
      },
      userWeightKg: profile.weightKg,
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
