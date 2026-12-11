"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrCreateDailyLogRecord } from "@/lib/fitness-data";
import { normalizeDateKey } from "@/lib/date";
import { calculateNutritionTargets } from "@/lib/nutrition";
import { generatedMealSchema, generatedWorkoutSchema } from "@/lib/plan-schema";

export interface ActionResult<T = undefined> {
  success: boolean;
  message: string;
  data?: T;
}

function revalidateAllFitnessPages() {
  revalidatePath("/");
  revalidatePath("/profile");
  revalidatePath("/coach");
}

function formatActionError(error: unknown, fallbackMessage: string): string {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? "Data yang dimasukkan tidak valid.";
  }
  if (error instanceof Error) {
    if (
      error.message.includes("Can't reach database server") ||
      error.message.includes("Environment variable not found: DATABASE_URL") ||
      error.message.includes("P1001")
    ) {
      return "Database PostgreSQL belum terhubung. Periksa DATABASE_URL di file .env lalu jalankan `npx prisma db push`.";
    }
    return error.message || fallbackMessage;
  }
  return fallbackMessage;
}

const profileSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(80, "Nama terlalu panjang"),
  gender: z.enum(["MALE", "FEMALE"]),
  age: z.coerce.number().int().min(13, "Usia minimal 13 tahun").max(100, "Usia maksimal 100 tahun"),
  heightCm: z.coerce.number().min(100, "Tinggi badan minimal 100 cm").max(250, "Tinggi badan maksimal 250 cm"),
  weightKg: z.coerce.number().min(30, "Berat badan minimal 30 kg").max(250, "Berat badan maksimal 250 kg"),
  targetWeightKg: z.coerce
    .number()
    .min(30, "Target berat minimal 30 kg")
    .max(250, "Target berat maksimal 250 kg"),
  activityLevel: z.enum(["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE"]),
  goal: z.enum(["CUTTING", "BULKING", "MAINTAIN"]),
});

export type SaveProfileInput = z.infer<typeof profileSchema>;

export async function saveUserProfileAction(
  rawInput: SaveProfileInput
): Promise<ActionResult<{ dailyCalories: number; proteinGrams: number; carbsGrams: number; fatGrams: number }>> {
  try {
    const parsed = profileSchema.parse(rawInput);
    const targets = calculateNutritionTargets({
      gender: parsed.gender,
      age: parsed.age,
      heightCm: parsed.heightCm,
      weightKg: parsed.weightKg,
      activityLevel: parsed.activityLevel,
      goal: parsed.goal,
    });

    const existing = await prisma.userProfile.findFirst({
      orderBy: { updatedAt: "desc" },
    });

    const payload = {
      name: parsed.name,
      gender: parsed.gender,
      age: parsed.age,
      heightCm: parsed.heightCm,
      weightKg: parsed.weightKg,
      targetWeightKg: parsed.targetWeightKg,
      activityLevel: parsed.activityLevel,
      goal: parsed.goal,
      dailyCalories: targets.dailyCalories,
      proteinGrams: targets.proteinGrams,
      carbsGrams: targets.carbsGrams,
      fatGrams: targets.fatGrams,
    };

    if (existing) {
      await prisma.userProfile.update({
        where: { id: existing.id },
        data: payload,
      });
    } else {
      await prisma.userProfile.create({ data: payload });
    }

    revalidateAllFitnessPages();
    return {
      success: true,
      message: "Profil dan target nutrisi harian berhasil diperbarui.",
      data: {
        dailyCalories: targets.dailyCalories,
        proteinGrams: targets.proteinGrams,
        carbsGrams: targets.carbsGrams,
        fatGrams: targets.fatGrams,
      },
    };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(error, "Gagal menyimpan profil pengguna."),
    };
  }
}

const mealInputSchema = z.object({
  dateKey: z.string().optional(),
  name: z.string().trim().min(1, "Nama makanan wajib diisi").max(160),
  mealType: z.enum(["SARAPAN", "MAKAN_SIANG", "MAKAN_MALAM", "CAMILAN"]),
  calories: z.coerce.number().int().min(0, "Kalori tidak boleh negatif").max(5000),
  protein: z.coerce.number().min(0, "Protein tidak boleh negatif").max(400),
  carbs: z.coerce.number().min(0, "Karbohidrat tidak boleh negatif").max(600),
  fat: z.coerce.number().min(0, "Lemak tidak boleh negatif").max(300),
});

export type AddMealInput = z.infer<typeof mealInputSchema>;

export async function addMealEntryAction(
  rawInput: AddMealInput
): Promise<ActionResult> {
  try {
    const parsed = mealInputSchema.parse(rawInput);
    const dateKey = normalizeDateKey(parsed.dateKey);
    const dailyLog = await getOrCreateDailyLogRecord(dateKey);

    await prisma.mealEntry.create({
      data: {
        dailyLogId: dailyLog.id,
        name: parsed.name,
        mealType: parsed.mealType,
        calories: Math.round(parsed.calories),
        protein: Number(parsed.protein.toFixed(1)),
        carbs: Number(parsed.carbs.toFixed(1)),
        fat: Number(parsed.fat.toFixed(1)),
      },
    });

    revalidateAllFitnessPages();
    return {
      success: true,
      message: `"${parsed.name}" berhasil ditambahkan ke log makanan.`,
    };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(error, "Gagal menambahkan catatan makanan."),
    };
  }
}

export async function deleteMealEntryAction(mealId: string): Promise<ActionResult> {
  try {
    if (!mealId) {
      return { success: false, message: "ID makanan tidak ditemukan." };
    }
    await prisma.mealEntry.delete({ where: { id: mealId } });
    revalidateAllFitnessPages();
    return { success: true, message: "Catatan makanan dihapus." };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(error, "Gagal menghapus catatan makanan."),
    };
  }
}

const workoutInputSchema = z.object({
  dateKey: z.string().optional(),
  exerciseName: z.string().trim().min(1, "Nama latihan wajib diisi").max(160),
  category: z.enum(["STRENGTH", "CARDIO", "MOBILITY"]),
  sets: z.coerce.number().int().min(1).max(50).nullable().optional(),
  reps: z.coerce.number().int().min(1).max(500).nullable().optional(),
  weightKg: z.coerce.number().min(0).max(500).nullable().optional(),
  durationMinutes: z.coerce.number().int().min(1).max(600).nullable().optional(),
  caloriesBurned: z.coerce.number().int().min(0).max(5000),
});

export type AddWorkoutInput = z.infer<typeof workoutInputSchema>;

export async function addWorkoutEntryAction(
  rawInput: AddWorkoutInput
): Promise<ActionResult> {
  try {
    const parsed = workoutInputSchema.parse(rawInput);
    const dateKey = normalizeDateKey(parsed.dateKey);
    const dailyLog = await getOrCreateDailyLogRecord(dateKey);

    const isStrength = parsed.category === "STRENGTH";

    await prisma.workoutEntry.create({
      data: {
        dailyLogId: dailyLog.id,
        exerciseName: parsed.exerciseName,
        category: parsed.category,
        sets: isStrength ? (parsed.sets ?? null) : null,
        reps: isStrength ? (parsed.reps ?? null) : null,
        weightKg:
          isStrength &&
          parsed.weightKg !== undefined &&
          parsed.weightKg !== null
            ? Number(parsed.weightKg.toFixed(1))
            : null,
        durationMinutes: parsed.durationMinutes ?? null,
        caloriesBurned: Math.round(parsed.caloriesBurned),
      },
    });

    revalidateAllFitnessPages();
    return {
      success: true,
      message: `Latihan "${parsed.exerciseName}" berhasil dicatat.`,
    };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(error, "Gagal menambahkan catatan latihan."),
    };
  }
}

export async function deleteWorkoutEntryAction(
  workoutId: string
): Promise<ActionResult> {
  try {
    if (!workoutId) {
      return { success: false, message: "ID latihan tidak ditemukan." };
    }
    await prisma.workoutEntry.delete({ where: { id: workoutId } });
    revalidateAllFitnessPages();
    return { success: true, message: "Catatan latihan dihapus." };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(error, "Gagal menghapus catatan latihan."),
    };
  }
}

export async function adjustWaterIntakeAction(
  rawDateKey: string,
  deltaMl: number
): Promise<ActionResult<{ waterMl: number }>> {
  try {
    const dateKey = normalizeDateKey(rawDateKey);
    const dailyLog = await getOrCreateDailyLogRecord(dateKey);
    const nextWaterMl = Math.min(12000, Math.max(0, dailyLog.waterMl + Math.round(deltaMl)));

    const updated = await prisma.dailyLog.update({
      where: { id: dailyLog.id },
      data: { waterMl: nextWaterMl },
    });

    revalidateAllFitnessPages();
    return {
      success: true,
      message: `Asupan air diperbarui menjadi ${updated.waterMl} ml.`,
      data: { waterMl: updated.waterMl },
    };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(error, "Gagal memperbarui asupan air."),
    };
  }
}

export async function updateSleepHoursAction(
  rawDateKey: string,
  sleepHours: number
): Promise<ActionResult<{ sleepHours: number }>> {
  try {
    const parsedSleep = z.coerce
      .number()
      .min(0, "Durasi tidur minimal 0 jam")
      .max(24, "Durasi tidur maksimal 24 jam")
      .parse(sleepHours);

    const dateKey = normalizeDateKey(rawDateKey);
    const dailyLog = await getOrCreateDailyLogRecord(dateKey);
    const roundedSleep = Number(parsedSleep.toFixed(1));

    const updated = await prisma.dailyLog.update({
      where: { id: dailyLog.id },
      data: { sleepHours: roundedSleep },
    });

    revalidateAllFitnessPages();
    return {
      success: true,
      message: `Durasi tidur disimpan: ${updated.sleepHours} jam.`,
      data: { sleepHours: updated.sleepHours },
    };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(error, "Gagal memperbarui durasi tidur."),
    };
  }
}

export async function updateDailyNotesAction(
  rawDateKey: string,
  notes: string
): Promise<ActionResult> {
  try {
    const cleanedNotes = notes.trim().slice(0, 1000);
    const dateKey = normalizeDateKey(rawDateKey);
    const dailyLog = await getOrCreateDailyLogRecord(dateKey);

    await prisma.dailyLog.update({
      where: { id: dailyLog.id },
      data: { notes: cleanedNotes.length > 0 ? cleanedNotes : null },
    });

    revalidateAllFitnessPages();
    return {
      success: true,
      message: "Catatan harian berhasil disimpan.",
    };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(error, "Gagal menyimpan catatan harian."),
    };
  }
}

const saveGeneratedPlanSchema = z.object({
  dateKey: z.string().optional(),
  meals: z.array(generatedMealSchema).default([]),
  workouts: z.array(generatedWorkoutSchema).default([]),
});

export type SaveGeneratedPlanInput = z.infer<typeof saveGeneratedPlanSchema>;

export async function saveGeneratedPlanAction(
  rawInput: SaveGeneratedPlanInput
): Promise<ActionResult<{ savedMeals: number; savedWorkouts: number }>> {
  try {
    const parsed = saveGeneratedPlanSchema.parse(rawInput);
    if (parsed.meals.length === 0 && parsed.workouts.length === 0) {
      return {
        success: false,
        message: "Tidak ada item rencana yang dipilih untuk disimpan.",
      };
    }

    const dateKey = normalizeDateKey(parsed.dateKey);
    const dailyLog = await getOrCreateDailyLogRecord(dateKey);

    await prisma.$transaction(async (tx) => {
      if (parsed.meals.length > 0) {
        await tx.mealEntry.createMany({
          data: parsed.meals.map((meal) => ({
            dailyLogId: dailyLog.id,
            name: meal.name,
            mealType: meal.mealType,
            calories: Math.round(meal.calories),
            protein: Number(meal.protein.toFixed(1)),
            carbs: Number(meal.carbs.toFixed(1)),
            fat: Number(meal.fat.toFixed(1)),
          })),
        });
      }

      if (parsed.workouts.length > 0) {
        await tx.workoutEntry.createMany({
          data: parsed.workouts.map((workout) => {
            const isStrength = workout.category === "STRENGTH";
            return {
              dailyLogId: dailyLog.id,
              exerciseName: workout.exerciseName,
              category: workout.category,
              sets: isStrength ? (workout.sets ?? null) : null,
              reps: isStrength ? (workout.reps ?? null) : null,
              weightKg:
                isStrength &&
                workout.weightKg !== null &&
                workout.weightKg !== undefined
                  ? Number(workout.weightKg.toFixed(1))
                  : null,
              durationMinutes: workout.durationMinutes ?? null,
              caloriesBurned: Math.round(workout.caloriesBurned),
            };
          }),
        });
      }
    });

    revalidateAllFitnessPages();
    return {
      success: true,
      message: `Berhasil menyimpan ${parsed.meals.length} menu makanan dan ${parsed.workouts.length} sesi latihan ke log hari ini.`,
      data: {
        savedMeals: parsed.meals.length,
        savedWorkouts: parsed.workouts.length,
      },
    };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(
        error,
        "Gagal menyimpan rencana AI ke log hari ini."
      ),
    };
  }
}
