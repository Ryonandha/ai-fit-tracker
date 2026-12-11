"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BatteryLow,
  Check,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  Loader2,
  Moon,
  Plus,
  Sparkles,
  Utensils,
  Zap,
} from "lucide-react";
import { saveGeneratedPlanAction } from "@/app/actions";
import type { FitnessContextSnapshot } from "@/lib/fitness-data";
import {
  CURRENT_CONDITION_OPTIONS,
  CurrentConditionType,
  getFitnessLevelLabel,
  getGoalShortLabel,
  getMealTypeLabel,
  getWorkoutCategoryLabel,
  getWorkoutEnvironmentLabel,
} from "@/lib/nutrition";
import type {
  GeneratedMealItem,
  GeneratedWorkoutItem,
  SmartMealSuggestionResult,
  SmartWorkoutSuggestionResult,
} from "@/lib/plan-schema";

interface SmartSuggestionCardProps {
  snapshot: FitnessContextSnapshot;
  liveWaterMl: number;
  liveSleepHours: number;
  onSuccessMessage?: (message: string) => void;
}

export function SmartSuggestionCard({
  snapshot,
  liveWaterMl,
  liveSleepHours,
  onSuccessMessage,
}: SmartSuggestionCardProps) {
  const router = useRouter();
  const { dateKey, profile, dailyLog, summary } = snapshot;

  const [currentCondition, setCurrentCondition] =
    useState<CurrentConditionType>(() =>
      liveSleepHours > 0 && liveSleepHours < 6 ? "TIRED" : "FIT"
    );
  const [activeMode, setActiveMode] = useState<"meal" | "workout" | null>(null);
  const [loadingMode, setLoadingMode] = useState<"meal" | "workout" | null>(
    null
  );
  const [mealResult, setMealResult] =
    useState<SmartMealSuggestionResult | null>(null);
  const [workoutResult, setWorkoutResult] =
    useState<SmartWorkoutSuggestionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  useEffect(() => {
    setMealResult(null);
    setWorkoutResult(null);
    setActiveMode(null);
    setSavedKeys({});
    setError(null);
  }, [dateKey]);

  const fetchSuggestion = async (type: "meal" | "workout") => {
    setLoadingMode(type);
    setActiveMode(type);
    setError(null);

    try {
      const res = await fetch("/api/smart-suggestion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, dateKey, currentCondition }),
      });

      const payload = (await res.json()) as {
        type?: "meal" | "workout";
        data?: SmartMealSuggestionResult | SmartWorkoutSuggestionResult;
        error?: string;
      };

      if (!res.ok || !payload.data) {
        throw new Error(
          payload.error || "Gagal memuat saran pintar dari Gemini AI."
        );
      }

      if (type === "meal") {
        setMealResult(payload.data as SmartMealSuggestionResult);
        setSavedKeys((prev) => {
          const next = { ...prev };
          Object.keys(next).forEach((k) => {
            if (k.startsWith("smart-meal-")) delete next[k];
          });
          return next;
        });
      } else {
        setWorkoutResult(payload.data as SmartWorkoutSuggestionResult);
        setSavedKeys((prev) => {
          const next = { ...prev };
          Object.keys(next).forEach((k) => {
            if (k.startsWith("smart-workout-")) delete next[k];
          });
          return next;
        });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menghubungi Gemini AI."
      );
    } finally {
      setLoadingMode(null);
    }
  };

  const handleLogMeal = (meal: GeneratedMealItem, index: number) => {
    const key = `smart-meal-${index}`;
    if (savedKeys[key]) return;
    setSavingKey(key);

    startSaving(async () => {
      const result = await saveGeneratedPlanAction({
        dateKey,
        meals: [meal],
        workouts: [],
      });
      setSavingKey(null);

      if (!result.success) {
        setError(result.message);
        return;
      }

      setSavedKeys((prev) => ({ ...prev, [key]: true }));
      onSuccessMessage?.(`"${meal.name}" berhasil dicatat ke log makanan.`);
      router.refresh();
    });
  };

  const handleLogWorkout = (workout: GeneratedWorkoutItem, index: number) => {
    const key = `smart-workout-${index}`;
    if (savedKeys[key]) return;
    setSavingKey(key);

    startSaving(async () => {
      const result = await saveGeneratedPlanAction({
        dateKey,
        meals: [],
        workouts: [workout],
      });
      setSavingKey(null);

      if (!result.success) {
        setError(result.message);
        return;
      }

      setSavedKeys((prev) => ({ ...prev, [key]: true }));
      onSuccessMessage?.(
        `"${workout.exerciseName}" berhasil dicatat ke log latihan.`
      );
      router.refresh();
    });
  };

  const latestWorkout = dailyLog.workouts[0];

  const proactiveStatusLine = (() => {
    if (latestWorkout) {
      return `Kamu sudah mencatat ${dailyLog.workouts.length} latihan (termasuk ${latestWorkout.exerciseName}, -${summary.caloriesBurned} kkal). Sisa kuota hari ini: ${
        summary.remainingCalories >= 0
          ? `${summary.remainingCalories} kkal`
          : `lebih ${Math.abs(summary.remainingCalories)} kkal`
      } dan protein ${Math.max(0, summary.remainingProtein)}g.`;
    }
    if (dailyLog.meals.length > 0) {
      return `Sudah ${dailyLog.meals.length} makanan tercatat (${summary.consumedCalories} kkal masuk). Sisa target ${
        summary.remainingCalories >= 0
          ? `${summary.remainingCalories} kkal`
          : `lebih ${Math.abs(summary.remainingCalories)} kkal`
      } & protein ${Math.max(0, summary.remainingProtein)}g — cocok untuk merencanakan makan atau sesi latihan berikutnya.`;
    }
    return `Target ${getGoalShortLabel(profile.goal)} hari ini: ${profile.dailyCalories.toLocaleString("id-ID")} kkal & ${profile.proteinGrams}g protein (${getFitnessLevelLabel(profile.fitnessLevel)} · ${getWorkoutEnvironmentLabel(profile.workoutEnvironment)}).`;
  })();

  const conditionIcon = (value: CurrentConditionType) => {
    if (value === "FIT") return <Zap className="h-3.5 w-3.5" />;
    if (value === "TIRED") return <BatteryLow className="h-3.5 w-3.5" />;
    return <Clock className="h-3.5 w-3.5" />;
  };

  return (
    <section className="overflow-hidden rounded-3xl border border-emerald-200/90 bg-gradient-to-br from-white via-emerald-50/40 to-teal-50/40 p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950 text-emerald-400">
              <Sparkles className="h-4 w-4" />
            </span>
            <h2 className="text-base font-extrabold text-slate-950 sm:text-lg">
              Saran Pintar Hari Ini
            </h2>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              Gemini 3.5 Flash-Lite
            </span>
          </div>

          <p className="max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            {proactiveStatusLine}
          </p>

          {/* Strip Konteks Singkat */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-semibold tabular-nums text-slate-600">
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
              <Flame className="h-3 w-3 text-orange-500" />
              Terbakar {summary.caloriesBurned} kkal
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
              <Droplets className="h-3 w-3 text-sky-500" />
              Air {liveWaterMl.toLocaleString("id-ID")} ml
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
              <Moon className="h-3 w-3 text-indigo-500" />
              Tidur {liveSleepHours > 0 ? `${liveSleepHours} jam` : "belum diisi"}
            </span>
          </div>
        </div>

        {/* Dua Tombol Aksi 1-Klik */}
        <div className="flex flex-col gap-2 sm:flex-row lg:shrink-0">
          <button
            type="button"
            onClick={() => void fetchSuggestion("meal")}
            disabled={loadingMode !== null}
            className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-extrabold shadow-xs transition sm:text-sm ${
              activeMode === "meal" && mealResult
                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                : "bg-slate-950 text-white hover:bg-slate-800"
            } disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {loadingMode === "meal" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Mencari Menu...</span>
              </>
            ) : (
              <>
                <Utensils className="h-4 w-4 text-emerald-400" />
                <span>Saran Makan Berikutnya</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void fetchSuggestion("workout")}
            disabled={loadingMode !== null}
            className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-xs font-extrabold shadow-xs transition sm:text-sm ${
              activeMode === "workout" && workoutResult
                ? "border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700"
                : "border-slate-200 bg-white text-slate-900 hover:border-indigo-300 hover:bg-indigo-50/60"
            } disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {loadingMode === "workout" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyusun Latihan...</span>
              </>
            ) : (
              <>
                <Dumbbell className="h-4 w-4 text-indigo-500" />
                <span>Saran Olahraga Hari Ini</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Bar Quick-Selector: Kondisi Sekarang */}
      <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-emerald-200/70 bg-white/85 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
          Kondisi Sekarang:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {CURRENT_CONDITION_OPTIONS.map((option) => {
            const selected = currentCondition === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setCurrentCondition(option.value)}
                disabled={loadingMode !== null}
                title={option.description}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  selected
                    ? option.value === "TIRED"
                      ? "border-amber-500 bg-amber-500 text-white shadow-2xs"
                      : option.value === "SHORT_TIME"
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-2xs"
                        : "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
                }`}
              >
                {conditionIcon(option.value)}
                <span>{option.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Status Loading */}
      {loadingMode && (
        <div className="mt-4 space-y-2.5 rounded-2xl border border-slate-200/80 bg-white/90 p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>
              {loadingMode === "meal"
                ? "Gemini sedang menyesuaikan menu Indonesia dengan waktu saat ini, kebiasaan, dan sisa makromu..."
                : "Gemini sedang menyesuaikan sesi latihan dengan level pengalaman, alat, kondisi energi, dan tidurmu..."}
            </span>
          </div>
          <div className="h-3 w-3/4 animate-pulse rounded-full bg-slate-200" />
          <div className="h-3 w-1/2 animate-pulse rounded-full bg-slate-200" />
        </div>
      )}

      {/* Hasil Saran Makan Berikutnya */}
      {!loadingMode && activeMode === "meal" && mealResult && (
        <div className="mt-5 space-y-3.5 border-t border-emerald-200/70 pt-4">
          <div className="rounded-2xl bg-white/90 p-4 ring-1 ring-emerald-200/70">
            <p className="text-sm font-extrabold text-slate-950">
              {mealResult.headline}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
              {mealResult.reasoning}
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {mealResult.suggestions.map((meal, idx) => {
              const key = `smart-meal-${idx}`;
              const isSaved = Boolean(savedKeys[key]);
              const isThisSaving = isSaving && savingKey === key;

              return (
                <div
                  key={`${meal.name}-${idx}`}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200">
                          {getMealTypeLabel(meal.mealType)}
                        </span>
                        <h3 className="mt-1.5 text-sm font-extrabold text-slate-950">
                          {meal.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLogMeal(meal, idx)}
                        disabled={isSaved || isSaving}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                          isSaved
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-950 text-white hover:bg-slate-800"
                        } disabled:cursor-not-allowed disabled:opacity-60`}
                      >
                        {isThisSaving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : isSaved ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                        <span>{isSaved ? "Tercatat" : "Catat ke Log"}</span>
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-bold tabular-nums">
                      <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-white">
                        {meal.calories} kkal
                      </span>
                      <span className="rounded-lg bg-rose-50 px-2 py-0.5 text-rose-700">
                        P {meal.protein}g
                      </span>
                      <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-amber-700">
                        K {meal.carbs}g
                      </span>
                      <span className="rounded-lg bg-violet-50 px-2 py-0.5 text-violet-700">
                        L {meal.fat}g
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {meal.reason}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Hasil Saran Olahraga Hari Ini */}
      {!loadingMode && activeMode === "workout" && workoutResult && (
        <div className="mt-5 space-y-3.5 border-t border-indigo-200/70 pt-4">
          <div className="rounded-2xl bg-white/90 p-4 ring-1 ring-indigo-200/70">
            <p className="text-sm font-extrabold text-slate-950">
              {workoutResult.headline}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
              {workoutResult.reasoning}
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {workoutResult.suggestions.map((workout, idx) => {
              const key = `smart-workout-${idx}`;
              const isSaved = Boolean(savedKeys[key]);
              const isThisSaving = isSaving && savingKey === key;

              return (
                <div
                  key={`${workout.exerciseName}-${idx}`}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 ring-1 ring-indigo-200">
                          {getWorkoutCategoryLabel(workout.category)}
                        </span>
                        <h3 className="mt-1.5 text-sm font-extrabold text-slate-950">
                          {workout.exerciseName}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLogWorkout(workout, idx)}
                        disabled={isSaved || isSaving}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                          isSaved
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-950 text-white hover:bg-slate-800"
                        } disabled:cursor-not-allowed disabled:opacity-60`}
                      >
                        {isThisSaving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : isSaved ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                        <span>{isSaved ? "Tercatat" : "Catat ke Log"}</span>
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-bold tabular-nums">
                      {workout.category === "STRENGTH" &&
                        workout.sets &&
                        workout.reps && (
                          <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-white">
                            {workout.sets} set × {workout.reps} rep
                          </span>
                        )}
                      {workout.category === "STRENGTH" && workout.weightKg ? (
                        <span className="rounded-lg bg-slate-200 px-2 py-0.5 text-slate-800">
                          {workout.weightKg} kg
                        </span>
                      ) : null}
                      <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-indigo-700">
                        {workout.durationMinutes} menit
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2 py-0.5 text-orange-700">
                        <Flame className="h-3 w-3" />
                        {workout.caloriesBurned} kkal
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {workout.notes}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
