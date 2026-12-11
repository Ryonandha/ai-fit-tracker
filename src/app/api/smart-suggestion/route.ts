import { generateObject } from "ai";
import { NextResponse } from "next/server";
import { getGeminiApiKey, getGeminiModel } from "@/lib/ai";
import { getCurrentWibTimeInfo } from "@/lib/date";
import { buildCoachSystemPrompt, getFitnessSnapshot } from "@/lib/fitness-data";
import {
  CurrentConditionType,
  getFitnessLevelLabel,
  getGoalLabel,
  getWorkoutEnvironmentLabel,
} from "@/lib/nutrition";
import {
  smartMealSuggestionSchema,
  smartWorkoutSuggestionSchema,
} from "@/lib/plan-schema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function normalizeCondition(value?: string): CurrentConditionType {
  if (value === "TIRED" || value === "SHORT_TIME") return value;
  return "FIT";
}

function getConditionInstruction(
  condition: CurrentConditionType,
  preferredDurationMin: number
): { label: string; mealRule: string; workoutRule: string } {
  if (condition === "TIRED") {
    return {
      label: "Agak Lelah / Kurang Tidur",
      mealRule:
        "Pengguna sedang agak lelah / kurang tidur: utamakan menu mudah cerna, kaya protein + karbohidrat kompleks yang stabil, minim gula berlebih, dan ingatkan hidrasi.",
      workoutRule:
        "KONDISI SAAT INI = AGAK LELAH / KURANG TIDUR: WAJIB turunkan intensitas ke MOBILITY, peregangan pemulihan, atau CARDIO intensitas sangat ringan (maks 15–25 menit). JANGAN sarankan HIIT berat atau angkat beban maksimal.",
    };
  }
  if (condition === "SHORT_TIME") {
    return {
      label: "Waktu Mepet 15 Menit",
      mealRule:
        "Pengguna sedang waktu mepet: WAJIB sarankan menu super praktis/cepat saji sehat (bisa dibeli di warteg/minimarket atau disiapkan < 10 menit).",
      workoutRule:
        "KONDISI SAAT INI = WAKTU MEPET 15 MENIT: WAJIB batasi total durasi latihan MAKSIMAL 15 MENIT (efisien, langsung inti, sesuai alat pengguna).",
    };
  }
  return {
    label: "Fit & Bertenaga",
    mealRule:
      "Pengguna merasa fit & bertenaga: susun menu seimbang sesuai target kalori, protein, kebiasaan, dan waktu lokal saat ini.",
    workoutRule: `KONDISI SAAT INI = FIT & BERTENAGA: Sesuaikan intensitas dengan pengalaman (${preferredDurationMin} menit ideal) dan lokasi/alat pengguna.`,
  };
}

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
      currentCondition?: CurrentConditionType;
    };

    const suggestionType = body.type === "workout" ? "workout" : "meal";
    const condition = normalizeCondition(body.currentCondition);
    const snapshot = await getFitnessSnapshot(body.dateKey);
    const { profile, dailyLog, summary } = snapshot;
    const { formattedTime, timeOfDay, defaultMealType } =
      getCurrentWibTimeInfo();

    const baseContext = buildCoachSystemPrompt(snapshot);
    const conditionRule = getConditionInstruction(
      condition,
      profile.preferredDurationMin
    );

    if (suggestionType === "meal") {
      const mealSystemPrompt = `${baseContext}

### TUGAS KHUSUS — SARAN MAKAN BERIKUTNYA (${timeOfDay}, ${formattedTime}):
- Kondisi pengguna saat ini: **${conditionRule.label}**. ${conditionRule.mealRule}
- Berikan 1 sampai 2 rekomendasi makanan khas Indonesia yang SPESIFIK, enak, dan realistis untuk waktu **${timeOfDay}** (waktu makan bawaan: ${defaultMealType}).
- Pertimbangkan sisa kalori (${summary.remainingCalories} kkal), sisa protein (${summary.remainingProtein}g), sisa karbohidrat (${summary.remainingCarbs}g), sisa lemak (${summary.remainingFat}g), kalori terbakar hari ini (${summary.caloriesBurned} kkal), tren berat badan 7 hari terakhir, kebiasaan harian (${profile.habitTags || "standar"}), dan WAJIB patuhi alergi/pantangan (${profile.dietaryNotes || "tidak ada"}).
- Jika pengguna baru selesai latihan, soroti kebutuhan pemulihan protein & karbohidrat secara spesifik di \`headline\` dan \`reasoning\`.
- Jika sisa kalori sudah tipis atau terlampaui, sarankan opsi tinggi protein rendah kalori atau camilan pemulihan ringan.
- Semua teks wajib dalam Bahasa Indonesia natural.`;

      const { object } = await generateObject({
        model: getGeminiModel(),
        schema: smartMealSuggestionSchema,
        system: mealSystemPrompt,
        prompt: `Sekarang ${timeOfDay} (${formattedTime}) dan kondisi saya "${conditionRule.label}". Berikan 1-2 saran makan berikutnya yang paling cocok berdasarkan aktivitas, kebiasaan, tren berat, dan sisa makro saya hari ini.`,
        temperature: 0.65,
      });

      return NextResponse.json({
        type: "meal",
        dateKey: snapshot.dateKey,
        condition,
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

    const maxAllowedDuration =
      condition === "SHORT_TIME" ? 15 : profile.preferredDurationMin;

    const workoutSystemPrompt = `${baseContext}

### TUGAS KHUSUS — SARAN OLAHRAGA HARI INI (${timeOfDay}, ${formattedTime}):
- Kondisi pengguna saat ini: **${conditionRule.label}**. ${conditionRule.workoutRule}
- Pengalaman Olahraga: **${getFitnessLevelLabel(profile.fitnessLevel)}** (${profile.fitnessLevel}).
- Lokasi & Alat Tersedia: **${getWorkoutEnvironmentLabel(profile.workoutEnvironment)}** (${profile.workoutEnvironment}).
- Batas Durasi Target: sekitar **${maxAllowedDuration} menit**${condition === "SHORT_TIME" ? " (WAJIB <= 15 menit!)" : ""}.
- Pertimbangkan latihan yang SUDAH dilakukan hari ini: ${completedWorkoutsText}. Jika sudah kardio/latihan sebelumnya, sarankan pelengkap cerdas tanpa overtraining.
- Pertimbangkan durasi tidur (${summary.sleepHours > 0 ? `${summary.sleepHours} jam — ${summary.sleepRecovery.label}` : "belum dicatat"}), waktu hari ini (${timeOfDay}: jika sudah malam hindari stimulus terlalu ekstrem dekat jam tidur), dan tujuan (${getGoalLabel(profile.goal)}).
- Hitung estimasi \`caloriesBurned\` berdasarkan berat badan pengguna (${profile.weightKg} kg).
- ATURAN KETAT: Jika kategori adalah \`CARDIO\` atau \`MOBILITY\`, isi \`sets\`, \`reps\`, dan \`weightKg\` dengan \`null\`.
- Semua teks wajib dalam Bahasa Indonesia natural.`;

    const { object } = await generateObject({
      model: getGeminiModel(),
      schema: smartWorkoutSuggestionSchema,
      system: workoutSystemPrompt,
      prompt: `Sekarang ${timeOfDay} (${formattedTime}) dan kondisi saya "${conditionRule.label}". Berikan 1-2 saran olahraga yang paling bijak sesuai level ${getFitnessLevelLabel(profile.fitnessLevel)}, lokasi ${getWorkoutEnvironmentLabel(profile.workoutEnvironment)}, durasi ±${maxAllowedDuration} menit, tidur, dan target ${getGoalLabel(profile.goal)}.`,
      temperature: 0.65,
    });

    const normalizedWorkouts = object.suggestions.map((w) => {
      const clampedDuration =
        condition === "SHORT_TIME"
          ? Math.min(15, Math.max(5, Math.round(w.durationMinutes)))
          : Math.max(5, Math.round(w.durationMinutes));
      return w.category === "STRENGTH"
        ? {
            ...w,
            durationMinutes: clampedDuration,
          }
        : {
            ...w,
            durationMinutes: clampedDuration,
            sets: null,
            reps: null,
            weightKg: null,
          };
    });

    return NextResponse.json({
      type: "workout",
      dateKey: snapshot.dateKey,
      condition,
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
