"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Droplets,
  Dumbbell,
  Flame,
  Loader2,
  Minus,
  Moon,
  NotebookPen,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  Utensils,
} from "lucide-react";
import {
  adjustWaterIntakeAction,
  copyYesterdayMealsAction,
  copyYesterdayWorkoutsAction,
  deleteMealEntryAction,
  deleteWorkoutEntryAction,
  updateDailyNotesAction,
  updateSleepHoursAction,
} from "@/app/actions";
import { MealModal } from "@/components/MealModal";
import { PlanGeneratorCard } from "@/components/PlanGeneratorCard";
import { ProgressRing } from "@/components/ProgressRing";
import { SmartSuggestionCard } from "@/components/SmartSuggestionCard";
import { WeightTrendCard } from "@/components/WeightTrendCard";
import { WorkoutModal } from "@/components/WorkoutModal";
import { shiftDateKey } from "@/lib/date";
import type { FitnessContextSnapshot } from "@/lib/fitness-data";
import {
  calculateDailyWellnessScore,
  getGoalShortLabel,
  getMealTypeLabel,
  getSleepRecoveryStatus,
  getWorkoutCategoryLabel,
} from "@/lib/nutrition";

interface DashboardClientProps {
  snapshot: FitnessContextSnapshot;
  todayDateKey: string;
}

export function DashboardClient({
  snapshot,
  todayDateKey,
}: DashboardClientProps) {
  const router = useRouter();
  const {
    profile,
    dailyLog,
    summary,
    weightLogs,
    streakDays,
    yesterdayMealCount,
    yesterdayWorkoutCount,
    dateKey,
    formattedDate,
    dbConnected,
    dbError,
  } = snapshot;

  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [workoutModalOpen, setWorkoutModalOpen] = useState(false);

  // State lokal agar interaksi air & tidur terasa instan sebelum server refresh selesai
  const [waterMl, setWaterMl] = useState(dailyLog.waterMl);
  const [sleepHours, setSleepHours] = useState(dailyLog.sleepHours);
  const [notes, setNotes] = useState(dailyLog.notes ?? "");

  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [isWaterPending, startWaterTransition] = useTransition();
  const [isSleepPending, startSleepTransition] = useTransition();
  const [isNotesPending, startNotesTransition] = useTransition();
  const [isCopyMealsPending, startCopyMealsTransition] = useTransition();
  const [isCopyWorkoutsPending, startCopyWorkoutsTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Sinkronkan state lokal saat tanggal atau data server berubah
  useEffect(() => {
    setWaterMl(dailyLog.waterMl);
    setSleepHours(dailyLog.sleepHours);
    setNotes(dailyLog.notes ?? "");
  }, [dailyLog.waterMl, dailyLog.sleepHours, dailyLog.notes, dateKey]);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const navigateToDate = (nextDateKey: string) => {
    if (nextDateKey === todayDateKey) {
      router.push("/");
    } else {
      router.push(`/?date=${nextDateKey}`);
    }
  };

  const handleAdjustWater = (deltaMl: number) => {
    const previous = waterMl;
    const optimistic = Math.min(12000, Math.max(0, previous + deltaMl));
    setWaterMl(optimistic);

    startWaterTransition(async () => {
      const result = await adjustWaterIntakeAction(dateKey, deltaMl);
      if (!result.success) {
        setWaterMl(previous);
        showToast("error", result.message);
        return;
      }
      if (result.data) {
        setWaterMl(result.data.waterMl);
      }
      router.refresh();
    });
  };

  const handleSetSleep = (nextHours: number) => {
    const clamped = Number(Math.min(24, Math.max(0, nextHours)).toFixed(1));
    const previous = sleepHours;
    setSleepHours(clamped);

    startSleepTransition(async () => {
      const result = await updateSleepHoursAction(dateKey, clamped);
      if (!result.success) {
        setSleepHours(previous);
        showToast("error", result.message);
        return;
      }
      showToast("success", result.message);
      router.refresh();
    });
  };

  const handleSaveNotes = (e: React.FormEvent) => {
    e.preventDefault();
    startNotesTransition(async () => {
      const result = await updateDailyNotesAction(dateKey, notes);
      showToast(result.success ? "success" : "error", result.message);
      if (result.success) {
        router.refresh();
      }
    });
  };

  const handleDeleteMeal = async (mealId: string) => {
    setDeletingId(mealId);
    const result = await deleteMealEntryAction(mealId);
    setDeletingId(null);
    showToast(result.success ? "success" : "error", result.message);
    if (result.success) router.refresh();
  };

  const handleDeleteWorkout = async (workoutId: string) => {
    setDeletingId(workoutId);
    const result = await deleteWorkoutEntryAction(workoutId);
    setDeletingId(null);
    showToast(result.success ? "success" : "error", result.message);
    if (result.success) router.refresh();
  };

  const handleCopyYesterdayMeals = () => {
    startCopyMealsTransition(async () => {
      const result = await copyYesterdayMealsAction(dateKey);
      showToast(result.success ? "success" : "error", result.message);
      if (result.success) router.refresh();
    });
  };

  const handleCopyYesterdayWorkouts = () => {
    startCopyWorkoutsTransition(async () => {
      const result = await copyYesterdayWorkoutsAction(dateKey);
      showToast(result.success ? "success" : "error", result.message);
      if (result.success) router.refresh();
    });
  };

  const wellnessScore = calculateDailyWellnessScore({
    consumedCalories: summary.consumedCalories,
    targetCalories: profile.dailyCalories,
    consumedProtein: summary.consumedProtein,
    targetProtein: profile.proteinGrams,
    waterMl,
    waterTargetMl: summary.waterTargetMl,
    sleepHours,
  });

  const waterProgressPct = Math.min(
    100,
    Math.round((waterMl / Math.max(1, summary.waterTargetMl)) * 100)
  );
  const liveSleepRecovery = getSleepRecoveryStatus(sleepHours);
  const sleepProgressPct = Math.min(
    100,
    Math.round((sleepHours / summary.sleepTargetHours) * 100)
  );
  const isOverCalories = summary.remainingCalories < 0;
  const isToday = dateKey === todayDateKey;

  const macroCards = [
    {
      label: "Protein",
      consumed: summary.consumedProtein,
      target: profile.proteinGrams,
      remaining: summary.remainingProtein,
      pct: summary.proteinProgressPct,
      barClass: "bg-rose-500",
      textClass: "text-rose-600",
      bgTintClass: "bg-rose-50",
    },
    {
      label: "Karbohidrat",
      consumed: summary.consumedCarbs,
      target: profile.carbsGrams,
      remaining: summary.remainingCarbs,
      pct: summary.carbsProgressPct,
      barClass: "bg-amber-500",
      textClass: "text-amber-600",
      bgTintClass: "bg-amber-50",
    },
    {
      label: "Lemak",
      consumed: summary.consumedFat,
      target: profile.fatGrams,
      remaining: summary.remainingFat,
      pct: summary.fatProgressPct,
      barClass: "bg-violet-500",
      textClass: "text-violet-600",
      bgTintClass: "bg-violet-50",
    },
  ];

  const goalBadgeStyle =
    profile.goal === "CUTTING"
      ? "bg-rose-50 text-rose-700 ring-rose-200"
      : profile.goal === "BULKING"
        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
        : "bg-sky-50 text-sky-700 ring-sky-200";

  return (
    <div className="space-y-6">
      {/* Banner Peringatan Database bila belum terhubung */}
      {!dbConnected && dbError && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="text-xs leading-relaxed sm:text-sm">
            <p className="font-bold">Mode Pratinjau — Database Belum Terhubung</p>
            <p className="mt-0.5 text-amber-800">{dbError}</p>
          </div>
        </div>
      )}

      {/* Notifikasi Toast */}
      {toast && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-xs ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
          role="status"
        >
          <span className="flex items-center gap-2">
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            {toast.text}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-bold opacity-70 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Header & Pemilih Tanggal Aktif */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Halo, {profile.name}
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ring-1 ${goalBadgeStyle}`}
            >
              <Target className="h-3.5 w-3.5" />
              {getGoalShortLabel(profile.goal)}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Pantau asupan diet, latihan, hidrasi, dan pemulihan tidurmu secara real-time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-2xl border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => navigateToDate(shiftDateKey(dateKey, -1))}
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
              aria-label="Hari sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <label className="relative flex cursor-pointer items-center gap-2 px-2.5 py-1 text-xs font-bold text-slate-800 sm:text-sm">
              <Calendar className="h-4 w-4 text-emerald-600" />
              <span>{formattedDate}</span>
              <input
                type="date"
                value={dateKey}
                onChange={(e) => {
                  if (e.target.value) navigateToDate(e.target.value);
                }}
                aria-label="Pilih tanggal aktif"
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() => navigateToDate(shiftDateKey(dateKey, 1))}
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
              aria-label="Hari berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {!isToday && (
            <button
              type="button"
              onClick={() => navigateToDate(todayDateKey)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-950 hover:text-white"
            >
              Hari Ini
            </button>
          )}
        </div>
      </section>

      {/* Tombol Aksi Cepat */}
      <section className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setMealModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800"
        >
          <Plus className="h-4 w-4 text-emerald-400" />
          <span>Catat Makanan</span>
        </button>
        <button
          type="button"
          onClick={() => setWorkoutModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
        >
          <Dumbbell className="h-4 w-4 text-indigo-600" />
          <span>Catat Latihan</span>
        </button>
        <Link
          href={`/coach${!isToday ? `?date=${dateKey}` : ""}`}
          className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <Bot className="h-4 w-4" />
          <span>Konsultasi AI Coach</span>
        </Link>
        <Link
          href="/profile"
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-950"
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Atur Target</span>
        </Link>
      </section>

      {/* Ringkasan Kalori & Makro */}
      <section className="grid gap-4 lg:grid-cols-12">
        {/* Kartu Hero Kalori (Ring Progres) */}
        <div className="flex flex-col justify-between rounded-3xl bg-slate-950 p-6 text-white shadow-lg lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Target Kalori Harian
              </p>
              <p className="mt-0.5 text-sm text-slate-400">
                {profile.dailyCalories.toLocaleString("id-ID")} kkal / hari
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-bold tabular-nums text-emerald-300">
              {summary.calorieProgressPct}% tercapai
            </span>
          </div>

          <div className="my-5 flex flex-col items-center justify-center sm:flex-row sm:justify-around">
            <ProgressRing
              value={summary.consumedCalories}
              max={profile.dailyCalories}
              size={172}
              strokeWidth={13}
              trackColorClass="stroke-slate-800"
              indicatorColorClass={
                isOverCalories ? "stroke-rose-400" : "stroke-emerald-400"
              }
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {isOverCalories ? "Kelebihan" : "Sisa Kalori"}
              </span>
              <span
                className={`mt-0.5 text-3xl font-extrabold tabular-nums ${
                  isOverCalories ? "text-rose-400" : "text-white"
                }`}
              >
                {Math.abs(summary.remainingCalories).toLocaleString("id-ID")}
              </span>
              <span className="text-xs font-medium text-slate-400">kkal</span>
            </ProgressRing>

            <div className="mt-5 grid w-full grid-cols-3 gap-2 text-center sm:mt-0 sm:w-auto sm:grid-cols-1 sm:gap-3 sm:text-left">
              <div className="rounded-2xl bg-white/5 px-3.5 py-2.5">
                <p className="text-[11px] font-semibold text-slate-400">Masuk</p>
                <p className="text-base font-extrabold tabular-nums text-white">
                  {summary.consumedCalories.toLocaleString("id-ID")}{" "}
                  <span className="text-xs font-medium text-slate-400">kkal</span>
                </p>
              </div>
              <div className="rounded-2xl bg-white/5 px-3.5 py-2.5">
                <p className="text-[11px] font-semibold text-slate-400">Terbakar</p>
                <p className="text-base font-extrabold tabular-nums text-orange-400">
                  {summary.caloriesBurned.toLocaleString("id-ID")}{" "}
                  <span className="text-xs font-medium text-slate-400">kkal</span>
                </p>
              </div>
              <div className="rounded-2xl bg-white/5 px-3.5 py-2.5">
                <p className="text-[11px] font-semibold text-slate-400">Bersih</p>
                <p className="text-base font-extrabold tabular-nums text-emerald-400">
                  {summary.netCalories.toLocaleString("id-ID")}{" "}
                  <span className="text-xs font-medium text-slate-400">kkal</span>
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-3.5 text-xs text-slate-400">
            <span>
              Berat: <strong className="text-white">{profile.weightKg} kg</strong> → Target{" "}
              <strong className="text-emerald-400">{profile.targetWeightKg} kg</strong>
            </span>
            <span>
              {summary.mealCount} makan · {summary.workoutCount} latihan
            </span>
          </div>
        </div>

        {/* Kartu Progres Makronutrisi */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-3">
            {macroCards.map((macro) => {
              const over = macro.remaining < 0;
              return (
                <div
                  key={macro.label}
                  className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      {macro.label}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${macro.bgTintClass} ${macro.textClass}`}
                    >
                      {macro.pct}%
                    </span>
                  </div>

                  <div className="my-4">
                    <p className="text-2xl font-extrabold tabular-nums text-slate-950">
                      {macro.consumed}
                      <span className="text-sm font-semibold text-slate-400">
                        {" "}
                        / {macro.target}g
                      </span>
                    </p>
                    <p
                      className={`mt-1 text-xs font-semibold ${
                        over ? "text-rose-600" : "text-slate-500"
                      }`}
                    >
                      {over
                        ? `Lebih ${Math.abs(macro.remaining)}g dari target`
                        : `Sisa ${macro.remaining}g lagi`}
                    </p>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${macro.barClass}`}
                      style={{ width: `${macro.pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Kebiasaan Harian: Hidrasi & Tidur */}
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Kartu Asupan Air (+250 ml Quick Add) */}
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
                    <Droplets className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-950">
                      Hidrasi Harian
                    </h2>
                    <p className="text-xs text-slate-500">
                      Target {summary.waterTargetMl.toLocaleString("id-ID")} ml
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-extrabold tabular-nums text-sky-700">
                  {waterProgressPct}%
                </span>
              </div>

              <div className="my-4">
                <div className="flex items-baseline justify-between">
                  <p className="text-2xl font-extrabold tabular-nums text-slate-950">
                    {waterMl.toLocaleString("id-ID")}{" "}
                    <span className="text-sm font-semibold text-slate-400">ml</span>
                  </p>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {(waterMl / 250).toFixed(1)} gelas
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-sky-500 transition-all duration-300"
                    style={{ width: `${waterProgressPct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAdjustWater(250)}
                  disabled={isWaterPending}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>+250 ml</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustWater(500)}
                  disabled={isWaterPending}
                  className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-700 transition hover:bg-sky-100 disabled:opacity-60"
                >
                  +500 ml
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustWater(-250)}
                  disabled={isWaterPending || waterMl <= 0}
                  aria-label="Kurangi 250 ml"
                  className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Kartu Durasi Tidur & Pemulihan */}
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
                    <Moon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-950">
                      Tidur &amp; Pemulihan
                    </h2>
                    <p className="text-xs text-slate-500">Target ideal 7–9 jam</p>
                  </div>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${liveSleepRecovery.badgeClass}`}
                >
                  {liveSleepRecovery.label}
                </span>
              </div>

              <div className="my-3.5">
                <div className="flex items-center justify-between">
                  <p className="text-2xl font-extrabold tabular-nums text-slate-950">
                    {sleepHours.toFixed(1)}{" "}
                    <span className="text-sm font-semibold text-slate-400">
                      / {summary.sleepTargetHours} jam
                    </span>
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSetSleep(sleepHours - 0.5)}
                      disabled={isSleepPending || sleepHours <= 0}
                      aria-label="Kurangi 0.5 jam tidur"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetSleep(sleepHours + 0.5)}
                      disabled={isSleepPending || sleepHours >= 24}
                      aria-label="Tambah 0.5 jam tidur"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                    style={{ width: `${sleepProgressPct}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[5.5, 6.5, 7.5, 8.0].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSetSleep(preset)}
                    disabled={isSleepPending}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums transition ${
                      sleepHours === preset
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                    }`}
                  >
                    {preset} jam
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Kartu Proaktif: Saran Pintar Hari Ini */}
      <SmartSuggestionCard
        snapshot={snapshot}
        liveWaterMl={waterMl}
        liveSleepHours={sleepHours}
        onSuccessMessage={(msg) => showToast("success", msg)}
      />

      {/* Skor Gaya Hidup Harian + Streak & Tren Berat Badan */}
      <section className="grid gap-4 lg:grid-cols-12">
        {/* Skor Gaya Hidup (0-100) & Badge Streak */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-950">
                  Skor Gaya Hidup Harian
                </h2>
                <p className="text-xs text-slate-500">
                  Kalori, protein, hidrasi &amp; tidur
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1 text-xs font-extrabold tabular-nums text-orange-700 ring-1 ring-orange-200">
              <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
              {streakDays > 0
                ? `${streakDays} Hari Streak`
                : "Mulai Streak"}
            </span>
          </div>

          <div className="my-4">
            <div className="flex items-end justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-4xl font-extrabold tabular-nums text-slate-950">
                  {wellnessScore.totalScore}
                </span>
                <span className="text-sm font-bold text-slate-400">/ 100</span>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${wellnessScore.badgeClass}`}
              >
                {wellnessScore.label}
              </span>
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${wellnessScore.barClass}`}
                style={{ width: `${wellnessScore.totalScore}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 p-2">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Kalori
              </p>
              <p className="mt-0.5 text-xs font-extrabold tabular-nums text-slate-800">
                {wellnessScore.breakdown.calories}/25
              </p>
            </div>
            <div className="rounded-xl bg-rose-50/70 p-2">
              <p className="text-[10px] font-bold uppercase text-rose-500">
                Protein
              </p>
              <p className="mt-0.5 text-xs font-extrabold tabular-nums text-rose-700">
                {wellnessScore.breakdown.protein}/25
              </p>
            </div>
            <div className="rounded-xl bg-sky-50/70 p-2">
              <p className="text-[10px] font-bold uppercase text-sky-600">
                Air
              </p>
              <p className="mt-0.5 text-xs font-extrabold tabular-nums text-sky-700">
                {wellnessScore.breakdown.water}/25
              </p>
            </div>
            <div className="rounded-xl bg-indigo-50/70 p-2">
              <p className="text-[10px] font-bold uppercase text-indigo-600">
                Tidur
              </p>
              <p className="mt-0.5 text-xs font-extrabold tabular-nums text-indigo-700">
                {wellnessScore.breakdown.sleep}/25
              </p>
            </div>
          </div>
        </div>

        {/* Grafik Mini Tren Berat Badan & Catat Cepat */}
        <div className="lg:col-span-7">
          <WeightTrendCard
            dateKey={dateKey}
            currentWeightKg={profile.weightKg}
            targetWeightKg={profile.targetWeightKg}
            weightLogs={weightLogs}
            onSuccessMessage={(msg) => showToast("success", msg)}
            onErrorMessage={(msg) => showToast("error", msg)}
          />
        </div>
      </section>

      {/* Log Makanan & Log Latihan */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Kolom Log Makanan */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <Utensils className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-950">
                  Log Makanan
                </h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {dailyLog.meals.length} menu ·{" "}
                  {summary.consumedCalories.toLocaleString("id-ID")} kkal masuk
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyYesterdayMeals}
                disabled={isCopyMealsPending || yesterdayMealCount === 0}
                title={
                  yesterdayMealCount > 0
                    ? `Salin ${yesterdayMealCount} makanan dari kemarin`
                    : "Belum ada catatan makanan di hari kemarin"
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isCopyMealsPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  Salin dari Kemarin
                  {yesterdayMealCount > 0 ? ` (${yesterdayMealCount})` : ""}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMealModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah</span>
              </button>
            </div>
          </div>

          {dailyLog.meals.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <Utensils className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-slate-700">
                Belum ada makanan dicatat
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Catat sarapan, makan siang, makan malam, atau camilanmu untuk memantau sisa kalori &amp; makro.
              </p>
              <button
                type="button"
                onClick={() => setMealModalOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-950 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Catat Makanan Pertama</span>
              </button>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {dailyLog.meals.map((meal) => (
                <li
                  key={meal.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 transition hover:border-slate-200"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200">
                        {getMealTypeLabel(meal.mealType)}
                      </span>
                      <span className="text-xs font-extrabold tabular-nums text-slate-900">
                        {meal.calories} kkal
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-900">
                      {meal.name}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold tabular-nums">
                      <span className="rounded-md bg-rose-50 px-2 py-0.5 text-rose-700">
                        P {meal.protein}g
                      </span>
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-700">
                        K {meal.carbs}g
                      </span>
                      <span className="rounded-md bg-violet-50 px-2 py-0.5 text-violet-700">
                        L {meal.fat}g
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMeal(meal.id)}
                    disabled={deletingId === meal.id}
                    aria-label={`Hapus ${meal.name}`}
                    className="rounded-xl p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                  >
                    {deletingId === meal.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Kolom Log Latihan */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
                <Dumbbell className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-950">
                  Log Latihan
                </h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {dailyLog.workouts.length} sesi · {summary.totalWorkoutMinutes} menit ·{" "}
                  {summary.caloriesBurned} kkal terbakar
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyYesterdayWorkouts}
                disabled={isCopyWorkoutsPending || yesterdayWorkoutCount === 0}
                title={
                  yesterdayWorkoutCount > 0
                    ? `Salin ${yesterdayWorkoutCount} latihan dari kemarin`
                    : "Belum ada catatan latihan di hari kemarin"
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isCopyWorkoutsPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  Salin dari Kemarin
                  {yesterdayWorkoutCount > 0
                    ? ` (${yesterdayWorkoutCount})`
                    : ""}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setWorkoutModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah</span>
              </button>
            </div>
          </div>

          {dailyLog.workouts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <Dumbbell className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-slate-700">
                Belum ada latihan dicatat
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Catat latihan beban, kardio, atau mobilitas agar AI Coach dapat mengevaluasi beban pemulihanmu.
              </p>
              <button
                type="button"
                onClick={() => setWorkoutModalOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-950 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Catat Latihan Pertama</span>
              </button>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {dailyLog.workouts.map((workout) => (
                <li
                  key={workout.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 transition hover:border-slate-200"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 ring-1 ring-indigo-200">
                        {getWorkoutCategoryLabel(workout.category)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold tabular-nums text-orange-600">
                        <Flame className="h-3.5 w-3.5" />
                        {workout.caloriesBurned} kkal
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-900">
                      {workout.exerciseName}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold tabular-nums text-slate-600">
                      {workout.sets && workout.reps && (
                        <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-slate-800">
                          {workout.sets} set × {workout.reps} rep
                        </span>
                      )}
                      {workout.weightKg !== null && workout.weightKg > 0 && (
                        <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-slate-800">
                          {workout.weightKg} kg
                        </span>
                      )}
                      {workout.durationMinutes && (
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-indigo-700">
                          {workout.durationMinutes} menit
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteWorkout(workout.id)}
                    disabled={deletingId === workout.id}
                    aria-label={`Hapus ${workout.exerciseName}`}
                    className="rounded-xl p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                  >
                    {deletingId === workout.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Catatan Harian (Konteks untuk AI Coach) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <form onSubmit={handleSaveNotes} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="daily-notes"
              className="flex items-center gap-2 text-sm font-extrabold text-slate-950"
            >
              <NotebookPen className="h-4 w-4 text-emerald-600" />
              <span>Catatan Harian &amp; Kondisi Tubuh</span>
            </label>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Sparkles className="h-3 w-3 text-emerald-500" />
              Dibaca otomatis oleh Gemini AI Coach
            </span>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              id="daily-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Badan agak pegal setelah leg day kemarin, nafsu makan stabil..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            <button
              type="submit"
              disabled={isNotesPending}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-950 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60 sm:text-sm"
            >
              {isNotesPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <span>Simpan Catatan</span>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Generator Rencana AI 1-Klik langsung di Dasbor */}
      <PlanGeneratorCard
        dateKey={dateKey}
        remainingCalories={summary.remainingCalories}
        remainingProtein={summary.remainingProtein}
        sleepHours={sleepHours}
      />

      {/* Modal Tambah Makanan & Latihan */}
      <MealModal
        open={mealModalOpen}
        onClose={() => setMealModalOpen(false)}
        dateKey={dateKey}
        onSuccessMessage={(msg) => showToast("success", msg)}
      />
      <WorkoutModal
        open={workoutModalOpen}
        onClose={() => setWorkoutModalOpen(false)}
        dateKey={dateKey}
        userWeightKg={profile.weightKg}
        onSuccessMessage={(msg) => showToast("success", msg)}
      />
    </div>
  );
}
