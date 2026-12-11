import { generateObject } from "ai";
import { NextResponse } from "next/server";
import { getGeminiApiKey, getGeminiModel } from "@/lib/ai";
import { getCurrentWibTimeInfo } from "@/lib/date";
import { buildCoachSystemPrompt, getFitnessSnapshot } from "@/lib/fitness-data";
import { getGoalLabel } from "@/lib/nutrition";
import {
  smartMealSuggestionSchema,
  smartWorkoutSuggestionSchema,
} from "@/lib/plan-schema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    if (!getGeminiApiKey()) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY belum dikonfigurasi di environment (.env). Tambahkan kunci API Gemini untuk menggunakan Saran Pintar AI.",
        },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      type?: "meal" | "workout";
      dateKey?: string;
    };

    const suggestionType = body.type === "workout" ? "workout" : "meal";
    const snapshot = await getFitnessSnapshot(body.dateKey);
    const { profile, dailyLog, summary } = snapshot;
    const { formattedTime, defaultMealType } = getCurrentWibTimeInfo();

    const baseContext = buildCoachSystemPrompt(snapshot);

    if (suggestionType === "meal") {
      const mealSystemPrompt = `${baseContext}

### TUGAS KHUSUS — SARAN MAKAN BERIKUTNYA:
Berikan 1 sampai 2 rekomendasi makanan khas Indonesia yang SPESIFIK, enak, dan mudah ditemukan untuk makan berikutnya hari ini (waktu saat ini: ${formattedTime}, waktu makan bawaan: ${defaultMealType}).
- Pertimbangkan sisa kalori (${summary.remainingCalories} kkal), sisa protein (${summary.remainingProtein}g), sisa karbohidrat (${summary.remainingCarbs}g), sisa lemak (${summary.remainingFat}g), serta kalori terbakar dari latihan hari ini (${summary.caloriesBurned} kkal).
- Jika pengguna baru selesai latihan kardio/beban, soroti kebutuhan pemulihan protein & elektrolit/karbohidrat secara spesifik di \`headline\` dan \`reasoning\`.
- Jika sisa kalori sudah tipis atau terlampaui, sarankan opsi tinggi protein rendah kalori atau camilan pemulihan ringan.
- Semua teks wajib dalam Bahasa Indonesia natural.`;

      const { object } = await generateObject({
        model: getGeminiModel(),
        schema: smartMealSuggestionSchema,
        system: mealSystemPrompt,
        prompt: `Berikan 1-2 saran makan berikutnya yang paling cocok berdasarkan aktivitas, latihan yang sudah dicatat, dan sisa kalori/makro saya hari ini.`,
        temperature: 0.65,
      });

      return NextResponse.json({
        type: "meal",
        dateKey: snapshot.dateKey,
        data: object,
      });
    }

    const completedWorkoutsText =
      dailyLog.workouts.length > 0
        ? dailyLog.workouts
            .map(
              (w) =>
                `${w.exerciseName} (${w.category}, ${w.durationMinutes ?? 0} menit, ${w.caloriesBurned} kkal)`
            )
            .join("; ")
        : "belum ada latihan hari ini";

    const workoutSystemPrompt = `${baseContext}

### TUGAS KHUSUS — SARAN OLAHRAGA HARI INI:
Berikan 1 sampai 2 rekomendasi latihan yang paling tepat untuk kondisi pengguna hari ini.
- Pertimbangkan latihan yang SUDAH dilakukan hari ini: ${completedWorkoutsText}. Jika pengguna sudah melakukan kardio cukup lama (misal bersepeda/lari), sarankan sesi pelengkap yang cerdas (seperti mobilitas/stretching pemulihan, core ringan, atau latihan kekuatan ringan tanpa overtraining).
- Pertimbangkan durasi tidur (${summary.sleepHours > 0 ? `${summary.sleepHours} jam — ${summary.sleepRecovery.label}` : "belum dicatat"}) dan tujuan utama (${getGoalLabel(profile.goal)}).
- Hitung estimasi \`caloriesBurned\` berdasarkan berat badan pengguna (${profile.weightKg} kg).
- ATURAN KETAT: Jika kategori adalah \`CARDIO\` atau \`MOBILITY\`, isi \`sets\`, \`reps\`, dan \`weightKg\` dengan \`null\`.
- Semua teks wajib dalam Bahasa Indonesia natural.`;

    const { object } = await generateObject({
      model: getGeminiModel(),
      schema: smartWorkoutSuggestionSchema,
      system: workoutSystemPrompt,
      prompt: `Berikan 1-2 saran olahraga yang paling bijak untuk hari ini dengan mempertimbangkan latihan yang sudah saya lakukan, tidur, dan target ${getGoalLabel(profile.goal)}.`,
      temperature: 0.65,
    });

    // Pastikan aturan konsistensi field non-strength tetap terjaga
    const normalizedWorkouts = object.suggestions.map((w) =>
      w.category === "STRENGTH"
        ? w
        : {
            ...w,
            sets: null,
            reps: null,
            weightKg: null,
          }
    );

    return NextResponse.json({
      type: "workout",
      dateKey: snapshot.dateKey,
      data: {
        ...object,
        suggestions: normalizedWorkouts,
      },
    });
  } catch (error) {
    console.error("[POST /api/smart-suggestion] Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal mengambil saran pintar AI. Silakan coba lagi.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
