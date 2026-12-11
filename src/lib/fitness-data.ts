import { prisma } from "@/lib/prisma";
import {
  dateKeyToUtcDate,
  formatIndonesianDate,
  normalizeDateKey,
  utcDateToDateKey,
} from "@/lib/date";
import {
  ActivityLevelType,
  calculateNutritionTargets,
  computeDailyProgress,
  DailyProgressSummary,
  FitnessGoalType,
  GenderType,
  getActivityLabel,
  getGoalLabel,
  getMealTypeLabel,
  getWorkoutCategoryLabel,
  MealTypeValue,
  QUICK_CARDIO_PRESETS,
  QUICK_WORKOUT_PRESETS,
  WorkoutCategoryValue,
} from "@/lib/nutrition";

export { QUICK_CARDIO_PRESETS, QUICK_WORKOUT_PRESETS };

export interface SerializedProfile {
  id: string;
  name: string;
  gender: GenderType;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevelType;
  goal: FitnessGoalType;
  dailyCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  updatedAt: string;
}

export interface SerializedMealEntry {
  id: string;
  dailyLogId: string;
  name: string;
  mealType: MealTypeValue;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  createdAt: string;
}

export interface SerializedWorkoutEntry {
  id: string;
  dailyLogId: string;
  exerciseName: string;
  category: WorkoutCategoryValue;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  durationMinutes: number | null;
  caloriesBurned: number;
  createdAt: string;
}

export interface SerializedDailyLog {
  id: string;
  date: string;
  waterMl: number;
  sleepHours: number;
  notes: string | null;
  meals: SerializedMealEntry[];
  workouts: SerializedWorkoutEntry[];
}

export interface FitnessContextSnapshot {
  dateKey: string;
  formattedDate: string;
  profile: SerializedProfile;
  dailyLog: SerializedDailyLog;
  summary: DailyProgressSummary;
  dbConnected: boolean;
  dbError: string | null;
  hasCustomProfile: boolean;
}

export function buildDefaultProfile(): SerializedProfile {
  const baseInput = {
    gender: "MALE" as GenderType,
    age: 26,
    heightCm: 172,
    weightKg: 72,
    activityLevel: "MODERATE" as ActivityLevelType,
    goal: "CUTTING" as FitnessGoalType,
  };
  const targets = calculateNutritionTargets(baseInput);

  return {
    id: "default-profile",
    name: "Pengguna AI Fit",
    gender: baseInput.gender,
    age: baseInput.age,
    heightCm: baseInput.heightCm,
    weightKg: baseInput.weightKg,
    targetWeightKg: 67,
    activityLevel: baseInput.activityLevel,
    goal: baseInput.goal,
    dailyCalories: targets.dailyCalories,
    proteinGrams: targets.proteinGrams,
    carbsGrams: targets.carbsGrams,
    fatGrams: targets.fatGrams,
    updatedAt: new Date().toISOString(),
  };
}

export function buildEmptyDailyLog(dateKey: string): SerializedDailyLog {
  return {
    id: `temp-${dateKey}`,
    date: dateKey,
    waterMl: 0,
    sleepHours: 0,
    notes: null,
    meals: [],
    workouts: [],
  };
}

export async function getOrCreateDailyLogRecord(dateKey: string) {
  const safeDateKey = normalizeDateKey(dateKey);
  const utcDate = dateKeyToUtcDate(safeDateKey);

  return prisma.dailyLog.upsert({
    where: { date: utcDate },
    update: {},
    create: {
      date: utcDate,
      waterMl: 0,
      sleepHours: 0,
    },
  });
}

export async function getFitnessSnapshot(
  rawDateKey?: string | null
): Promise<FitnessContextSnapshot> {
  const dateKey = normalizeDateKey(rawDateKey);
  const formattedDate = formatIndonesianDate(dateKey);
  const utcDate = dateKeyToUtcDate(dateKey);

  try {
    const existingProfile = await prisma.userProfile.findFirst({
      orderBy: { updatedAt: "desc" },
    });

    const profileRecord =
      existingProfile ??
      (await prisma.userProfile.create({
        data: (() => {
          const fallback = buildDefaultProfile();
          return {
            name: fallback.name,
            gender: fallback.gender,
            age: fallback.age,
            heightCm: fallback.heightCm,
            weightKg: fallback.weightKg,
            targetWeightKg: fallback.targetWeightKg,
            activityLevel: fallback.activityLevel,
            goal: fallback.goal,
            dailyCalories: fallback.dailyCalories,
            proteinGrams: fallback.proteinGrams,
            carbsGrams: fallback.carbsGrams,
            fatGrams: fallback.fatGrams,
          };
        })(),
      }));

    const logRecord = await prisma.dailyLog.findUnique({
      where: { date: utcDate },
      include: {
        meals: { orderBy: { createdAt: "desc" } },
        workouts: { orderBy: { createdAt: "desc" } },
      },
    });

    const profile: SerializedProfile = {
      id: profileRecord.id,
      name: profileRecord.name,
      gender: profileRecord.gender as GenderType,
      age: profileRecord.age,
      heightCm: profileRecord.heightCm,
      weightKg: profileRecord.weightKg,
      targetWeightKg: profileRecord.targetWeightKg,
      activityLevel: profileRecord.activityLevel as ActivityLevelType,
      goal: profileRecord.goal as FitnessGoalType,
      dailyCalories: profileRecord.dailyCalories,
      proteinGrams: profileRecord.proteinGrams,
      carbsGrams: profileRecord.carbsGrams,
      fatGrams: profileRecord.fatGrams,
      updatedAt: profileRecord.updatedAt.toISOString(),
    };

    const dailyLog: SerializedDailyLog = logRecord
      ? {
          id: logRecord.id,
          date: utcDateToDateKey(logRecord.date),
          waterMl: logRecord.waterMl,
          sleepHours: logRecord.sleepHours,
          notes: logRecord.notes,
          meals: logRecord.meals.map((meal) => ({
            id: meal.id,
            dailyLogId: meal.dailyLogId,
            name: meal.name,
            mealType: meal.mealType as MealTypeValue,
            calories: meal.calories,
            protein: meal.protein,
            carbs: meal.carbs,
            fat: meal.fat,
            createdAt: meal.createdAt.toISOString(),
          })),
          workouts: logRecord.workouts.map((workout) => ({
            id: workout.id,
            dailyLogId: workout.dailyLogId,
            exerciseName: workout.exerciseName,
            category: workout.category as WorkoutCategoryValue,
            sets: workout.sets,
            reps: workout.reps,
            weightKg: workout.weightKg,
            durationMinutes: workout.durationMinutes,
            caloriesBurned: workout.caloriesBurned,
            createdAt: workout.createdAt.toISOString(),
          })),
        }
      : buildEmptyDailyLog(dateKey);

    const summary = computeDailyProgress(profile, dailyLog);

    return {
      dateKey,
      formattedDate,
      profile,
      dailyLog,
      summary,
      dbConnected: true,
      dbError: null,
      hasCustomProfile: Boolean(existingProfile),
    };
  } catch (error) {
    console.error("[getFitnessSnapshot] Database error:", error);
    const fallbackProfile = buildDefaultProfile();
    const emptyLog = buildEmptyDailyLog(dateKey);
    const summary = computeDailyProgress(fallbackProfile, emptyLog);

    return {
      dateKey,
      formattedDate,
      profile: fallbackProfile,
      dailyLog: emptyLog,
      summary,
      dbConnected: false,
      dbError:
        "Koneksi ke database PostgreSQL belum aktif. Pastikan DATABASE_URL dan DIRECT_URL di file .env sudah diisi, lalu jalankan `npx prisma db push`.",
      hasCustomProfile: false,
    };
  }
}

/**
 * Menyusun konteks real-time profil & log hari ini untuk disuntikkan ke system prompt Gemini AI Coach.
 */
export function buildCoachSystemPrompt(snapshot: FitnessContextSnapshot): string {
  const { profile, dailyLog, summary, formattedDate, dbConnected } = snapshot;

  const mealsSection =
    dailyLog.meals.length > 0
      ? dailyLog.meals
          .map(
            (m, i) =>
              `${i + 1}. [${getMealTypeLabel(m.mealType)}] ${m.name} — ${m.calories} kkal (P: ${m.protein}g, K: ${m.carbs}g, L: ${m.fat}g)`
          )
          .join("\n")
      : "- Belum ada makanan yang dicatat hari ini.";

  const workoutsSection =
    dailyLog.workouts.length > 0
      ? dailyLog.workouts
          .map((w, i) => {
            const setRep =
              w.sets && w.reps
                ? `${w.sets} set × ${w.reps} rep${w.weightKg ? ` @ ${w.weightKg} kg` : ""}`
                : "";
            const duration = w.durationMinutes ? `${w.durationMinutes} menit` : "";
            const detail = [setRep, duration].filter(Boolean).join(", ");
            return `${i + 1}. [${getWorkoutCategoryLabel(w.category)}] ${w.exerciseName}${detail ? ` (${detail})` : ""} — ${w.caloriesBurned} kkal terbakar`;
          })
          .join("\n")
      : "- Belum ada latihan yang dicatat hari ini.";

  const calorieStatusText =
    summary.remainingCalories >= 0
      ? `Sisa ${summary.remainingCalories} kkal lagi untuk mencapai target`
      : `Melebihi target sebesar ${Math.abs(summary.remainingCalories)} kkal`;

  return `Kamu adalah **AI Fit Coach**, pelatih kebugaran, ahli nutrisi olahraga, dan konsultan gaya hidup sehat yang berbicara secara eksklusif dalam **Bahasa Indonesia** yang ramah, suportif, tegas berbasis data, dan mudah dipahami.

### ATURAN WAJIB:
1. Selalu jawab dalam **Bahasa Indonesia** yang natural, ringkas, terstruktur (gunakan poin bila membantu), dan aplikatif untuk keseharian di Indonesia (contoh bahan pangan lokal: dada ayam, tempe, tahu, telur, ikan kembung, nasi merah/putih, oat, sayur lokal).
2. Semua saran WAJIB merujuk langsung ke data aktual pengguna hari ini di bawah ini — JANGAN mengarang angka yang tidak ada di data.
3. Perhatikan keseimbangan antara nutrisi, latihan, hidrasi, dan kualitas tidur. Jika tidur pengguna < 6 jam, ingatkan pentingnya pemulihan dan hindari mendorong latihan ekstrem/PR berat.
4. Jika pengguna bertanya tentang rekomendasi makan, hitung agar cocok dengan sisa kalori dan sisa protein/karbohidrat/lemak hari ini.
5. Jangan pernah mendiagnosis penyakit medis; sarankan konsultasi dokter jika pengguna mengeluhkan cedera serius atau gejala medis berat.

### DATA AKTUAL PENGGUNA (${formattedDate})
${!dbConnected ? "Catatan: Database belum tersambung, menggunakan profil awal sementara.\n" : ""}
**1. Profil & Target Harian**
- Nama: ${profile.name}
- Jenis Kelamin & Usia: ${profile.gender === "MALE" ? "Laki-laki" : "Perempuan"}, ${profile.age} tahun
- Tinggi / Berat Saat Ini / Target Berat: ${profile.heightCm} cm / ${profile.weightKg} kg / ${profile.targetWeightKg} kg
- Tingkat Aktivitas: ${getActivityLabel(profile.activityLevel)}
- Tujuan Utama: ${getGoalLabel(profile.goal)}
- Target Harian: ${profile.dailyCalories} kkal | Protein ${profile.proteinGrams}g | Karbohidrat ${profile.carbsGrams}g | Lemak ${profile.fatGrams}g

**2. Progres Nutrisi Hari Ini**
- Kalori Masuk: ${summary.consumedCalories} / ${profile.dailyCalories} kkal (${calorieStatusText})
- Protein: ${summary.consumedProtein}g / ${profile.proteinGrams}g (Sisa: ${summary.remainingProtein}g)
- Karbohidrat: ${summary.consumedCarbs}g / ${profile.carbsGrams}g (Sisa: ${summary.remainingCarbs}g)
- Lemak: ${summary.consumedFat}g / ${profile.fatGrams}g (Sisa: ${summary.remainingFat}g)
- Kalori Terbakar dari Latihan: ${summary.caloriesBurned} kkal (${summary.totalWorkoutMinutes} menit total)
- Kalori Bersih (Masuk - Terbakar): ${summary.netCalories} kkal

**3. Hidrasi & Pemulihan Tidur**
- Asupan Air: ${summary.waterMl} ml / ${summary.waterTargetMl} ml (${summary.waterProgressPct}%)
- Durasi Tidur: ${summary.sleepHours > 0 ? `${summary.sleepHours} jam` : "Belum dicatat"} — Status: ${summary.sleepRecovery.label} (${summary.sleepRecovery.summary})
- Catatan Harian Pengguna: ${dailyLog.notes?.trim() ? dailyLog.notes.trim() : "Tidak ada catatan"}

**4. Daftar Makanan Hari Ini**
${mealsSection}

**5. Daftar Latihan Hari Ini**
${workoutsSection}`;
}
