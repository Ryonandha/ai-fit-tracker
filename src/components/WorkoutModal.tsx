"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Dumbbell,
  Loader2,
  Plus,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { addWorkoutEntryAction } from "@/app/actions";
import {
  QUICK_WORKOUT_PRESETS,
  WORKOUT_CATEGORY_OPTIONS,
  WorkoutCategoryValue,
} from "@/lib/nutrition";
import type { AnalyzedWorkoutResult } from "@/lib/plan-schema";

interface WorkoutModalProps {
  open: boolean;
  onClose: () => void;
  dateKey: string;
  userWeightKg?: number;
  onSuccessMessage?: (message: string) => void;
}

export function WorkoutModal({
  open,
  onClose,
  dateKey,
  userWeightKg,
  onSuccessMessage,
}: WorkoutModalProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [aiQuery, setAiQuery] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [exerciseName, setExerciseName] = useState("");
  const [category, setCategory] = useState<WorkoutCategoryValue>("STRENGTH");
  const [sets, setSets] = useState("4");
  const [reps, setReps] = useState("10");
  const [weightKg, setWeightKg] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [caloriesBurned, setCaloriesBurned] = useState("180");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isStrength = category === "STRENGTH";

  const handleCategoryChange = (nextCategory: WorkoutCategoryValue) => {
    setCategory(nextCategory);
    if (nextCategory !== "STRENGTH") {
      setSets("");
      setReps("");
      setWeightKg("");
    } else {
      if (!sets) setSets("4");
      if (!reps) setReps("10");
    }
  };

  const handleAnalyzeWithAi = async () => {
    if (!aiQuery.trim()) {
      setAiError("Tulis aktivitas latihan yang kamu lakukan terlebih dahulu.");
      return;
    }

    setIsAnalyzing(true);
    setAiError(null);
    setError(null);

    try {
      const res = await fetch("/api/analyze-workout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: aiQuery.trim() }),
      });

      const payload = (await res.json()) as {
        workout?: AnalyzedWorkoutResult;
        error?: string;
      };

      if (!res.ok || !payload.workout) {
        throw new Error(
          payload.error || "Gagal menganalisis latihan dengan AI."
        );
      }

      const analyzed = payload.workout;
      setExerciseName(analyzed.exerciseName);
      setCategory(analyzed.category);
      if (analyzed.category === "STRENGTH") {
        setSets(analyzed.sets !== null ? String(analyzed.sets) : "");
        setReps(analyzed.reps !== null ? String(analyzed.reps) : "");
        setWeightKg(
          analyzed.weightKg !== null && analyzed.weightKg > 0
            ? String(analyzed.weightKg)
            : ""
        );
      } else {
        setSets("");
        setReps("");
        setWeightKg("");
      }
      setDurationMinutes(String(analyzed.durationMinutes));
      setCaloriesBurned(String(analyzed.caloriesBurned));
      setAiNote(analyzed.note);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Terjadi kendala saat menganalisis latihan dengan AI."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const applyPreset = (preset: (typeof QUICK_WORKOUT_PRESETS)[number]) => {
    setExerciseName(preset.exerciseName);
    setCategory(preset.category);
    if (preset.category === "STRENGTH") {
      setSets(preset.sets !== null ? String(preset.sets) : "");
      setReps(preset.reps !== null ? String(preset.reps) : "");
      setWeightKg(preset.weightKg !== null ? String(preset.weightKg) : "");
    } else {
      setSets("");
      setReps("");
      setWeightKg("");
    }
    setDurationMinutes(String(preset.durationMinutes));
    setCaloriesBurned(String(preset.caloriesBurned));
    setAiNote(null);
    setError(null);
  };

  const resetForm = () => {
    setAiQuery("");
    setAiNote(null);
    setAiError(null);
    setExerciseName("");
    setCategory("STRENGTH");
    setSets("4");
    setReps("10");
    setWeightKg("");
    setDurationMinutes("30");
    setCaloriesBurned("180");
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!exerciseName.trim()) {
      setError("Masukkan nama latihan atau gunakan Isi Cepat AI terlebih dahulu.");
      return;
    }

    startTransition(async () => {
      const result = await addWorkoutEntryAction({
        dateKey,
        exerciseName: exerciseName.trim(),
        category,
        sets: isStrength && sets.trim() !== "" ? Number(sets) : null,
        reps: isStrength && reps.trim() !== "" ? Number(reps) : null,
        weightKg:
          isStrength && weightKg.trim() !== "" ? Number(weightKg) : null,
        durationMinutes:
          durationMinutes.trim() !== "" ? Number(durationMinutes) : null,
        caloriesBurned: Math.max(0, Math.round(Number(caloriesBurned) || 0)),
      });

      if (!result.success) {
        setError(result.message);
        return;
      }

      resetForm();
      onSuccessMessage?.(result.message);
      router.refresh();
      onClose();
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="workout-modal-title"
                className="text-lg font-bold text-slate-950"
              >
                Catat Latihan
              </h2>
              <p className="text-xs text-slate-500">
                Ketik aktivitasmu agar AI menghitung kalori terbakar otomatis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup jendela"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Bar Isi Cepat dengan AI */}
        <div className="mt-4 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/90 via-slate-50 to-white p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-950">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              Isi Cepat dengan AI
            </p>
            {userWeightKg ? (
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200 tabular-nums">
                Kalibrasi BB {userWeightKg} kg
              </span>
            ) : null}
          </div>

          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleAnalyzeWithAi();
                }
              }}
              placeholder="Contoh: bersepeda santai 40 menit atau push up 4 set 15 repetisi"
              disabled={isAnalyzing}
              className="flex-1 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => void handleAnalyzeWithAi()}
              disabled={isAnalyzing || !aiQuery.trim()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menghitung...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Analisa AI</span>
                </>
              )}
            </button>
          </div>

          {aiError && (
            <p className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {aiError}
            </p>
          )}

          {aiNote && (
            <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-xs text-slate-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <p className="font-bold text-indigo-900">
                  Formulir latihan terisi otomatis:
                </p>
                <p className="mt-0.5 leading-relaxed">{aiNote}</p>
              </div>
            </div>
          )}
        </div>

        {/* Preset Latihan */}
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            Atau Pilih Latihan Populer
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_WORKOUT_PRESETS.map((preset) => (
              <button
                key={preset.exerciseName}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-left text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800"
              >
                {preset.exerciseName.split(" / ")[0]} ({preset.durationMinutes}m)
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 border-t border-slate-100 pt-4">
          <div>
            <label
              htmlFor="workout-name"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Nama Gerakan / Sesi Latihan
            </label>
            <input
              id="workout-name"
              type="text"
              required
              value={exerciseName}
              onChange={(e) => setExerciseName(e.target.value)}
              placeholder="Contoh: Bersepeda Santai, Barbell Squat, atau Mobility Flow"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
              Kategori Latihan
            </span>
            <div className="grid grid-cols-3 gap-2">
              {WORKOUT_CATEGORY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleCategoryChange(option.value)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    category === option.value
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {option.value === "STRENGTH"
                    ? "Kekuatan"
                    : option.value === "CARDIO"
                      ? "Kardio"
                      : "Mobilitas"}
                </button>
              ))}
            </div>
          </div>

          {/* Field Set, Repetisi, dan Beban hanya tampil untuk STRENGTH */}
          {isStrength ? (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="workout-sets"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Set
                </label>
                <input
                  id="workout-sets"
                  type="number"
                  min={1}
                  max={50}
                  value={sets}
                  onChange={(e) => setSets(e.target.value)}
                  placeholder="4"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="workout-reps"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Repetisi
                </label>
                <input
                  id="workout-reps"
                  type="number"
                  min={1}
                  max={500}
                  value={reps}
                  onChange={(e) => setReps(e.target.value)}
                  placeholder="10"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="workout-weight"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Beban (kg)
                </label>
                <input
                  id="workout-weight"
                  type="number"
                  min={0}
                  max={500}
                  step="0.5"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="Opsional"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-semibold tabular-nums text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              Mode <strong className="text-slate-900">{category === "CARDIO" ? "Kardio" : "Mobilitas"}</strong> aktif — cukup catat durasi dan estimasi kalori terbakar (set/repetisi/beban disembunyikan otomatis).
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="workout-duration"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
              >
                Durasi (menit)
              </label>
              <input
                id="workout-duration"
                type="number"
                min={1}
                max={600}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                placeholder="30"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label
                htmlFor="workout-calories"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-emerald-700"
              >
                Kalori Terbakar (kkal)
              </label>
              <input
                id="workout-calories"
                type="number"
                min={0}
                max={5000}
                value={caloriesBurned}
                onChange={(e) => setCaloriesBurned(e.target.value)}
                placeholder="200"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending || isAnalyzing}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Simpan Latihan</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
