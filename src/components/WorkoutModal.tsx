"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dumbbell, Loader2, Plus, X, Zap } from "lucide-react";
import { addWorkoutEntryAction } from "@/app/actions";
import {
  QUICK_WORKOUT_PRESETS,
  WORKOUT_CATEGORY_OPTIONS,
  WorkoutCategoryValue,
} from "@/lib/nutrition";

interface WorkoutModalProps {
  open: boolean;
  onClose: () => void;
  dateKey: string;
  onSuccessMessage?: (message: string) => void;
}

export function WorkoutModal({
  open,
  onClose,
  dateKey,
  onSuccessMessage,
}: WorkoutModalProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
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

  const applyPreset = (preset: (typeof QUICK_WORKOUT_PRESETS)[number]) => {
    setExerciseName(preset.exerciseName);
    setCategory(preset.category);
    setSets(preset.sets !== null ? String(preset.sets) : "");
    setReps(preset.reps !== null ? String(preset.reps) : "");
    setWeightKg(preset.weightKg !== null ? String(preset.weightKg) : "");
    setDurationMinutes(String(preset.durationMinutes));
    setCaloriesBurned(String(preset.caloriesBurned));
    setError(null);
  };

  const resetForm = () => {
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
      setError("Masukkan nama latihan terlebih dahulu.");
      return;
    }

    startTransition(async () => {
      const result = await addWorkoutEntryAction({
        dateKey,
        exerciseName: exerciseName.trim(),
        category,
        sets: sets.trim() !== "" ? Number(sets) : null,
        reps: reps.trim() !== "" ? Number(reps) : null,
        weightKg: weightKg.trim() !== "" ? Number(weightKg) : null,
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
                Simpan sesi kekuatan, kardio, atau mobilitas harianmu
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

        {/* Preset Latihan */}
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            Isi Cepat Latihan Populer
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_WORKOUT_PRESETS.map((preset) => (
              <button
                key={preset.exerciseName}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800"
              >
                {preset.exerciseName.split(" / ")[0]} ({preset.durationMinutes}m)
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
              placeholder="Contoh: Barbell Squat, Lari 5K, atau Mobility Flow"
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
                  onClick={() => setCategory(option.value)}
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
              disabled={isPending}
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
