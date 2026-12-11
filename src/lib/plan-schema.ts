import { z } from "zod";

export const generatedMealSchema = z.object({
  name: z
    .string()
    .describe("Nama hidangan khas Indonesia atau menu praktis dalam Bahasa Indonesia"),
  mealType: z
    .enum(["SARAPAN", "MAKAN_SIANG", "MAKAN_MALAM", "CAMILAN"])
    .describe("Waktu makan yang disarankan"),
  calories: z.number().int().min(30).max(2000).describe("Estimasi kalori (kkal)"),
  protein: z.number().min(0).max(200).describe("Estimasi protein (gram)"),
  carbs: z.number().min(0).max(300).describe("Estimasi karbohidrat (gram)"),
  fat: z.number().min(0).max(150).describe("Estimasi lemak (gram)"),
  reason: z
    .string()
    .describe("Alasan singkat mengapa menu ini cocok dengan sisa makro hari ini"),
});

export const generatedWorkoutSchema = z.object({
  exerciseName: z
    .string()
    .describe("Nama gerakan atau sesi latihan yang jelas dan aplikatif"),
  category: z
    .enum(["STRENGTH", "CARDIO", "MOBILITY"])
    .describe("Kategori latihan"),
  sets: z
    .number()
    .int()
    .min(1)
    .max(10)
    .nullable()
    .describe("Jumlah set (null jika latihan kardio kontinu)"),
  reps: z
    .number()
    .int()
    .min(1)
    .max(100)
    .nullable()
    .describe("Jumlah repetisi per set (null jika berbasis durasi)"),
  weightKg: z
    .number()
    .min(0)
    .max(300)
    .nullable()
    .describe("Estimasi beban dalam kg (0 atau null untuk bodyweight/kardio)"),
  durationMinutes: z
    .number()
    .int()
    .min(5)
    .max(180)
    .describe("Estimasi durasi latihan dalam menit"),
  caloriesBurned: z
    .number()
    .int()
    .min(10)
    .max(1500)
    .describe("Estimasi kalori terbakar (kkal)"),
  notes: z
    .string()
    .describe("Tips teknik singkat atau penyesuaian intensitas berdasarkan tidur"),
});

export const dailyPlanSchema = z.object({
  strategySummary: z
    .string()
    .describe(
      "Ringkasan strategi harian dalam Bahasa Indonesia berdasarkan sisa kalori, makro, dan pemulihan tidur"
    ),
  recoveryAssessment: z
    .string()
    .describe(
      "Evaluasi singkat status pemulihan tidur dan rekomendasi hidrasi tambahan"
    ),
  recommendedMeals: z
    .array(generatedMealSchema)
    .min(1)
    .max(4)
    .describe(
      "Daftar rekomendasi menu makanan yang realistis untuk melengkapi sisa kebutuhan kalori dan makro hari ini"
    ),
  recommendedWorkouts: z
    .array(generatedWorkoutSchema)
    .min(1)
    .max(4)
    .describe(
      "Daftar rekomendasi sesi latihan yang disesuaikan dengan tujuan kebugaran dan kondisi tidur"
    ),
});

export type GeneratedMealItem = z.infer<typeof generatedMealSchema>;
export type GeneratedWorkoutItem = z.infer<typeof generatedWorkoutSchema>;
export type GeneratedDailyPlan = z.infer<typeof dailyPlanSchema>;

export const analyzedMealSchema = z.object({
  name: z
    .string()
    .describe(
      "Nama makanan/minuman yang rapi dan deskriptif dalam Bahasa Indonesia"
    ),
  mealType: z
    .enum(["SARAPAN", "MAKAN_SIANG", "MAKAN_MALAM", "CAMILAN"])
    .describe(
      "Waktu makan yang disimpulkan dari isi teks/foto atau jam lokal saat ini"
    ),
  calories: z
    .number()
    .int()
    .min(0)
    .max(5000)
    .describe("Estimasi total kalori (kkal) untuk seluruh porsi"),
  protein: z
    .number()
    .min(0)
    .max(400)
    .describe("Estimasi protein total dalam gram (boleh 1 angka desimal)"),
  carbs: z
    .number()
    .min(0)
    .max(600)
    .describe("Estimasi karbohidrat total dalam gram (boleh 1 angka desimal)"),
  fat: z
    .number()
    .min(0)
    .max(300)
    .describe("Estimasi lemak total dalam gram (boleh 1 angka desimal)"),
  note: z
    .string()
    .describe(
      "Catatan singkat 1 kalimat dalam Bahasa Indonesia tentang estimasi porsi dan sorotan nutrisinya"
    ),
});

export const analyzedWorkoutSchema = z.object({
  exerciseName: z
    .string()
    .describe(
      'Judul latihan deskriptif dalam Bahasa Indonesia, sertakan jarak & kecepatan/pace serta nama aplikasi bila tersedia (contoh: "Bersepeda (6,25 km • 14,8 km/j - Strava)" atau "Lari (5,0 km)")'
    ),
  category: z
    .enum(["STRENGTH", "CARDIO", "MOBILITY"])
    .describe("Kategori latihan: CARDIO, STRENGTH, atau MOBILITY"),
  distanceKm: z
    .number()
    .min(0)
    .max(500)
    .nullable()
    .optional()
    .describe(
      "Jarak tempuh dalam kilometer (km) jika tersedia pada screenshot/teks, atau null jika tidak berbasis jarak"
    ),
  durationMinutes: z
    .number()
    .int()
    .min(1)
    .max(600)
    .describe("Durasi latihan / moving time dalam menit (bilangan bulat)"),
  caloriesBurned: z
    .number()
    .int()
    .min(0)
    .max(5000)
    .describe(
      "Kalori terbakar (kkal, bilangan bulat) dari screenshot atau dihitung dengan rumus MET berdasarkan berat badan pengguna"
    ),
  sets: z
    .number()
    .int()
    .min(1)
    .max(50)
    .nullable()
    .describe("Jumlah set (WAJIB null jika category CARDIO atau MOBILITY)"),
  reps: z
    .number()
    .int()
    .min(1)
    .max(500)
    .nullable()
    .describe(
      "Jumlah repetisi per set (WAJIB null jika category CARDIO atau MOBILITY)"
    ),
  weightKg: z
    .number()
    .min(0)
    .max(500)
    .nullable()
    .describe(
      "Beban eksternal dalam kg (WAJIB null jika category CARDIO, MOBILITY, atau latihan bodyweight)"
    ),
  note: z
    .string()
    .describe(
      "Ringkasan singkat 1 kalimat dalam Bahasa Indonesia yang mengonfirmasi metrik terekstrak (jarak, durasi, pace/kecepatan, atau dasar estimasi kalori berdasarkan berat badan)"
    ),
});

export const smartMealSuggestionSchema = z.object({
  headline: z
    .string()
    .describe("Judul saran singkat dan relevan dalam Bahasa Indonesia"),
  reasoning: z
    .string()
    .describe(
      "Penjelasan 1-2 kalimat berdasarkan sisa kalori/protein, kalori terbakar hari ini, dan hidrasi"
    ),
  suggestions: z
    .array(generatedMealSchema)
    .min(1)
    .max(2)
    .describe("1 sampai 2 rekomendasi makanan khas Indonesia yang spesifik dan realistis"),
});

export const smartWorkoutSuggestionSchema = z.object({
  headline: z
    .string()
    .describe("Judul saran latihan singkat dan memotivasi dalam Bahasa Indonesia"),
  reasoning: z
    .string()
    .describe(
      "Penjelasan 1-2 kalimat berdasarkan latihan yang sudah dilakukan hari ini, durasi tidur, dan tujuan program"
    ),
  suggestions: z
    .array(generatedWorkoutSchema)
    .min(1)
    .max(2)
    .describe(
      "1 sampai 2 rekomendasi sesi latihan yang disesuaikan kondisi hari ini (sets/reps/weightKg WAJIB null untuk CARDIO atau MOBILITY)"
    ),
});

export type AnalyzedMealResult = z.infer<typeof analyzedMealSchema>;
export type AnalyzedWorkoutResult = z.infer<typeof analyzedWorkoutSchema>;
export type SmartMealSuggestionResult = z.infer<typeof smartMealSuggestionSchema>;
export type SmartWorkoutSuggestionResult = z.infer<
  typeof smartWorkoutSuggestionSchema
>;
