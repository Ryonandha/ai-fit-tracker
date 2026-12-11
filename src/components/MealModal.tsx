"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Utensils,
  X,
  Zap,
} from "lucide-react";
import { addMealEntryAction } from "@/app/actions";
import {
  MEAL_TYPE_OPTIONS,
  MealTypeValue,
  QUICK_MEAL_PRESETS,
} from "@/lib/nutrition";
import type { AnalyzedMealResult } from "@/lib/plan-schema";

interface MealModalProps {
  open: boolean;
  onClose: () => void;
  dateKey: string;
  onSuccessMessage?: (message: string) => void;
}

/**
 * Mengompres foto kamera ponsel agar unggahan cepat dan aman dari batas ukuran payload serverless.
 */
async function compressImageForUpload(file: File): Promise<File> {
  if (typeof window === "undefined" || file.size <= 900 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDimension = 1280;
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(
            new File([blob], "foto-makanan.jpg", {
              type: "image/jpeg",
            })
          );
        },
        "image/jpeg",
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function MealModal({
  open,
  onClose,
  dateKey,
  onSuccessMessage,
}: MealModalProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isPending, startTransition] = useTransition();
  const [aiQuery, setAiQuery] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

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

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!open) return null;

  const estimatedMacroCalories = Math.round(
    (Number(protein) || 0) * 4 +
      (Number(carbs) || 0) * 4 +
      (Number(fat) || 0) * 9
  );

  const clearSelectedImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setAiError("Pilih file gambar yang valid (JPG, PNG, atau WebP).");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setAiError(null);
  };

  const handleAnalyzeWithAi = async () => {
    if (!aiQuery.trim() && !selectedFile) {
      setAiError(
        "Ketik menu yang kamu makan atau unggah foto makanan terlebih dahulu."
      );
      return;
    }

    setIsAnalyzing(true);
    setAiError(null);
    setError(null);

    try {
      const formData = new FormData();
      if (aiQuery.trim()) {
        formData.append("description", aiQuery.trim());
      }
      if (selectedFile) {
        const readyFile = await compressImageForUpload(selectedFile);
        formData.append("image", readyFile);
      }

      const res = await fetch("/api/analyze-meal", {
        method: "POST",
        body: formData,
      });

      const payload = (await res.json()) as {
        meal?: AnalyzedMealResult;
        error?: string;
      };

      if (!res.ok || !payload.meal) {
        throw new Error(
          payload.error || "Gagal menganalisis makanan dengan AI."
        );
      }

      const analyzed = payload.meal;
      setName(analyzed.name);
      setMealType(analyzed.mealType);
      setCalories(String(analyzed.calories));
      setProtein(String(analyzed.protein));
      setCarbs(String(analyzed.carbs));
      setFat(String(analyzed.fat));
      setAiNote(analyzed.note);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Terjadi kendala saat menganalisis menu dengan AI."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const applyPreset = (preset: (typeof QUICK_MEAL_PRESETS)[number]) => {
    setName(preset.name);
    setMealType(preset.mealType);
    setCalories(String(preset.calories));
    setProtein(String(preset.protein));
    setCarbs(String(preset.carbs));
    setFat(String(preset.fat));
    setAiNote(null);
    setError(null);
  };

  const resetForm = () => {
    setAiQuery("");
    clearSelectedImage();
    setAiNote(null);
    setAiError(null);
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
      setError("Masukkan nama makanan atau gunakan Analisa AI terlebih dahulu.");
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
                Foto makanan atau ketik menu — biarkan AI menghitung kalorinya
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

        {/* Bar Hitung Otomatis dengan AI (Foto / Ketik Menu) */}
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 via-teal-50/50 to-white p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              Hitung Otomatis dengan AI (Foto / Ketik Menu)
            </p>
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
              Gemini 3.5 Flash-Lite
            </span>
          </div>

          <div className="mt-2.5 flex flex-col gap-2">
            <div className="flex items-center gap-2">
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
                placeholder="Contoh: Sei campur reguler 1 porsi + telur ceplok"
                disabled={isAnalyzing}
                className="flex-1 rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzing}
                title="Ambil atau pilih foto makanan"
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                  selectedFile
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50"
                }`}
              >
                <Camera className="h-4 w-4" />
                <span className="hidden sm:inline">Foto</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Unggah atau ambil foto makanan"
              />
            </div>

            {previewUrl && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-white p-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Pratinjau foto makanan"
                    className="h-12 w-12 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-800">
                      {selectedFile?.name || "Foto makanan siap dianalisa"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Bisa langsung klik Analisa AI atau tambah catatan porsi di atas
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearSelectedImage}
                  aria-label="Hapus foto"
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleAnalyzeWithAi()}
              disabled={isAnalyzing || (!aiQuery.trim() && !selectedFile)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menganalisis Gizi dengan Gemini AI...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Analisa AI &amp; Isi Otomatis</span>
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
            <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-bold text-emerald-800">
                  Hasil Estimasi AI terisi otomatis:
                </p>
                <p className="mt-0.5 leading-relaxed text-slate-700">{aiNote}</p>
              </div>
            </div>
          )}
        </div>

        {/* Pilihan Cepat Makanan Indonesia */}
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            Atau Pilih Menu Cepat
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_MEAL_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-left text-[11px] font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
              >
                {preset.name.split(" + ")[0]} ({preset.calories} kkal)
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 border-t border-slate-100 pt-4">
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
              placeholder="Akan terisi otomatis setelah Analisa AI..."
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
                step="0.1"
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
                step="0.1"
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
                step="0.1"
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
