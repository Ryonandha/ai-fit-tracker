import { generateObject } from "ai";
import { NextResponse } from "next/server";
import { getGeminiApiKey, getGeminiModel } from "@/lib/ai";
import { dailyPlanSchema } from "@/lib/plan-schema";
import { buildCoachSystemPrompt, getFitnessSnapshot } from "@/lib/fitness-data";
import { getGoalLabel, getMealTypeLabel } from "@/lib/nutrition";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    if (!getGeminiApiKey()) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY belum diatur di environment (.env). Tambahkan kunci API Gemini untuk membuat rencana otomatis.",
        },
        { status: 500 }
      );
    }

    let dateKey: string | undefined;
    let focusNote = "";

    try {
      const body = (await req.json()) as {
        dateKey?: string;
        focusNote?: string;
      };
      dateKey = body?.dateKey;
      focusNote = typeof body?.focusNote === "string" ? body.focusNote.trim() : "";
    } catch {
      // Body kosong diperbolehkan, default ke hari ini
    }

    const snapshot = await getFitnessSnapshot(dateKey);
    const { profile, dailyLog, summary } = snapshot;

    const loggedMealTypes = dailyLog.meals
      .map((m) => getMealTypeLabel(m.mealType))
      .join(", ");

    const systemPrompt = `${buildCoachSystemPrompt(snapshot)}

### TUGAS KHUSUS GENERATOR RENCANA 1 HARI:
Susun rencana makanan dan latihan terstruktur yang realistis dalam Bahasa Indonesia untuk MELENGKAPI sisa hari ini.
- Total kalori dari semua rekomendasi makanan harus mendekati sisa kalori hari ini (${Math.max(0, summary.remainingCalories)} kkal). Jika sisa kalori <= 200 kkal atau sudah melebihi target, berikan 1 camilan ringan rendah kalori/tinggi protein atau minuman pemulihan agar tidak makin surplus.
- Prioritaskan pemenuhan sisa protein (${Math.max(0, summary.remainingProtein)}g), sisa karbohidrat (${Math.max(0, summary.remainingCarbs)}g), dan sisa lemak (${Math.max(0, summary.remainingFat)}g).
- Pilih waktu makan (mealType) yang belum terisi atau paling masuk akal mengingat yang sudah dicatat: ${loggedMealTypes || "Belum ada makanan dicatat"}.
- Sesuaikan kategori dan intensitas latihan dengan status tidur:
  - Jika tidur < 6 jam (${summary.sleepHours} jam): WAJIB utamakan MOBILITY atau CARDIO intensitas ringan dan kurangi beban/volume berat demi pemulihan.
  - Jika tidur 6–6.9 jam: Intensitas sedang, fokus teknik bersih.
  - Jika tidur >= 7 jam atau belum dicatat: Sesuaikan optimal dengan tujuan ${getGoalLabel(profile.goal)}.
- Pastikan seluruh teks (nama makanan, alasan, nama latihan, catatan, ringkasan) 100% dalam Bahasa Indonesia.`;

    const prompt = focusNote
      ? `Buat rencana makanan dan latihan 1 hari yang disesuaikan dengan data hari ini dan catatan preferensi pengguna berikut: "${focusNote}".`
      : `Buat rencana makanan dan latihan 1 hari terbaik untuk melengkapi sisa target nutrisi, tujuan ${getGoalLabel(profile.goal)}, dan kondisi pemulihan tidur saya hari ini.`;

    const { object } = await generateObject({
      model: getGeminiModel(),
      schema: dailyPlanSchema,
      system: systemPrompt,
      prompt,
      temperature: 0.6,
    });

    const normalizedPlan = {
      ...object,
      recommendedWorkouts: object.recommendedWorkouts.map((w) =>
        w.category === "STRENGTH"
          ? w
          : {
              ...w,
              sets: null,
              reps: null,
              weightKg: null,
            }
      ),
    };

    return NextResponse.json({
      plan: normalizedPlan,
      dateKey: snapshot.dateKey,
      formattedDate: snapshot.formattedDate,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[POST /api/generate-plan] Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menghasilkan rencana AI. Silakan coba lagi.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
