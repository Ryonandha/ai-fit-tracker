"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bike,
  Calculator,
  CheckCircle2,
  Dumbbell,
  Footprints,
  ImagePlus,
  Loader2,
  Plus,
  Route,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { addWorkoutEntryAction } from "@/app/actions";
import {
  calculateCardioByDistance,
  CardioActivityKind,
  QUICK_WORKOUT_PRESETS,
  QuickWorkoutPreset,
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

/**
 * Mengonversi & mengompres screenshot Strava/smartwatch menjadi data URL base64 yang cepat dikirim.
 */
async function fileToCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDimension = 1440;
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
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
        reader.readAsDataURL(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Gagal membaca screenshot."));
      reader.readAsDataURL(file);
    };
    img.src = objectUrl;
  });
}

function inferCardioKindFromName(name: string): CardioActivityKind | null {
  const lower = name.toLowerCase();
  if (
    lower.includes("sepeda") ||
    lower.includes("gowes") ||
    lower.includes("cycl") ||
    lower.includes("bike") ||
    lower.includes("ride")
  ) {
    return "CYCLING";
  }
  if (
    lower.includes("lari") ||
    lower.includes("jogging") ||
    lower.includes("run") ||
    lower.includes("sprint")
  ) {
    return "RUNNING";
  }
  return null;
}

export function WorkoutModal({
  open,
  onClose,
  dateKey,
  userWeightKg,
  onSuccessMessage,
}: WorkoutModalProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isPending, startTransition] = useTransition();

  const effectiveWeightKg =
    userWeightKg && userWeightKg > 0 ? userWeightKg : 60;

  // State AI Analyzer (Screenshot Strava + Teks)
  const [aiQuery, setAiQuery] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // State Form Latihan
  const [exerciseName, setExerciseName] = useState("");
  const [category, setCategory] = useState<WorkoutCategoryValue>("CARDIO");
  const [cardioKind, setCardioKind] = useState<CardioActivityKind>("RUNNING");
  const [distanceKm, setDistanceKm] = useState("");
  const [durationManual, setDurationManual] = useState(false);
  const [sets, setSets] = useState("4");
  const [reps, setReps] = useState("10");
  const [weightKg, setWeightKg] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [caloriesBurned, setCaloriesBurned] = useState("");
  const [calcHint, setCalcHint] = useState<string | null>(null);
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

  const isStrength = category === "STRENGTH";
  const isCardio = category === "CARDIO";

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

  const applyAutoDistanceCalc = (options: {
    nextDistanceStr: string;
    nextKind: CardioActivityKind;
    forceResetDuration?: boolean;
    fillNameIfEmpty?: boolean;
  }) => {
    const parsedDist = Number(options.nextDistanceStr.replace(",", "."));
    if (!Number.isFinite(parsedDist) || parsedDist <= 0) {
      setCalcHint(null);
      return;
    }

    const shouldUseExistingDuration =
      !options.forceResetDuration &&
      durationManual &&
      durationMinutes.trim() !== "" &&
      Number(durationMinutes) > 0;

    const result = calculateCardioByDistance({
      kind: options.nextKind,
      distanceKm: parsedDist,
      weightKg: effectiveWeightKg,
      durationMinutes: shouldUseExistingDuration
        ? Number(durationMinutes)
        : null,
    });

    if (!shouldUseExistingDuration || options.forceResetDuration) {
      setDurationMinutes(String(result.durationMinutes));
      if (options.forceResetDuration) {
        setDurationManual(false);
      }
    }
    setCaloriesBurned(String(result.caloriesBurned));

    if (options.fillNameIfEmpty && !exerciseName.trim()) {
      setExerciseName(result.suggestedName);
    }

    const factor = options.nextKind === "RUNNING" ? "1,03" : "0,45";
    const paceHint =
      options.nextKind === "RUNNING" ? "~6,5 mnt/km" : "~3,8 mnt/km";
    setCalcHint(
      `Otomatis: ${effectiveWeightKg} kg × ${parsedDist} km × ${factor} = ${result.caloriesBurned} kkal (${paceHint}).`
    );
  };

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
    if (nextCategory !== "CARDIO") {
      setCalcHint(null);
    }
  };

  const handleDistanceInputChange = (value: string) => {
    setDistanceKm(value);
    applyAutoDistanceCalc({
      nextDistanceStr: value,
      nextKind: cardioKind,
      forceResetDuration: false,
      fillNameIfEmpty: false,
    });
  };

  const handleCardioKindChange = (nextKind: CardioActivityKind) => {
    setCardioKind(nextKind);
    if (distanceKm.trim() !== "") {
      applyAutoDistanceCalc({
        nextDistanceStr: distanceKm,
        nextKind,
        forceResetDuration: !durationManual,
        fillNameIfEmpty: false,
      });
    }
  };

  const handleExerciseNameChange = (nextName: string) => {
    setExerciseName(nextName);
    if (isCardio) {
      const inferred = inferCardioKindFromName(nextName);
      if (inferred && inferred !== cardioKind) {
        setCardioKind(inferred);
        if (distanceKm.trim() !== "") {
          applyAutoDistanceCalc({
            nextDistanceStr: distanceKm,
            nextKind: inferred,
            forceResetDuration: !durationManual,
            fillNameIfEmpty: false,
          });
        }
      }
    }
  };

  const handleAnalyzeWithAi = async () => {
    if (!aiQuery.trim() && !selectedFile) {
      setAiError(
        "Upload screenshot Strava/smartwatch atau tulis aktivitas latihanmu terlebih dahulu."
      );
      return;
    }

    setIsAnalyzing(true);
    setAiError(null);
    setError(null);

    try {
      let imageBase64: string | undefined;
      if (selectedFile) {
        imageBase64 = await fileToCompressedDataUrl(selectedFile);
      }

      const res = await fetch("/api/analyze-workout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: aiQuery.trim() || undefined,
          imageBase64,
        }),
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
      setDurationMinutes(String(analyzed.durationMinutes));
      setCaloriesBurned(String(analyzed.caloriesBurned));
      setDurationManual(true);
      setCalcHint(null);

      if (analyzed.category === "CARDIO") {
        const inferred = inferCardioKindFromName(analyzed.exerciseName);
        if (inferred) setCardioKind(inferred);
        setDistanceKm(
          analyzed.distanceKm !== null &&
            analyzed.distanceKm !== undefined &&
            analyzed.distanceKm > 0
            ? String(analyzed.distanceKm)
            : ""
        );
      } else {
        setDistanceKm("");
      }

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

  const applyPreset = (preset: QuickWorkoutPreset) => {
    setCategory(preset.category);
    setAiNote(null);
    setError(null);

    if (
      preset.category === "CARDIO" &&
      preset.distanceKm &&
      preset.cardioKind
    ) {
      const scaled = calculateCardioByDistance({
        kind: preset.cardioKind,
        distanceKm: preset.distanceKm,
        weightKg: effectiveWeightKg,
      });
      setCardioKind(preset.cardioKind);
      setDistanceKm(String(preset.distanceKm));
      setExerciseName(scaled.suggestedName);
      setDurationMinutes(String(scaled.durationMinutes));
      setCaloriesBurned(String(scaled.caloriesBurned));
      setDurationManual(false);
      setSets("");
      setReps("");
      setWeightKg("");
      setCalcHint(
        `Disesuaikan otomatis untuk berat badan ${effectiveWeightKg} kg (${scaled.durationMinutes} mnt, ${scaled.caloriesBurned} kkal).`
      );
      return;
    }

    setExerciseName(preset.exerciseName);
    setDistanceKm("");
    setCalcHint(null);
    setDurationMinutes(String(preset.durationMinutes));
    setCaloriesBurned(String(preset.caloriesBurned));
    setDurationManual(true);

    if (preset.category === "STRENGTH") {
      setSets(preset.sets !== null ? String(preset.sets) : "");
      setReps(preset.reps !== null ? String(preset.reps) : "");
      setWeightKg(preset.weightKg !== null ? String(preset.weightKg) : "");
    } else {
      setSets("");
      setReps("");
      setWeightKg("");
    }
  };

  const resetForm = () => {
    setAiQuery("");
    clearSelectedImage();
    setAiNote(null);
    setAiError(null);
    setExerciseName("");
    setCategory("CARDIO");
    setCardioKind("RUNNING");
    setDistanceKm("");
    setDurationManual(false);
    setSets("4");
    setReps("10");
    setWeightKg("");
    setDurationMinutes("");
    setCaloriesBurned("");
    setCalcHint(null);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!exerciseName.trim()) {
      setError(
        "Masukkan nama latihan, pilih preset, atau gunakan Analisa Latihan AI terlebih dahulu."
      );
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
                Upload screenshot Strava/smartwatch, ketik aktivitas, atau hitung otomatis dari jarak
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

        {/* Bar Analisa AI (Upload Screenshot Strava / Ketik Aktivitas) */}
        <div className="mt-4 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/90 via-slate-50 to-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-950">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              Analisa Latihan AI (Screenshot Strava / Teks)
            </p>
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200">
                Gemini 3.5 Flash-Lite
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200 tabular-nums">
                BB {effectiveWeightKg} kg
              </span>
            </div>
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
                placeholder="Contoh: lari 5 km 30 menit, bersepeda 12 km santai..."
                disabled={isAnalyzing}
                className="flex-1 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzing}
                title="Upload Screenshot Strava / Foto Latihan"
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                  selectedFile
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-indigo-200 bg-white text-indigo-800 hover:bg-indigo-50"
                }`}
              >
                <ImagePlus className="h-4 w-4" />
                <span className="hidden sm:inline">Screenshot</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Upload Screenshot Strava / Foto Latihan"
              />
            </div>

            {!previewUrl && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzing}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-white/80 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:border-indigo-500 hover:bg-indigo-50/60"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Upload Screenshot Strava / Foto Latihan (Garmin, Apple Watch, Mi Fitness)</span>
              </button>
            )}

            {previewUrl && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-white p-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Pratinjau screenshot latihan"
                    className="h-12 w-12 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-800">
                      {selectedFile?.name || "Screenshot latihan siap dianalisa"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Klik Analisa Latihan AI untuk ekstrak jarak, waktu &amp; kalori otomatis
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearSelectedImage}
                  aria-label="Hapus screenshot"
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
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menganalisis Aktivitas dengan Gemini AI...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Analisa Latihan AI</span>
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
                  Hasil Analisa AI terisi otomatis:
                </p>
                <p className="mt-0.5 leading-relaxed">{aiNote}</p>
              </div>
            </div>
          )}
        </div>

        {/* Preset Cepat (termasuk Lari 3 km, Lari 5 km, Bersepeda 10 km) */}
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            Preset Cepat (Kalori Menyesuaikan BB {effectiveWeightKg} kg)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_WORKOUT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-left text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-4 space-y-4 border-t border-slate-100 pt-4"
        >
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
              onChange={(e) => handleExerciseNameChange(e.target.value)}
              placeholder="Contoh: Bersepeda (10 km) atau Lari (5 km)"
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

          {/* Kalkulator Otomatis Jarak untuk Kardio (Lari / Bersepeda) */}
          {isCardio && (
            <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/50 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-950">
                  <Route className="h-3.5 w-3.5 text-emerald-600" />
                  Kalkulator Otomatis Jarak (Lari / Bersepeda)
                </p>
                <div className="inline-flex rounded-lg border border-emerald-200 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => handleCardioKindChange("RUNNING")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                      cardioKind === "RUNNING"
                        ? "bg-slate-950 text-white"
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    <Footprints className="h-3 w-3" />
                    <span>Lari</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCardioKindChange("CYCLING")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                      cardioKind === "CYCLING"
                        ? "bg-slate-950 text-white"
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    <Bike className="h-3 w-3" />
                    <span>Bersepeda</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="workout-distance"
                    className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-emerald-800"
                  >
                    Jarak (KM) — Opsional
                  </label>
                  <input
                    id="workout-distance"
                    type="number"
                    min={0}
                    max={500}
                    step="0.1"
                    value={distanceKm}
                    onChange={(e) => handleDistanceInputChange(e.target.value)}
                    placeholder={cardioKind === "RUNNING" ? "5.0" : "10.0"}
                    className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    applyAutoDistanceCalc({
                      nextDistanceStr: distanceKm,
                      nextKind: cardioKind,
                      forceResetDuration: true,
                      fillNameIfEmpty: true,
                    })
                  }
                  disabled={!distanceKm || Number(distanceKm) <= 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span>Hitung Otomatis</span>
                </button>
              </div>

              {calcHint && (
                <p className="text-[11px] font-medium text-emerald-800">
                  {calcHint}
                </p>
              )}
            </div>
          )}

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
            <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
              Mode{" "}
              <strong className="text-slate-900">
                {category === "CARDIO" ? "Kardio" : "Mobilitas"}
              </strong>{" "}
              aktif — kolom set/repetisi/beban disembunyikan otomatis.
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
                onChange={(e) => {
                  setDurationMinutes(e.target.value);
                  setDurationManual(e.target.value.trim() !== "");
                }}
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
                placeholder="250"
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
