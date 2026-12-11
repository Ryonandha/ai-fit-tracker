"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Utensils, X, Zap } from "lucide-react";
import { addMealEntryAction } from "@/app/actions";
import {
  MEAL_TYPE_OPTIONS,
  MealTypeValue,
  QUICK_MEAL_PRESETS,
} from "@/lib/nutrition";

interface MealModalProps {
  open: boolean;
  onClose: () => void;
  dateKey: string;
  onSuccessMessage?: (message: string) => void;
}

export function MealModal({
  open,
  onClose,
  dateKey,
  onSuccessMessage,
}: MealModalProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [mealType, setMealType] = useState<MealTypeValue>("MAKAN_SIANG");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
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

  const estimatedMacroCalories = Math.round(
    (Number(protein) || 0) * 4 +
      (Number(carbs) || 0) * 4 +
      (Number(fat) || 0) * 9
  );

  const applyPreset = (preset: (typeof QUICK_MEAL_PRESETS)[number]) => {
    setName(preset.name);
    setMealType(preset.mealType);
    setCalories(String(preset.calories));
    setProtein(String(preset.protein));
    setCarbs(String(preset.carbs));
    setFat(String(preset.fat));
    setError(null);
  };

  const resetForm = () => {
    setName("");
    setMealType("MAKAN_SIANG");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Masukkan nama makanan terlebih dahulu.");
      return;
    }

    const parsedCalories =
      calories.trim() === "" ? estimatedMacroCalories : Number(calories);

    startTransition(async () => {
      const result = await addMealEntryAction({
        dateKey,
        name: name.trim(),
        mealType,
        calories: Math.max(0, Math.round(parsedCalories || 0)),
        protein: Math.max(0, Number(protein) || 0),
        carbs: Math.max(0, Number(carbs) || 0),
        fat: Math.max(0, Number(fat) || 0),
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
      aria-labelledby="meal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <Utensils className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="meal-modal-title"
                className="text-lg font-bold text-slate-950"
              >
                Catat Makanan
              </h2>
              <p className="text-xs text-slate-500">
                Tambahkan asupan kalori dan makro untuk tanggal aktif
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

        {/* Pilihan Cepat Makanan Indonesia */}
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            Isi Cepat Menu Populer
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_MEAL_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
              >
                {preset.name.split(" + ")[0]} ({preset.calories} kkal)
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="meal-name"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Nama Makanan / Menu
            </label>
            <input
              id="meal-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Dada ayam bakar 150g + nasi merah"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
              Waktu Makan
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MEAL_TYPE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setMealType(option.value)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    mealType === option.value
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="meal-calories"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
              >
                Kalori (kkal)
              </label>
              <input
                id="meal-calories"
                type="number"
                min={0}
                max={5000}
                step={1}
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder={
                  estimatedMacroCalories > 0
                    ? String(estimatedMacroCalories)
                    : "450"
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label
                htmlFor="meal-protein"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-rose-600"
              >
                Protein (gram)
              </label>
              <input
                id="meal-protein"
                type="number"
                min={0}
                max={400}
                step="0.5"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                placeholder="35"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>
            <div>
              <label
                htmlFor="meal-carbs"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-amber-600"
              >
                Karbohidrat (gram)
              </label>
              <input
                id="meal-carbs"
                type="number"
                min={0}
                max={600}
                step="0.5"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                placeholder="45"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
            <div>
              <label
                htmlFor="meal-fat"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-violet-600"
              >
                Lemak (gram)
              </label>
              <input
                id="meal-fat"
                type="number"
                min={0}
                max={300}
                step="0.5"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                placeholder="10"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>
          </div>

          {estimatedMacroCalories > 0 && (
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
              <span>Estimasi dari makro (4P + 4K + 9L):</span>
              <button
                type="button"
                onClick={() => setCalories(String(estimatedMacroCalories))}
                className="font-bold text-emerald-700 underline-offset-2 hover:underline"
              >
                Gunakan {estimatedMacroCalories} kkal
              </button>
            </div>
          )}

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
                  <span>Simpan Makanan</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
