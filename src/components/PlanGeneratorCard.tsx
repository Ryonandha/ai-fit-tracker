"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Dumbbell,
  Flame,
  Loader2,
  Moon,
  Plus,
  RefreshCw,
  Sparkles,
  Utensils,
  Wand2,
} from "lucide-react";
import { saveGeneratedPlanAction } from "@/app/actions";
import type {
  GeneratedDailyPlan,
  GeneratedMealItem,
  GeneratedWorkoutItem,
} from "@/lib/plan-schema";
import { getMealTypeLabel, getWorkoutCategoryLabel } from "@/lib/nutrition";

interface PlanGeneratorCardProps {
  dateKey: string;
  remainingCalories: number;
  remainingProtein: number;
  sleepHours: number;
  compact?: boolean;
}

export function PlanGeneratorCard({
  dateKey,
  remainingCalories,
  remainingProtein,
  sleepHours,
  compact = false,
}: PlanGeneratorCardProps) {
  const router = useRouter();
  const [focusNote, setFocusNote] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [plan, setPlan] = useState<GeneratedDailyPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [savedMealKeys, setSavedMealKeys] = useState<Record<string, boolean>>({});
  const [savedWorkoutKeys, setSavedWorkoutKeys] = useState<Record<string, boolean>>({});
  const [isSaving, startSaving] = useTransition();

  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);
    setSavedFeedback(null);

    try {
      const res = await fetch("/api/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dateKey,
          focusNote: focusNote.trim() || undefined,
        }),
      });

      const data = (await res.json()) as {
        plan?: GeneratedDailyPlan;
        error?: string;
      };

      if (!res.ok || !data.plan) {
        throw new Error(
          data.error || "Gagal membuat rencana AI. Silakan coba lagi."
        );
      }

      setPlan(data.plan);
      setSavedMealKeys({});
      setSavedWorkoutKeys({});
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kendala saat menghubungi Gemini AI."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveAll = () => {
    if (!plan) return;
    const unsavedMeals = plan.recommendedMeals.filter(
      (_, idx) => !savedMealKeys[`meal-${idx}`]
    );
    const unsavedWorkouts = plan.recommendedWorkouts.filter(
      (_, idx) => !savedWorkoutKeys[`workout-${idx}`]
    );

    if (unsavedMeals.length === 0 && unsavedWorkouts.length === 0) {
      setSavedFeedback("Semua item dari rencana ini sudah tersimpan ke log hari ini.");
      return;
    }

    startSaving(async () => {
      const result = await saveGeneratedPlanAction({
        dateKey,
        meals: unsavedMeals,
        workouts: unsavedWorkouts,
      });

      if (!result.success) {
        setError(result.message);
        return;
      }

      const nextMeals: Record<string, boolean> = {};
      plan.recommendedMeals.forEach((_, idx) => {
        nextMeals[`meal-${idx}`] = true;
      });
      const nextWorkouts: Record<string, boolean> = {};
      plan.recommendedWorkouts.forEach((_, idx) => {
        nextWorkouts[`workout-${idx}`] = true;
      });
      setSavedMealKeys(nextMeals);
      setSavedWorkoutKeys(nextWorkouts);
      setSavedFeedback(result.message);
      setError(null);
      router.refresh();
    });
  };

  const handleSaveSingleMeal = (meal: GeneratedMealItem, idx: number) => {
    const key = `meal-${idx}`;
    if (savedMealKeys[key]) return;

    startSaving(async () => {
      const result = await saveGeneratedPlanAction({
        dateKey,
        meals: [meal],
        workouts: [],
      });
      if (!result.success) {
        setError(result.message);
        return;
      }
      setSavedMealKeys((prev) => ({ ...prev, [key]: true }));
      setSavedFeedback(`"${meal.name}" disimpan ke log makanan hari ini.`);
      router.refresh();
    });
  };

  const handleSaveSingleWorkout = (workout: GeneratedWorkoutItem, idx: number) => {
    const key = `workout-${idx}`;
    if (savedWorkoutKeys[key]) return;

    startSaving(async () => {
      const result = await saveGeneratedPlanAction({
        dateKey,
        meals: [],
        workouts: [workout],
      });
      if (!result.success) {
        setError(result.message);
        return;
      }
      setSavedWorkoutKeys((prev) => ({ ...prev, [key]: true }));
      setSavedFeedback(`"${workout.exerciseName}" disimpan ke log latihan hari ini.`);
      router.refresh();
    });
  };

  const allSaved =
    plan !== null &&
    plan.recommendedMeals.every((_, idx) => savedMealKeys[`meal-${idx}`]) &&
    plan.recommendedWorkouts.every((_, idx) => savedWorkoutKeys[`workout-${idx}`]);

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
            <Wand2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-950 sm:text-lg">
                Generator Rencana 1-Klik AI
              </h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                Gemini 3.5 Flash-Lite
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              Otomatis menyusun menu lokal &amp; sesi latihan dari sisa{" "}
              <span className="font-bold text-slate-700 tabular-nums">
                {Math.max(0, remainingCalories)} kkal
              </span>
              , sisa protein{" "}
              <span className="font-bold text-slate-700 tabular-nums">
                {Math.max(0, remainingProtein)}g
              </span>
              , dan tidur{" "}
              <span className="font-bold text-slate-700 tabular-nums">
                {sleepHours > 0 ? `${sleepHours} jam` : "belum dicatat"}
              </span>
              .
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <input
          type="text"
          value={focusNote}
          onChange={(e) => setFocusNote(e.target.value)}
          placeholder="Opsional: misal 'menu tanpa susu, latihan di rumah 30 menit'..."
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
        />
        <button
          type="button"
          onClick={handleGenerate}
          disabled={isGenerating}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Menyusun Rencana...</span>
            </>
          ) : plan ? (
            <>
              <RefreshCw className="h-4 w-4" />
              <span>Buat Ulang Rencana</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <span>Buat Rencana 1 Hari</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {savedFeedback && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{savedFeedback}</span>
        </div>
      )}

      {isGenerating && (
        <div className="mt-5 space-y-3 rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>
              Gemini AI sedang menghitung kombinasi menu dan latihan terbaik untuk hari ini...
            </span>
          </div>
          <div className="h-3 w-3/4 animate-pulse rounded-full bg-slate-200" />
          <div className="h-3 w-1/2 animate-pulse rounded-full bg-slate-200" />
        </div>
      )}

      {plan && !isGenerating && (
        <div className="mt-5 space-y-5">
          {/* Ringkasan Strategi & Pemulihan */}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Strategi Nutrisi &amp; Latihan
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-800">
                {plan.strategySummary}
              </p>
            </div>
            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/70 p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                <Moon className="h-3.5 w-3.5" />
                Analisis Pemulihan Tidur
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-800">
                {plan.recoveryAssessment}
              </p>
            </div>
          </div>

          {/* Tombol Simpan Semua 1-Klik */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-950 px-4 py-3.5 text-white">
            <div>
              <p className="text-sm font-bold">
                Siap jalankan rencana hari ini?
              </p>
              <p className="text-xs text-slate-300">
                {plan.recommendedMeals.length} menu makanan &amp;{" "}
                {plan.recommendedWorkouts.length} sesi latihan siap disimpan ke database.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isSaving || allSaved}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : allSaved ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Semua Tersimpan</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Simpan Semua ke Log Hari Ini</span>
                </>
              )}
            </button>
          </div>

          {/* Daftar Rekomendasi Makanan & Latihan */}
          <div className={`grid gap-4 ${compact ? "grid-cols-1" : "lg:grid-cols-2"}`}>
            {/* Rekomendasi Makanan */}
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                <Utensils className="h-4 w-4 text-emerald-600" />
                Rekomendasi Makanan ({plan.recommendedMeals.length})
              </h3>
              <div className="space-y-2.5">
                {plan.recommendedMeals.map((meal, idx) => {
                  const saved = Boolean(savedMealKeys[`meal-${idx}`]);
                  return (
                    <div
                      key={`${meal.name}-${idx}`}
                      className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 transition hover:border-slate-300"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200">
                            {getMealTypeLabel(meal.mealType)}
                          </span>
                          <h4 className="mt-1.5 text-sm font-bold text-slate-900">
                            {meal.name}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSaveSingleMeal(meal, idx)}
                          disabled={isSaving || saved}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                            saved
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-white text-slate-800 ring-1 ring-slate-200 hover:bg-slate-950 hover:text-white"
                          }`}
                        >
                          {saved ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Tersimpan</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              <span>Simpan</span>
                            </>
                          )}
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
                  );
                })}
              </div>
            </div>

            {/* Rekomendasi Latihan */}
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                <Dumbbell className="h-4 w-4 text-indigo-600" />
                Rekomendasi Latihan ({plan.recommendedWorkouts.length})
              </h3>
              <div className="space-y-2.5">
                {plan.recommendedWorkouts.map((workout, idx) => {
                  const saved = Boolean(savedWorkoutKeys[`workout-${idx}`]);
                  return (
                    <div
                      key={`${workout.exerciseName}-${idx}`}
                      className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 transition hover:border-slate-300"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 ring-1 ring-indigo-200">
                            {getWorkoutCategoryLabel(workout.category)}
                          </span>
                          <h4 className="mt-1.5 text-sm font-bold text-slate-900">
                            {workout.exerciseName}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSaveSingleWorkout(workout, idx)}
                          disabled={isSaving || saved}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                            saved
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-white text-slate-800 ring-1 ring-slate-200 hover:bg-slate-950 hover:text-white"
                          }`}
                        >
                          {saved ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Tersimpan</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              <span>Simpan</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-bold tabular-nums">
                        {workout.sets && workout.reps && (
                          <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-white">
                            {workout.sets} set × {workout.reps} rep
                          </span>
                        )}
                        {workout.weightKg ? (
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
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
