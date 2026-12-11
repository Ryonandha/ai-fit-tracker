"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrCreateDailyLogRecord } from "@/lib/fitness-data";
import {
  dateKeyToUtcDate,
  getTodayDateKey,
  normalizeDateKey,
  shiftDateKey,
} from "@/lib/date";
import {
  ActivityLevelType,
  calculateNutritionTargets,
  FitnessGoalType,
  GenderType,
} from "@/lib/nutrition";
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
  name: z
    .string()
    .trim()
    .min(1, "Nama wajib diisi")
    .max(80, "Nama terlalu panjang"),
  gender: z.enum(["MALE", "FEMALE"]),
  age: z.coerce
    .number()
    .int()
    .min(13, "Usia minimal 13 tahun")
    .max(100, "Usia maksimal 100 tahun"),
  heightCm: z.coerce
    .number()
    .min(100, "Tinggi badan minimal 100 cm")
    .max(250, "Tinggi badan maksimal 250 cm"),
  weightKg: z.coerce
    .number()
    .min(30, "Berat badan minimal 30 kg")
    .max(250, "Berat badan maksimal 250 kg"),
  targetWeightKg: z.coerce
    .number()
    .min(30, "Target berat minimal 30 kg")
    .max(250, "Target berat maksimal 250 kg"),
  activityLevel: z.enum(["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE"]),
  goal: z.enum(["CUTTING", "BULKING", "MAINTAIN"]),
  fitnessLevel: z
    .enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"])
    .default("BEGINNER"),
  workoutEnvironment: z
    .enum(["HOME_NO_EQUIPMENT", "HOME_MINIMAL", "GYM", "OUTDOOR"])
    .default("HOME_NO_EQUIPMENT"),
  preferredDurationMin: z.coerce
    .number()
    .int()
    .min(10, "Durasi minimal 10 menit")
    .max(180, "Durasi maksimal 180 menit")
    .default(30),
  habitTags: z.string().trim().max(400).default(""),
  dietaryNotes: z.string().trim().max(500).default(""),
});

export type SaveProfileInput = z.infer<typeof profileSchema>;

export async function saveUserProfileAction(
  rawInput: SaveProfileInput
): Promise<
  ActionResult<{
    dailyCalories: number;
    proteinGrams: number;
    carbsGrams: number;
    fatGrams: number;
  }>
> {
  try {
    const parsed = profileSchema.parse(rawInput);
    const roundedWeight = Number(parsed.weightKg.toFixed(1));
    const roundedTargetWeight = Number(parsed.targetWeightKg.toFixed(1));

    const targets = calculateNutritionTargets({
      gender: parsed.gender,
      age: parsed.age,
      heightCm: parsed.heightCm,
      weightKg: roundedWeight,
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
      weightKg: roundedWeight,
      targetWeightKg: roundedTargetWeight,
      activityLevel: parsed.activityLevel,
      goal: parsed.goal,
      fitnessLevel: parsed.fitnessLevel,
      workoutEnvironment: parsed.workoutEnvironment,
      preferredDurationMin: parsed.preferredDurationMin,
      habitTags: parsed.habitTags,
      dietaryNotes: parsed.dietaryNotes,
      dailyCalories: targets.dailyCalories,
      proteinGrams: targets.proteinGrams,
      carbsGrams: targets.carbsGrams,
      fatGrams: targets.fatGrams,
    };

    const todayKey = getTodayDateKey();

    await prisma.$transaction(async (tx) => {
      if (existing) {
        await tx.userProfile.update({
          where: { id: existing.id },
          data: payload,
        });
      } else {
        await tx.userProfile.create({ data: payload });
      }

      // Sinkronkan berat badan hari ini ke tabel WeightLog secara otomatis
      await tx.weightLog.upsert({
        where: { date: todayKey },
        update: { weightKg: roundedWeight },
        create: {
          date: todayKey,
          weightKg: roundedWeight,
          note: "Pembaruan profil",
        },
      });
    });

    revalidateAllFitnessPages();
    return {
      success: true,
      message:
        "Profil, preferensi kebiasaan, target nutrisi, dan log berat hari ini berhasil disimpan.",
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

const logWeightSchema = z.object({
  dateKey: z.string().optional(),
  weightKg: z.coerce
    .number()
    .min(30, "Berat badan minimal 30 kg")
    .max(250, "Berat badan maksimal 250 kg"),
  note: z.string().trim().max(160).optional(),
});

export async function logWeightAction(rawInput: {
  dateKey?: string;
  weightKg: number;
  note?: string;
}): Promise<ActionResult<{ date: string; weightKg: number }>> {
  try {
    const parsed = logWeightSchema.parse(rawInput);
    const dateKey = normalizeDateKey(parsed.dateKey);
    const roundedWeight = Number(parsed.weightKg.toFixed(1));
    const cleanedNote = parsed.note?.trim() ? parsed.note.trim() : null;

    await prisma.weightLog.upsert({
      where: { date: dateKey },
      update: {
        weightKg: roundedWeight,
        ...(cleanedNote !== null ? { note: cleanedNote } : {}),
      },
      create: {
        date: dateKey,
        weightKg: roundedWeight,
        note: cleanedNote,
      },
    });

    // Jika mencatat berat hari ini, perbarui juga berat & target nutrisi pada UserProfile
    if (dateKey === getTodayDateKey()) {
      const existingProfile = await prisma.userProfile.findFirst({
        orderBy: { updatedAt: "desc" },
      });
      if (existingProfile) {
        const targets = calculateNutritionTargets({
          gender: existingProfile.gender as GenderType,
          age: existingProfile.age,
          heightCm: existingProfile.heightCm,
          weightKg: roundedWeight,
          activityLevel: existingProfile.activityLevel as ActivityLevelType,
          goal: existingProfile.goal as FitnessGoalType,
        });
        await prisma.userProfile.update({
          where: { id: existingProfile.id },
          data: {
            weightKg: roundedWeight,
            dailyCalories: targets.dailyCalories,
            proteinGrams: targets.proteinGrams,
            carbsGrams: targets.carbsGrams,
            fatGrams: targets.fatGrams,
          },
        });
      }
    }

    revalidateAllFitnessPages();
    return {
      success: true,
      message: `Berat badan ${roundedWeight} kg berhasil dicatat.`,
      data: { date: dateKey, weightKg: roundedWeight },
    };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(error, "Gagal mencatat berat badan."),
    };
  }
}

const mealInputSchema = z.object({
  dateKey: z.string().optional(),
  name: z.string().trim().min(1, "Nama makanan wajib diisi").max(160),
  mealType: z.enum(["SARAPAN", "MAKAN_SIANG", "MAKAN_MALAM", "CAMILAN"]),
  calories: z.coerce
    .number()
    .int()
    .min(0, "Kalori tidak boleh negatif")
    .max(5000),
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

export async function deleteMealEntryAction(
  mealId: string
): Promise<ActionResult> {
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

export async function copyYesterdayMealsAction(
  rawTargetDateKey?: string
): Promise<ActionResult<{ copiedCount: number }>> {
  try {
    const targetDateKey = normalizeDateKey(rawTargetDateKey);
    const yesterdayKey = shiftDateKey(targetDateKey, -1);
    const yesterdayLog = await prisma.dailyLog.findUnique({
      where: { date: dateKeyToUtcDate(yesterdayKey) },
      include: { meals: { orderBy: { createdAt: "asc" } } },
    });

    if (!yesterdayLog || yesterdayLog.meals.length === 0) {
      return {
        success: false,
        message: "Belum ada catatan makanan di hari kemarin untuk disalin.",
      };
    }

    const targetLog = await getOrCreateDailyLogRecord(targetDateKey);
    await prisma.mealEntry.createMany({
      data: yesterdayLog.meals.map((meal) => ({
        dailyLogId: targetLog.id,
        name: meal.name,
        mealType: meal.mealType,
        calories: meal.calories,
        protein: meal.protein,
        carbs: meal.carbs,
        fat: meal.fat,
      })),
    });

    revalidateAllFitnessPages();
    return {
      success: true,
      message: `Berhasil menyalin ${yesterdayLog.meals.length} menu makanan dari kemarin.`,
      data: { copiedCount: yesterdayLog.meals.length },
    };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(
        error,
        "Gagal menyalin catatan makanan dari kemarin."
      ),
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

export async function copyYesterdayWorkoutsAction(
  rawTargetDateKey?: string
): Promise<ActionResult<{ copiedCount: number }>> {
  try {
    const targetDateKey = normalizeDateKey(rawTargetDateKey);
    const yesterdayKey = shiftDateKey(targetDateKey, -1);
    const yesterdayLog = await prisma.dailyLog.findUnique({
      where: { date: dateKeyToUtcDate(yesterdayKey) },
      include: { workouts: { orderBy: { createdAt: "asc" } } },
    });

    if (!yesterdayLog || yesterdayLog.workouts.length === 0) {
      return {
        success: false,
        message: "Belum ada catatan latihan di hari kemarin untuk disalin.",
      };
    }

    const targetLog = await getOrCreateDailyLogRecord(targetDateKey);
    await prisma.workoutEntry.createMany({
      data: yesterdayLog.workouts.map((workout) => {
        const isStrength = workout.category === "STRENGTH";
        return {
          dailyLogId: targetLog.id,
          exerciseName: workout.exerciseName,
          category: workout.category,
          sets: isStrength ? workout.sets : null,
          reps: isStrength ? workout.reps : null,
          weightKg: isStrength ? workout.weightKg : null,
          durationMinutes: workout.durationMinutes,
          caloriesBurned: workout.caloriesBurned,
        };
      }),
    });

    revalidateAllFitnessPages();
    return {
      success: true,
      message: `Berhasil menyalin ${yesterdayLog.workouts.length} sesi latihan dari kemarin.`,
      data: { copiedCount: yesterdayLog.workouts.length },
    };
  } catch (error) {
    return {
      success: false,
      message: formatActionError(
        error,
        "Gagal menyalin catatan latihan dari kemarin."
      ),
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
    const nextWaterMl = Math.min(
      12000,
      Math.max(0, dailyLog.waterMl + Math.round(deltaMl))
    );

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
