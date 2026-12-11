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
