import { prisma } from "@/lib/prisma";
import {
  dateKeyToUtcDate,
  formatIndonesianDate,
  getCurrentWibTimeInfo,
  getTodayDateKey,
  normalizeDateKey,
  shiftDateKey,
  utcDateToDateKey,
} from "@/lib/date";
import {
  ActivityLevelType,
  calculateNutritionTargets,
  computeDailyProgress,
  DailyProgressSummary,
  FitnessGoalType,
  FitnessLevelType,
  GenderType,
  getActivityLabel,
  getFitnessLevelLabel,
  getGoalLabel,
  getMealTypeLabel,
  getWorkoutCategoryLabel,
  getWorkoutEnvironmentLabel,
  MealTypeValue,
  normalizeFitnessLevel,
  normalizeWorkoutEnvironment,
  parseHabitTags,
  QUICK_CARDIO_PRESETS,
  QUICK_WORKOUT_PRESETS,
  WorkoutCategoryValue,
  WorkoutEnvironmentType,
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
  fitnessLevel: FitnessLevelType;
  workoutEnvironment: WorkoutEnvironmentType;
  preferredDurationMin: number;
  habitTags: string;
  dietaryNotes: string;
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

export interface SerializedWeightLog {
  id: string;
  date: string;
  weightKg: number;
  note: string | null;
  createdAt: string;
}

export interface FitnessContextSnapshot {
  dateKey: string;
  formattedDate: string;
  profile: SerializedProfile;
  dailyLog: SerializedDailyLog;
  summary: DailyProgressSummary;
  weightLogs: SerializedWeightLog[];
  streakDays: number;
  yesterdayMealCount: number;
  yesterdayWorkoutCount: number;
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
    fitnessLevel: "BEGINNER",
    workoutEnvironment: "HOME_NO_EQUIPMENT",
    preferredDurationMin: 30,
    habitTags: "",
    dietaryNotes: "",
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

function computeConsecutiveStreak(
  activeDateKeys: Set<string>,
  anchorDateKey: string
): number {
  let cursor = activeDateKeys.has(anchorDateKey)
    ? anchorDateKey
    : shiftDateKey(anchorDateKey, -1);

  let streak = 0;
  while (activeDateKeys.has(cursor) && streak < 365) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export async function getFitnessSnapshot(
  rawDateKey?: string | null
): Promise<FitnessContextSnapshot> {
  const dateKey = normalizeDateKey(rawDateKey);
  const formattedDate = formatIndonesianDate(dateKey);
  const utcDate = dateKeyToUtcDate(dateKey);
  const yesterdayUtcDate = dateKeyToUtcDate(shiftDateKey(dateKey, -1));
  const todayKey = getTodayDateKey();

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
            fitnessLevel: fallback.fitnessLevel,
            workoutEnvironment: fallback.workoutEnvironment,
            preferredDurationMin: fallback.preferredDurationMin,
            habitTags: fallback.habitTags,
            dietaryNotes: fallback.dietaryNotes,
            dailyCalories: fallback.dailyCalories,
            proteinGrams: fallback.proteinGrams,
            carbsGrams: fallback.carbsGrams,
            fatGrams: fallback.fatGrams,
          };
        })(),
      }));

    const [logRecord, yesterdayLog, recentWeightRecords, recentDailyLogs] =
      await Promise.all([
        prisma.dailyLog.findUnique({
          where: { date: utcDate },
          include: {
            meals: { orderBy: { createdAt: "desc" } },
            workouts: { orderBy: { createdAt: "desc" } },
          },
        }),
        prisma.dailyLog.findUnique({
          where: { date: yesterdayUtcDate },
          include: {
            _count: {
              select: { meals: true, workouts: true },
            },
          },
        }),
        prisma.weightLog
          .findMany({
            orderBy: { date: "desc" },
            take: 14,
          })
          .catch(() => []),
        prisma.dailyLog.findMany({
          orderBy: { date: "desc" },
          take: 45,
          select: {
            date: true,
            waterMl: true,
            sleepHours: true,
            _count: {
              select: { meals: true, workouts: true },
            },
          },
        }),
      ]);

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
      fitnessLevel: normalizeFitnessLevel(profileRecord.fitnessLevel),
      workoutEnvironment: normalizeWorkoutEnvironment(
        profileRecord.workoutEnvironment
      ),
      preferredDurationMin: profileRecord.preferredDurationMin || 30,
      habitTags: profileRecord.habitTags ?? "",
      dietaryNotes: profileRecord.dietaryNotes ?? "",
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

    const weightLogs: SerializedWeightLog[] = [...recentWeightRecords]
      .reverse()
      .map((item) => ({
        id: item.id,
        date: item.date,
        weightKg: item.weightKg,
        note: item.note,
        createdAt: item.createdAt.toISOString(),
      }));

    const activeDateKeys = new Set<string>();
    for (const row of recentDailyLogs) {
      const hasActivity =
        row.waterMl > 0 ||
        row.sleepHours > 0 ||
        row._count.meals > 0 ||
        row._count.workouts > 0;
      if (hasActivity) {
        activeDateKeys.add(utcDateToDateKey(row.date));
      }
    }

    const streakDays = computeConsecutiveStreak(activeDateKeys, todayKey);
    const summary = computeDailyProgress(profile, dailyLog);

    return {
      dateKey,
      formattedDate,
      profile,
      dailyLog,
      summary,
      weightLogs,
      streakDays,
      yesterdayMealCount: yesterdayLog?._count.meals ?? 0,
      yesterdayWorkoutCount: yesterdayLog?._count.workouts ?? 0,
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
      weightLogs: [],
      streakDays: 0,
      yesterdayMealCount: 0,
      yesterdayWorkoutCount: 0,
      dbConnected: false,
      dbError:
        "Koneksi ke database PostgreSQL belum aktif. Pastikan DATABASE_URL dan DIRECT_URL di file .env sudah diisi, lalu jalankan `npx prisma db push`.",
      hasCustomProfile: false,
    };
  }
}

function buildWeightTrendSummary(weightLogs: SerializedWeightLog[]): string {
  const last7 = weightLogs.slice(-7);
  if (last7.length === 0) {
    return "- Belum ada riwayat pencatatan berat badan harian.";
  }

  const list = last7.map((w) => `${w.date}: ${w.weightKg} kg`).join(" → ");
  if (last7.length === 1) {
    return `- Catatan terakhir: ${list}`;
  }

  const first = last7[0];
  const latest = last7[last7.length - 1];
  const delta = Number((latest.weightKg - first.weightKg).toFixed(1));
  const trendLabel =
    delta < 0
      ? `turun ${Math.abs(delta)} kg`
      : delta > 0
        ? `naik +${delta} kg`
        : "stabil (0 kg)";

  return `- Riwayat 7 catatan terakhir: ${list}\n- Tren perubahan: ${trendLabel} (${first.weightKg} kg → ${latest.weightKg} kg)`;
}

/**
 * Menyusun konteks real-time profil, kebiasaan, tren berat, waktu lokal, & log hari ini
 * untuk disuntikkan ke system prompt Gemini AI Coach.
 */
export function buildCoachSystemPrompt(snapshot: FitnessContextSnapshot): string {
  const {
    profile,
    dailyLog,
    summary,
    weightLogs,
    streakDays,
    formattedDate,
    dbConnected,
  } = snapshot;
  const { formattedTime, timeOfDay } = getCurrentWibTimeInfo();
  const parsedHabits = parseHabitTags(profile.habitTags);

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

  const levelGuidance =
    profile.fitnessLevel === "BEGINNER"
      ? "Pengguna adalah PEMULA / JARANG OLAHRAGA: WAJIB berikan rutinitas low-impact, ramah sendi, bertahap, mudah diikuti tanpa gerakan ekstrem, sesuai lokasi/alat dan batas durasi."
      : profile.fitnessLevel === "INTERMEDIATE"
        ? "Pengguna berlatih RUTIN 2–3x/minggu: Berikan latihan progresif intensitas menengah dengan struktur jelas sesuai lokasi/alat dan batas durasi."
        : "Pengguna AKTIF 4x+/minggu (Berpengalaman): Berikan program hipertrofi atau endurance terstruktur dengan volume, set/repetisi, atau zona intensitas yang menantang sesuai lokasi/alat dan batas durasi.";

  return `Kamu adalah **AI Fit Coach**, pelatih kebugaran, ahli nutrisi olahraga, dan konsultan gaya hidup sehat yang berbicara secara eksklusif dalam **Bahasa Indonesia** yang ramah, suportif, tegas berbasis data, dan mudah dipahami.

### ATURAN WAJIB:
1. Selalu jawab dalam **Bahasa Indonesia** yang natural, ringkas, terstruktur, dan aplikatif untuk keseharian di Indonesia.
2. Semua saran WAJIB merujuk langsung ke data aktual pengguna hari ini di bawah ini — JANGAN mengarang angka.
3. **Skala Intensitas Latihan Secara Ketat:**
   - ${levelGuidance}
   - WAJIB sesuaikan rekomendasi latihan dengan lokasi & alat pengguna (**${getWorkoutEnvironmentLabel(profile.workoutEnvironment)}**) dan batas durasi preferensi (**${profile.preferredDurationMin} menit**).
4. **Hargai Kebiasaan & Pantangan Makanan:**
   - Pertimbangkan kebiasaan harian pengguna (misal jika ada *"Menu hemat / anak kos"* utamakan lauk terjangkau seperti telur, tempe, tahu, dada ayam, oat; jika *"Banyak duduk saat kerja"* selipkan peregangan punggung/pinggul; jika *"Suka minuman manis/ngopi"* tawarkan alternatif rendah gula; jika *"Jarang makan sayur"* masukkan sayur simpel).
   - WAJIB patuhi catatan alergi & preferensi makanan pengguna bila ada — JANGAN pernah merekomendasikan bahan yang memicu alergi atau dihindari pengguna.
5. **Kontekstual Terhadap Waktu Lokal:** Saat ini adalah **${timeOfDay} (${formattedTime})**. Sesuaikan rekomendasi waktu makan (misal pagi → sarapan/makan siang, sore/malam → makan malam/camilan sehat) dan saran latihan/tidur dengan waktu hari ini.
6. Perhatikan keseimbangan tidur & pemulihan: jika tidur < 6 jam, hindari mendorong latihan berat/PR dan prioritaskan pemulihan aktif.
7. Jangan mendiagnosis penyakit medis; sarankan konsultasi dokter jika pengguna mengeluhkan cedera atau gejala medis berat.

### DATA AKTUAL PENGGUNA (${formattedDate} • ${timeOfDay}, ${formattedTime})
${!dbConnected ? "Catatan: Database belum tersambung, menggunakan profil awal sementara.\n" : ""}
**1. Profil, Pengalaman & Preferensi**
- Nama: ${profile.name}
- Jenis Kelamin & Usia: ${profile.gender === "MALE" ? "Laki-laki" : "Perempuan"}, ${profile.age} tahun
- Tinggi / Berat Saat Ini / Target Berat: ${profile.heightCm} cm / ${profile.weightKg} kg / ${profile.targetWeightKg} kg
- Tingkat Aktivitas: ${getActivityLabel(profile.activityLevel)}
- Tujuan Utama: ${getGoalLabel(profile.goal)}
- Pengalaman Olahraga: ${getFitnessLevelLabel(profile.fitnessLevel)} (${profile.fitnessLevel})
- Lokasi & Alat Latihan: ${getWorkoutEnvironmentLabel(profile.workoutEnvironment)} (${profile.workoutEnvironment})
- Durasi Latihan Ideal: ${profile.preferredDurationMin} menit
- Kebiasaan Harian: ${parsedHabits.length > 0 ? parsedHabits.join(", ") : "Belum diatur"}
- Catatan Alergi & Preferensi Makanan: ${profile.dietaryNotes.trim() ? profile.dietaryNotes.trim() : "Tidak ada pantangan khusus"}
- Target Harian: ${profile.dailyCalories} kkal | Protein ${profile.proteinGrams}g | Karbohidrat ${profile.carbsGrams}g | Lemak ${profile.fatGrams}g
- Streak Aktif: ${streakDays} hari berturut-turut

**2. Tren Berat Badan (7 Hari Terakhir)**
${buildWeightTrendSummary(weightLogs)}

**3. Progres Nutrisi Hari Ini**
- Kalori Masuk: ${summary.consumedCalories} / ${profile.dailyCalories} kkal (${calorieStatusText})
- Protein: ${summary.consumedProtein}g / ${profile.proteinGrams}g (Sisa: ${summary.remainingProtein}g)
- Karbohidrat: ${summary.consumedCarbs}g / ${profile.carbsGrams}g (Sisa: ${summary.remainingCarbs}g)
- Lemak: ${summary.consumedFat}g / ${profile.fatGrams}g (Sisa: ${summary.remainingFat}g)
- Kalori Terbakar dari Latihan: ${summary.caloriesBurned} kkal (${summary.totalWorkoutMinutes} menit total)
- Kalori Bersih (Masuk - Terbakar): ${summary.netCalories} kkal

**4. Hidrasi & Pemulihan Tidur**
- Asupan Air: ${summary.waterMl} ml / ${summary.waterTargetMl} ml (${summary.waterProgressPct}%)
- Durasi Tidur: ${summary.sleepHours > 0 ? `${summary.sleepHours} jam` : "Belum dicatat"} — Status: ${summary.sleepRecovery.label} (${summary.sleepRecovery.summary})
- Catatan Harian Pengguna: ${dailyLog.notes?.trim() ? dailyLog.notes.trim() : "Tidak ada catatan"}

**5. Daftar Makanan Hari Ini**
${mealsSection}

**6. Daftar Latihan Hari Ini**
${workoutsSection}`;
}
