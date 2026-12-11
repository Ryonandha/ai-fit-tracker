import { generateObject } from "ai";
import { NextResponse } from "next/server";
import { getGeminiApiKey, getGeminiModel } from "@/lib/ai";
import { getCurrentWibTimeInfo } from "@/lib/date";
import { dailyPlanSchema } from "@/lib/plan-schema";
import { buildCoachSystemPrompt, getFitnessSnapshot } from "@/lib/fitness-data";
import {
  getFitnessLevelLabel,
  getGoalLabel,
  getMealTypeLabel,
  getWorkoutEnvironmentLabel,
} from "@/lib/nutrition";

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
    const { formattedTime, timeOfDay } = getCurrentWibTimeInfo();

    const loggedMealTypes = dailyLog.meals
      .map((m) => getMealTypeLabel(m.mealType))
      .join(", ");

    const systemPrompt = `${buildCoachSystemPrompt(snapshot)}

### TUGAS KHUSUS GENERATOR RENCANA 1 HARI (${timeOfDay}, ${formattedTime}):
Susun rencana makanan dan latihan terstruktur yang realistis dalam Bahasa Indonesia untuk MELENGKAPI sisa hari ini.
- Total kalori dari semua rekomendasi makanan harus mendekati sisa kalori hari ini (${Math.max(0, summary.remainingCalories)} kkal). Jika sisa kalori <= 200 kkal atau sudah melebihi target, berikan 1 camilan ringan rendah kalori/tinggi protein atau minuman pemulihan agar tidak makin surplus.
- Prioritaskan pemenuhan sisa protein (${Math.max(0, summary.remainingProtein)}g), sisa karbohidrat (${Math.max(0, summary.remainingCarbs)}g), dan sisa lemak (${Math.max(0, summary.remainingFat)}g), sambil menghargai kebiasaan (${profile.habitTags || "standar"}) dan WAJIB patuhi pantangan/alergi (${profile.dietaryNotes || "tidak ada"}).
- Pilih waktu makan (mealType) yang sesuai dengan waktu saat ini (${timeOfDay}) dan belum terisi: ${loggedMealTypes || "Belum ada makanan dicatat"}.
- WAJIB sesuaikan kategori, alat, dan intensitas latihan dengan pengalaman **${getFitnessLevelLabel(profile.fitnessLevel)}**, lokasi/alat **${getWorkoutEnvironmentLabel(profile.workoutEnvironment)}**, durasi ideal **${profile.preferredDurationMin} menit**, dan status tidur (${summary.sleepHours > 0 ? `${summary.sleepHours} jam` : "belum dicatat"}):
  - Jika tidur < 6 jam: WAJIB utamakan MOBILITY atau CARDIO intensitas ringan demi pemulihan.
  - Jika pengalaman BEGINNER: utamakan gerakan low-impact progresif yang ramah pemula.
  - Jika pengalaman INTERMEDIATE: latihan progresif menengah terukur sesuai alat.
  - Jika pengalaman ADVANCED: program hipertrofi/endurance terstruktur dengan volume dan intensitas jelas sesuai alat.
- ATURAN KETAT: Untuk kategori CARDIO atau MOBILITY, isi sets, reps, dan weightKg dengan null.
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
