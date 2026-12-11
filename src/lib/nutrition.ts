export type GenderType = "MALE" | "FEMALE";
export type ActivityLevelType = "SEDENTARY" | "LIGHT" | "MODERATE" | "ACTIVE";
export type FitnessGoalType = "CUTTING" | "BULKING" | "MAINTAIN";
export type FitnessLevelType = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
export type WorkoutEnvironmentType =
  | "HOME_NO_EQUIPMENT"
  | "HOME_MINIMAL"
  | "GYM"
  | "OUTDOOR";
export type CurrentConditionType = "FIT" | "TIRED" | "SHORT_TIME";
export type MealTypeValue =
  | "SARAPAN"
  | "MAKAN_SIANG"
  | "MAKAN_MALAM"
  | "CAMILAN";
export type WorkoutCategoryValue = "STRENGTH" | "CARDIO" | "MOBILITY";

export interface NutritionProfileInput {
  gender: GenderType;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevelType;
  goal: FitnessGoalType;
}

export interface NutritionTargetsResult {
  bmr: number;
  tdee: number;
  calorieAdjustment: number;
  dailyCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  waterTargetMl: number;
  bmi: number;
  bmiCategory: string;
  macroRatios: {
    proteinPct: number;
    carbsPct: number;
    fatPct: number;
  };
}

export interface DailyMealSnapshot {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface DailyWorkoutSnapshot {
  durationMinutes?: number | null;
  caloriesBurned: number;
}

export interface DailyProgressSummary {
  consumedCalories: number;
  consumedProtein: number;
  consumedCarbs: number;
  consumedFat: number;
  remainingCalories: number;
  remainingProtein: number;
  remainingCarbs: number;
  remainingFat: number;
  caloriesBurned: number;
  totalWorkoutMinutes: number;
  workoutCount: number;
  mealCount: number;
  netCalories: number;
  waterMl: number;
  waterTargetMl: number;
  waterProgressPct: number;
  sleepHours: number;
  sleepTargetHours: number;
  sleepRecovery: SleepRecoveryInfo;
  calorieProgressPct: number;
  proteinProgressPct: number;
  carbsProgressPct: number;
  fatProgressPct: number;
}

export interface SleepRecoveryInfo {
  level: "EMPTY" | "LOW" | "MODERATE" | "OPTIMAL" | "EXTENDED";
  label: string;
  badgeClass: string;
  summary: string;
}

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevelType, number> = {
  SEDENTARY: 1.2,
  LIGHT: 1.375,
  MODERATE: 1.55,
  ACTIVE: 1.725,
};

export const GOAL_CALORIE_ADJUSTMENTS: Record<FitnessGoalType, number> = {
  CUTTING: -400,
  BULKING: 350,
  MAINTAIN: 0,
};

/**
 * Proporsi makro berbasis tujuan kebugaran:
 * - CUTTING: Protein lebih tinggi (35%) untuk mempertahankan massa otot saat defisit kalori.
 * - BULKING: Karbohidrat lebih tinggi (50%) untuk energi latihan & sintesis otot saat surplus.
 * - MAINTAIN: Proporsi seimbang (30% P / 45% K / 25% L) untuk menjaga berat & performa.
 */
export const GOAL_MACRO_RATIOS: Record<
  FitnessGoalType,
  { protein: number; carbs: number; fat: number }
> = {
  CUTTING: { protein: 0.35, carbs: 0.4, fat: 0.25 },
  BULKING: { protein: 0.25, carbs: 0.5, fat: 0.25 },
  MAINTAIN: { protein: 0.3, carbs: 0.45, fat: 0.25 },
};

export const GENDER_OPTIONS: Array<{ value: GenderType; label: string }> = [
  { value: "MALE", label: "Laki-laki" },
  { value: "FEMALE", label: "Perempuan" },
];

export const ACTIVITY_LEVEL_OPTIONS: Array<{
  value: ActivityLevelType;
  label: string;
  description: string;
  multiplier: number;
}> = [
  {
    value: "SEDENTARY",
    label: "Sangat Ringan (Sedentary)",
    description: "Mayoritas duduk, jarang atau tidak berolahraga",
    multiplier: 1.2,
  },
  {
    value: "LIGHT",
    label: "Aktivitas Ringan",
    description: "Olahraga ringan 1–3 hari per minggu",
    multiplier: 1.375,
  },
  {
    value: "MODERATE",
    label: "Aktivitas Sedang",
    description: "Olahraga intensitas sedang 3–5 hari per minggu",
    multiplier: 1.55,
  },
  {
    value: "ACTIVE",
    label: "Aktivitas Tinggi",
    description: "Latihan berat atau pekerjaan fisik 6–7 hari per minggu",
    multiplier: 1.725,
  },
];

export const GOAL_OPTIONS: Array<{
  value: FitnessGoalType;
  label: string;
  shortLabel: string;
  adjustmentText: string;
  description: string;
}> = [
  {
    value: "CUTTING",
    label: "Cutting (Turun Lemak)",
    shortLabel: "Cutting",
    adjustmentText: "-400 kkal",
    description: "Defisit kalori terkontrol dengan protein tinggi untuk menjaga otot",
  },
  {
    value: "MAINTAIN",
    label: "Maintenance (Jaga Berat)",
    shortLabel: "Maintenance",
    adjustmentText: "0 kkal",
    description: "Asupan seimbang untuk mempertahankan komposisi tubuh & energi",
  },
  {
    value: "BULKING",
    label: "Bulking (Naik Massa Otot)",
    shortLabel: "Bulking",
    adjustmentText: "+350 kkal",
    description: "Surplus kalori bersih dengan karbohidrat tinggi untuk tenaga latihan",
  },
];

export const MEAL_TYPE_OPTIONS: Array<{
  value: MealTypeValue;
  label: string;
  timeHint: string;
}> = [
  { value: "SARAPAN", label: "Sarapan", timeHint: "Pagi" },
  { value: "MAKAN_SIANG", label: "Makan Siang", timeHint: "Siang" },
  { value: "MAKAN_MALAM", label: "Makan Malam", timeHint: "Malam" },
  { value: "CAMILAN", label: "Camilan", timeHint: "Selingan" },
];

export const WORKOUT_CATEGORY_OPTIONS: Array<{
  value: WorkoutCategoryValue;
  label: string;
  description: string;
}> = [
  {
    value: "STRENGTH",
    label: "Kekuatan (Strength)",
    description: "Angkat beban, kalistenik, hipertrofi",
  },
  {
    value: "CARDIO",
    label: "Kardio",
    description: "Lari, bersepeda, HIIT, jalan cepat",
  },
  {
    value: "MOBILITY",
    label: "Mobilitas & Pemulihan",
    description: "Stretching, yoga, core stability",
  },
];

export const QUICK_MEAL_PRESETS: Array<{
  name: string;
  mealType: MealTypeValue;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}> = [
  {
    name: "Dada Ayam Panggang (150g) + Nasi Putih (150g)",
    mealType: "MAKAN_SIANG",
    calories: 445,
    protein: 48,
    carbs: 44,
    fat: 6,
  },
  {
    name: "Oatmeal (60g) + 2 Telur Rebus + Pisang",
    mealType: "SARAPAN",
    calories: 470,
    protein: 22,
    carbs: 66,
    fat: 13,
  },
  {
    name: "Tempe Bacem/Panggang (100g) + Tumis Brokoli",
    mealType: "MAKAN_MALAM",
    calories: 255,
    protein: 21,
    carbs: 18,
    fat: 11,
  },
  {
    name: "Ikan Salmon / Kembung Bakar (150g) + Nasi Merah",
    mealType: "MAKAN_MALAM",
    calories: 490,
    protein: 38,
    carbs: 45,
    fat: 16,
  },
  {
    name: "Whey Protein Shake (1 Scoop) + Susu Rendah Lemak",
    mealType: "CAMILAN",
    calories: 210,
    protein: 30,
    carbs: 15,
    fat: 3,
  },
  {
    name: "Greek Yogurt + Kacang Almond (20g)",
    mealType: "CAMILAN",
    calories: 230,
    protein: 17,
    carbs: 12,
    fat: 13,
  },
];

export type CardioActivityKind = "RUNNING" | "CYCLING";

export interface QuickWorkoutPreset {
  exerciseName: string;
  label: string;
  category: WorkoutCategoryValue;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  distanceKm: number | null;
  cardioKind?: CardioActivityKind;
  durationMinutes: number;
  caloriesBurned: number;
}

/**
 * Menghitung estimasi kalori & durasi kardio berbasis jarak (km) dan berat badan (kg):
 * - Lari (~9–10 km/j): ~weightKg × distanceKm × 1.03 kkal, ~6.5 menit/km
 * - Bersepeda (~15–18 km/j): ~weightKg × distanceKm × 0.45 kkal, ~3.8 menit/km
 */
export function calculateCardioByDistance(params: {
  kind: CardioActivityKind;
  distanceKm: number;
  weightKg?: number | null;
  durationMinutes?: number | null;
}): {
  durationMinutes: number;
  caloriesBurned: number;
  suggestedName: string;
} {
  const safeWeight =
    params.weightKg && params.weightKg > 0 ? params.weightKg : 60;
  const safeDistance = Math.max(0.1, params.distanceKm);
  const formattedDistance = Number(safeDistance.toFixed(2))
    .toString()
    .replace(".", ",");

  if (params.kind === "RUNNING") {
    const estimatedDuration = Math.max(1, Math.round(safeDistance * 6.5));
    const finalDuration =
      params.durationMinutes && params.durationMinutes > 0
        ? Math.round(params.durationMinutes)
        : estimatedDuration;
    const caloriesBurned = Math.max(
      1,
      Math.round(safeWeight * safeDistance * 1.03)
    );
    return {
      durationMinutes: finalDuration,
      caloriesBurned,
      suggestedName: `Lari (${formattedDistance} km)`,
    };
  }

  const estimatedDuration = Math.max(1, Math.round(safeDistance * 3.8));
  const finalDuration =
    params.durationMinutes && params.durationMinutes > 0
      ? Math.round(params.durationMinutes)
      : estimatedDuration;
  const caloriesBurned = Math.max(
    1,
    Math.round(safeWeight * safeDistance * 0.45)
  );
  return {
    durationMinutes: finalDuration,
    caloriesBurned,
    suggestedName: `Bersepeda (${formattedDistance} km)`,
  };
}

export const QUICK_CARDIO_PRESETS: QuickWorkoutPreset[] = [
  {
    exerciseName: "Lari (3 km)",
    label: "Lari 3 km",
    category: "CARDIO",
    sets: null,
    reps: null,
    weightKg: null,
    distanceKm: 3,
    cardioKind: "RUNNING",
    durationMinutes: 20,
    caloriesBurned: 185,
  },
  {
    exerciseName: "Lari (5 km)",
    label: "Lari 5 km",
    category: "CARDIO",
    sets: null,
    reps: null,
    weightKg: null,
    distanceKm: 5,
    cardioKind: "RUNNING",
    durationMinutes: 33,
    caloriesBurned: 309,
  },
  {
    exerciseName: "Bersepeda (10 km)",
    label: "Bersepeda 10 km",
    category: "CARDIO",
    sets: null,
    reps: null,
    weightKg: null,
    distanceKm: 10,
    cardioKind: "CYCLING",
    durationMinutes: 38,
    caloriesBurned: 270,
  },
];

export const QUICK_WORKOUT_PRESETS: QuickWorkoutPreset[] = [
  ...QUICK_CARDIO_PRESETS,
  {
    exerciseName: "Bench Press / Push-Up Progresif",
    label: "Bench Press / Push-Up",
    category: "STRENGTH",
    sets: 4,
    reps: 10,
    weightKg: 40,
    distanceKm: null,
    durationMinutes: 20,
    caloriesBurned: 135,
  },
  {
    exerciseName: "Barbell / Goblet Squat",
    label: "Barbell / Goblet Squat",
    category: "STRENGTH",
    sets: 4,
    reps: 10,
    weightKg: 50,
    distanceKm: null,
    durationMinutes: 25,
    caloriesBurned: 180,
  },
  {
    exerciseName: "Full-Body Mobility & Stretching",
    label: "Mobility & Stretching",
    category: "MOBILITY",
    sets: null,
    reps: null,
    weightKg: null,
    distanceKm: null,
    durationMinutes: 20,
    caloriesBurned: 75,
  },
];

/**
 * Menghitung Basal Metabolic Rate (BMR) menggunakan persamaan Mifflin-St Jeor:
 * - Laki-laki: (10 × berat kg) + (6.25 × tinggi cm) - (5 × usia) + 5
 * - Perempuan: (10 × berat kg) + (6.25 × tinggi cm) - (5 × usia) - 161
 */
export function calculateBMR(
  input: Pick<NutritionProfileInput, "gender" | "age" | "heightCm" | "weightKg">
): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  const offset = input.gender === "MALE" ? 5 : -161;
  return Math.max(800, Math.round(base + offset));
}

/**
 * Menghitung Total Daily Energy Expenditure (TDEE) berdasarkan tingkat aktivitas.
 */
export function calculateTDEE(
  bmr: number,
  activityLevel: ActivityLevelType
): number {
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.55;
  return Math.round(bmr * multiplier);
}

export function calculateWaterTargetMl(weightKg: number): number {
  const raw = Math.round((weightKg * 35) / 100) * 100;
  return Math.min(4500, Math.max(2000, raw));
}

export function getBmiCategory(bmi: number): string {
  if (bmi < 18.5) return "Berat Badan Kurang";
  if (bmi < 23) return "Normal (Ideal Asia)";
  if (bmi < 25) return "Berlebih Ringan";
  if (bmi < 30) return "Kelebihan Berat Badan";
  return "Obesitas";
}

/**
 * Menghitung BMR, TDEE, target kalori harian, serta pembagian makro (Protein, Karbohidrat, Lemak).
 */
export function calculateNutritionTargets(
  input: NutritionProfileInput
): NutritionTargetsResult {
  const bmr = calculateBMR(input);
  const tdee = calculateTDEE(bmr, input.activityLevel);
  const calorieAdjustment = GOAL_CALORIE_ADJUSTMENTS[input.goal];
  const minSafeCalories = input.gender === "FEMALE" ? 1200 : 1400;
  const dailyCalories = Math.max(minSafeCalories, tdee + calorieAdjustment);

  const ratios = GOAL_MACRO_RATIOS[input.goal];
  const proteinGrams = Math.round((dailyCalories * ratios.protein) / 4);
  const carbsGrams = Math.round((dailyCalories * ratios.carbs) / 4);
  const fatGrams = Math.round((dailyCalories * ratios.fat) / 9);

  const heightMeters = Math.max(0.5, input.heightCm / 100);
  const bmi = Number((input.weightKg / (heightMeters * heightMeters)).toFixed(1));

  return {
    bmr,
    tdee,
    calorieAdjustment,
    dailyCalories,
    proteinGrams,
    carbsGrams,
    fatGrams,
    waterTargetMl: calculateWaterTargetMl(input.weightKg),
    bmi,
    bmiCategory: getBmiCategory(bmi),
    macroRatios: {
      proteinPct: Math.round(ratios.protein * 100),
      carbsPct: Math.round(ratios.carbs * 100),
      fatPct: Math.round(ratios.fat * 100),
    },
  };
}

export function getSleepRecoveryStatus(sleepHours: number): SleepRecoveryInfo {
  if (sleepHours <= 0) {
    return {
      level: "EMPTY",
      label: "Belum Dicatat",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
      summary: "Catat durasi tidurmu agar AI Coach dapat menyesuaikan intensitas latihan.",
    };
  }
  if (sleepHours < 6) {
    return {
      level: "LOW",
      label: "Kurang Tidur",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
      summary:
        "Pemulihan rendah. Prioritaskan latihan ringan/mobilitas, hidrasi cukup, dan tidur lebih awal malam ini.",
    };
  }
  if (sleepHours < 7) {
    return {
      level: "MODERATE",
      label: "Cukup Ringan",
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
      summary:
        "Pemulihan cukup untuk latihan intensitas sedang. Hindari kelelahan berlebih.",
    };
  }
  if (sleepHours <= 9) {
    return {
      level: "OPTIMAL",
      label: "Pemulihan Optimal",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      summary:
        "Kualitas durasi tidur ideal! Tubuh siap untuk sesi latihan optimal dan pembakaran maksimal.",
    };
  }
  return {
    level: "EXTENDED",
    label: "Istirahat Ekstra",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    summary:
      "Durasi tidur sangat panjang. Pastikan ritme tidur tetap konsisten dan mulai hari dengan peregangan aktif.",
  };
}

export function computeDailyProgress(
  profile: {
    weightKg: number;
    dailyCalories: number;
    proteinGrams: number;
    carbsGrams: number;
    fatGrams: number;
  },
  log: {
    waterMl: number;
    sleepHours: number;
    meals: DailyMealSnapshot[];
    workouts: DailyWorkoutSnapshot[];
  }
): DailyProgressSummary {
  const consumedCalories = log.meals.reduce((sum, m) => sum + m.calories, 0);
  const consumedProtein = Math.round(
    log.meals.reduce((sum, m) => sum + m.protein, 0)
  );
  const consumedCarbs = Math.round(
    log.meals.reduce((sum, m) => sum + m.carbs, 0)
  );
  const consumedFat = Math.round(log.meals.reduce((sum, m) => sum + m.fat, 0));

  const caloriesBurned = log.workouts.reduce(
    (sum, w) => sum + w.caloriesBurned,
    0
  );
  const totalWorkoutMinutes = log.workouts.reduce(
    (sum, w) => sum + (w.durationMinutes ?? 0),
    0
  );

  const waterTargetMl = calculateWaterTargetMl(profile.weightKg);
  const sleepTargetHours = 8;

  const pct = (current: number, target: number) =>
    target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;

  return {
    consumedCalories,
    consumedProtein,
    consumedCarbs,
    consumedFat,
    remainingCalories: profile.dailyCalories - consumedCalories,
    remainingProtein: profile.proteinGrams - consumedProtein,
    remainingCarbs: profile.carbsGrams - consumedCarbs,
    remainingFat: profile.fatGrams - consumedFat,
    caloriesBurned,
    totalWorkoutMinutes,
    workoutCount: log.workouts.length,
    mealCount: log.meals.length,
    netCalories: consumedCalories - caloriesBurned,
    waterMl: log.waterMl,
    waterTargetMl,
    waterProgressPct: pct(log.waterMl, waterTargetMl),
    sleepHours: log.sleepHours,
    sleepTargetHours,
    sleepRecovery: getSleepRecoveryStatus(log.sleepHours),
    calorieProgressPct: pct(consumedCalories, profile.dailyCalories),
    proteinProgressPct: pct(consumedProtein, profile.proteinGrams),
    carbsProgressPct: pct(consumedCarbs, profile.carbsGrams),
    fatProgressPct: pct(consumedFat, profile.fatGrams),
  };
}

export function getGoalLabel(goal: FitnessGoalType): string {
  return (
    GOAL_OPTIONS.find((item) => item.value === goal)?.label ?? "Maintenance"
  );
}

export function getGoalShortLabel(goal: FitnessGoalType): string {
  return (
    GOAL_OPTIONS.find((item) => item.value === goal)?.shortLabel ??
    "Maintenance"
  );
}

export function getActivityLabel(level: ActivityLevelType): string {
  return (
    ACTIVITY_LEVEL_OPTIONS.find((item) => item.value === level)?.label ??
    "Aktivitas Sedang"
  );
}

export function getMealTypeLabel(mealType: MealTypeValue): string {
  return (
    MEAL_TYPE_OPTIONS.find((item) => item.value === mealType)?.label ??
    "Makanan"
  );
}

export function getWorkoutCategoryLabel(
  category: WorkoutCategoryValue
): string {
  return (
    WORKOUT_CATEGORY_OPTIONS.find((item) => item.value === category)?.label ??
    "Latihan"
  );
}

export const FITNESS_LEVEL_OPTIONS: Array<{
  value: FitnessLevelType;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    value: "BEGINNER",
    label: "Jarang / Pemula",
    shortLabel: "Pemula",
    description:
      "Baru mulai atau jarang olahraga — latihan low-impact, aman untuk sendi & bertahap",
  },
  {
    value: "INTERMEDIATE",
    label: "Rutin 2–3x/minggu",
    shortLabel: "Menengah",
    description:
      "Sudah terbiasa olahraga teratur — intensitas sedang dan progres terukur",
  },
  {
    value: "ADVANCED",
    label: "Aktif 4x+/minggu",
    shortLabel: "Berpengalaman",
    description:
      "Berpengalaman latihan intens — siap program hipertrofi atau endurance terstruktur",
  },
];

export const WORKOUT_ENVIRONMENT_OPTIONS: Array<{
  value: WorkoutEnvironmentType;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    value: "HOME_NO_EQUIPMENT",
    label: "Di Rumah Tanpa Alat",
    shortLabel: "Rumah (Tanpa Alat)",
    description: "Gerakan berat badan sendiri (bodyweight), tanpa peralatan",
  },
  {
    value: "HOME_MINIMAL",
    label: "Alat Minimal",
    shortLabel: "Alat Minimal",
    description: "Dumbbell, resistance band, kettlebell, atau matras di rumah",
  },
  {
    value: "GYM",
    label: "Gym",
    shortLabel: "Gym",
    description: "Akses lengkap ke barbell, dumbbell, mesin beban, dan kabel",
  },
  {
    value: "OUTDOOR",
    label: "Outdoor Lari/Sepeda",
    shortLabel: "Outdoor",
    description: "Lari, jalan cepat, bersepeda, atau kalistenik di luar ruangan",
  },
];

export const PREFERRED_DURATION_OPTIONS = [15, 30, 45, 60] as const;

export const HABIT_TAG_OPTIONS = [
  "Banyak duduk saat kerja",
  "Sering begadang",
  "Suka minuman manis/ngopi",
  "Menu hemat / anak kos",
  "Jarang makan sayur",
] as const;

export const CURRENT_CONDITION_OPTIONS: Array<{
  value: CurrentConditionType;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    value: "FIT",
    label: "Fit & Bertenaga",
    shortLabel: "Fit",
    description: "Siap latihan sesuai level & target harian",
  },
  {
    value: "TIRED",
    label: "Agak Lelah / Kurang Tidur",
    shortLabel: "Agak Lelah / Kurang Tidur",
    description: "Fokus pemulihan ringan & nutrisi ramah energi",
  },
  {
    value: "SHORT_TIME",
    label: "Waktu Mepet 15 Menit",
    shortLabel: "Waktu Mepet 15 Menit",
    description: "Menu praktis & sesi latihan ringkas maks 15 menit",
  },
];

export function normalizeFitnessLevel(value?: string | null): FitnessLevelType {
  if (value === "INTERMEDIATE" || value === "ADVANCED") return value;
  return "BEGINNER";
}

export function normalizeWorkoutEnvironment(
  value?: string | null
): WorkoutEnvironmentType {
  if (
    value === "HOME_MINIMAL" ||
    value === "GYM" ||
    value === "OUTDOOR"
  ) {
    return value;
  }
  return "HOME_NO_EQUIPMENT";
}

export function parseHabitTags(habitTags?: string | null): string[] {
  if (!habitTags) return [];
  return habitTags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

export function serializeHabitTags(tags: string[]): string {
  const unique = Array.from(
    new Set(tags.map((tag) => tag.trim()).filter(Boolean))
  );
  return unique.join(",");
}

export function getFitnessLevelLabel(level: string): string {
  return (
    FITNESS_LEVEL_OPTIONS.find((item) => item.value === level)?.label ??
    "Jarang / Pemula"
  );
}

export function getWorkoutEnvironmentLabel(env: string): string {
  return (
    WORKOUT_ENVIRONMENT_OPTIONS.find((item) => item.value === env)?.label ??
    "Di Rumah Tanpa Alat"
  );
}

export interface DailyWellnessScore {
  totalScore: number;
  label: string;
  badgeClass: string;
  barClass: string;
  breakdown: {
    calories: number;
    protein: number;
    water: number;
    sleep: number;
  };
}

/**
 * Menghitung Skor Gaya Hidup Harian (0–100) dari 4 pilar (masing-masing maks 25 poin):
 * Kepatuhan Kalori, Progres Protein, Asupan Air, dan Durasi Tidur.
 */
export function calculateDailyWellnessScore(params: {
  consumedCalories: number;
  targetCalories: number;
  consumedProtein: number;
  targetProtein: number;
  waterMl: number;
  waterTargetMl: number;
  sleepHours: number;
}): DailyWellnessScore {
  // 1. Kepatuhan Kalori (0–25)
  let caloriesScore = 0;
  if (params.consumedCalories > 0 && params.targetCalories > 0) {
    const ratio = params.consumedCalories / params.targetCalories;
    if (ratio >= 0.85 && ratio <= 1.1) {
      caloriesScore = 25;
    } else if (ratio < 0.85) {
      caloriesScore = Math.max(1, Math.round((ratio / 0.85) * 25));
    } else {
      const overshoot = ratio - 1.1;
      caloriesScore = Math.max(5, Math.round(25 - (overshoot / 0.4) * 20));
    }
  }

  // 2. Progres Protein (0–25)
  const proteinScore =
    params.targetProtein > 0
      ? Math.min(
          25,
          Math.max(
            0,
            Math.round((params.consumedProtein / params.targetProtein) * 25)
          )
        )
      : 0;

  // 3. Hidrasi (0–25)
  const waterScore =
    params.waterTargetMl > 0
      ? Math.min(
          25,
          Math.max(0, Math.round((params.waterMl / params.waterTargetMl) * 25))
        )
      : 0;

  // 4. Durasi Tidur (0–25)
  let sleepScore = 0;
  if (params.sleepHours > 0) {
    if (params.sleepHours >= 7 && params.sleepHours <= 9) {
      sleepScore = 25;
    } else if (params.sleepHours >= 6 && params.sleepHours < 7) {
      sleepScore = 18;
    } else if (params.sleepHours > 9) {
      sleepScore = 20;
    } else if (params.sleepHours >= 5) {
      sleepScore = 11;
    } else {
      sleepScore = 6;
    }
  }

  const totalScore = Math.min(
    100,
    caloriesScore + proteinScore + waterScore + sleepScore
  );

  if (totalScore === 0) {
    return {
      totalScore,
      label: "Mulai Catat Hari Ini",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
      barClass: "bg-slate-400",
      breakdown: {
        calories: caloriesScore,
        protein: proteinScore,
        water: waterScore,
        sleep: sleepScore,
      },
    };
  }
  if (totalScore >= 85) {
    return {
      totalScore,
      label: "Luar Biasa",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      barClass: "bg-emerald-500",
      breakdown: {
        calories: caloriesScore,
        protein: proteinScore,
        water: waterScore,
        sleep: sleepScore,
      },
    };
  }
  if (totalScore >= 65) {
    return {
      totalScore,
      label: "Sangat Baik",
      badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
      barClass: "bg-teal-500",
      breakdown: {
        calories: caloriesScore,
        protein: proteinScore,
        water: waterScore,
        sleep: sleepScore,
      },
    };
  }
  if (totalScore >= 40) {
    return {
      totalScore,
      label: "Cukup Baik",
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
      barClass: "bg-amber-500",
      breakdown: {
        calories: caloriesScore,
        protein: proteinScore,
        water: waterScore,
        sleep: sleepScore,
      },
    };
  }

  return {
    totalScore,
    label: "Perlu Ditingkatkan",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    barClass: "bg-rose-500",
    breakdown: {
      calories: caloriesScore,
      protein: proteinScore,
      water: waterScore,
      sleep: sleepScore,
    },
  };
}
