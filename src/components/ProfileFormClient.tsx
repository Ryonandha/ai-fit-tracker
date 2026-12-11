"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  Loader2,
  MapPin,
  Save,
  Scale,
  Sparkles,
  Target,
  User,
  UtensilsCrossed,
} from "lucide-react";
import { saveUserProfileAction } from "@/app/actions";
import type { SerializedProfile } from "@/lib/fitness-data";
import {
  ACTIVITY_LEVEL_OPTIONS,
  ActivityLevelType,
  calculateNutritionTargets,
  FITNESS_LEVEL_OPTIONS,
  FitnessGoalType,
  FitnessLevelType,
  GENDER_OPTIONS,
  GenderType,
  getFitnessLevelLabel,
  getWorkoutEnvironmentLabel,
  GOAL_OPTIONS,
  HABIT_TAG_OPTIONS,
  parseHabitTags,
  PREFERRED_DURATION_OPTIONS,
  serializeHabitTags,
  WORKOUT_ENVIRONMENT_OPTIONS,
  WorkoutEnvironmentType,
} from "@/lib/nutrition";

interface ProfileFormClientProps {
  profile: SerializedProfile;
  dbConnected: boolean;
  dbError: string | null;
}

export function ProfileFormClient({
  profile,
  dbConnected,
  dbError,
}: ProfileFormClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState(profile.name);
  const [gender, setGender] = useState<GenderType>(profile.gender);
  const [age, setAge] = useState(String(profile.age));
  const [heightCm, setHeightCm] = useState(String(profile.heightCm));
  const [weightKg, setWeightKg] = useState(String(profile.weightKg));
  const [targetWeightKg, setTargetWeightKg] = useState(
    String(profile.targetWeightKg)
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevelType>(
    profile.activityLevel
  );
  const [goal, setGoal] = useState<FitnessGoalType>(profile.goal);

  // Kebiasaan & Preferensi Olahraga
  const [fitnessLevel, setFitnessLevel] = useState<FitnessLevelType>(
    profile.fitnessLevel
  );
  const [workoutEnvironment, setWorkoutEnvironment] =
    useState<WorkoutEnvironmentType>(profile.workoutEnvironment);
  const [preferredDurationMin, setPreferredDurationMin] = useState<number>(
    profile.preferredDurationMin || 30
  );
  const [selectedHabits, setSelectedHabits] = useState<string[]>(() =>
    parseHabitTags(profile.habitTags)
  );
  const [dietaryNotes, setDietaryNotes] = useState(profile.dietaryNotes ?? "");

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const liveTargets = useMemo(() => {
    const safeAge = Math.min(100, Math.max(13, Number(age) || 25));
    const safeHeight = Math.min(250, Math.max(100, Number(heightCm) || 170));
    const safeWeight = Math.min(250, Math.max(30, Number(weightKg) || 70));

    return calculateNutritionTargets({
      gender,
      age: safeAge,
      heightCm: safeHeight,
      weightKg: safeWeight,
      activityLevel,
      goal,
    });
  }, [gender, age, heightCm, weightKg, activityLevel, goal]);

  const weightDiff = Number(
    ((Number(targetWeightKg) || 0) - (Number(weightKg) || 0)).toFixed(1)
  );

  const toggleHabit = (tag: string) => {
    setSelectedHabits((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const result = await saveUserProfileAction({
        name: name.trim(),
        gender,
        age: Number(age),
        heightCm: Number(heightCm),
        weightKg: Number(weightKg),
        targetWeightKg: Number(targetWeightKg),
        activityLevel,
        goal,
        fitnessLevel,
        workoutEnvironment,
        preferredDurationMin,
        habitTags: serializeHabitTags(selectedHabits),
        dietaryNotes: dietaryNotes.trim(),
      });

      setFeedback({
        type: result.success ? "success" : "error",
        text: result.message,
      });

      if (result.success) {
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-6">
      {!dbConnected && dbError && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="text-xs leading-relaxed sm:text-sm">
            <p className="font-bold">Database Belum Terhubung</p>
            <p className="mt-0.5 text-amber-800">{dbError}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Dasbor</span>
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            Profil, Kebiasaan &amp; Target Nutrisi
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Target kalori dihitung otomatis (Mifflin-St Jeor), berat hari ini dicatat ke grafik tren, dan seluruh preferensi dibaca langsung oleh Gemini AI Coach.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
          role="status"
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Konfigurasi */}
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7"
        >
          {/* Identitas & Metrik Tubuh */}
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-700">
              <User className="h-4 w-4 text-emerald-600" />
              Data Fisik Pengguna
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="profile-name"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Nama Lengkap / Panggilan
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Masukkan namamu"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Jenis Kelamin
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {GENDER_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setGender(option.value)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                        gender === option.value
                          ? "border-slate-950 bg-slate-950 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-age"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Usia (tahun)
                </label>
                <input
                  id="profile-age"
                  type="number"
                  required
                  min={13}
                  max={100}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-height"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Tinggi Badan (cm)
                </label>
                <input
                  id="profile-height"
                  type="number"
                  required
                  min={100}
                  max={250}
                  step="0.5"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="profile-weight"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                  >
                    Berat (kg)
                  </label>
                  <input
                    id="profile-weight"
                    type="number"
                    required
                    min={30}
                    max={250}
                    step="0.1"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-target-weight"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                  >
                    Target (kg)
                  </label>
                  <input
                    id="profile-target-weight"
                    type="number"
                    required
                    min={30}
                    max={250}
                    step="0.1"
                    value={targetWeightKg}
                    onChange={(e) => setTargetWeightKg(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Tingkat Aktivitas */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-700">
              <Flame className="h-4 w-4 text-orange-500" />
              Tingkat Aktivitas Harian
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {ACTIVITY_LEVEL_OPTIONS.map((option) => {
                const selected = activityLevel === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setActivityLevel(option.value)}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? "border-slate-950 bg-slate-950 text-white shadow-sm"
                        : "border-slate-200 bg-slate-50/60 text-slate-800 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold">
                        {option.label}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                          selected
                            ? "bg-white/15 text-emerald-300"
                            : "bg-white text-slate-500 ring-1 ring-slate-200"
                        }`}
                      >
                        ×{option.multiplier}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-[11px] leading-relaxed ${
                        selected ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tujuan Diet */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-700">
              <Target className="h-4 w-4 text-emerald-600" />
              Tujuan Program Diet
            </h2>
            <div className="grid gap-2.5">
              {GOAL_OPTIONS.map((option) => {
                const selected = goal === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setGoal(option.value)}
                    className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition ${
                      selected
                        ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-extrabold text-slate-950">
                        {option.label}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {option.description}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                        option.value === "CUTTING"
                          ? "bg-rose-100 text-rose-700"
                          : option.value === "BULKING"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-sky-100 text-sky-700"
                      }`}
                    >
                      {option.adjustmentText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kebiasaan & Preferensi Olahraga */}
          <div className="space-y-5 border-t border-slate-100 pt-5">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-700">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Kebiasaan &amp; Preferensi Olahraga
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Membantu AI Coach menyesuaikan intensitas latihan, pilihan alat, durasi, dan menu makan harianmu.
              </p>
            </div>

            {/* Pengalaman Olahraga */}
            <div>
              <span className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                <Dumbbell className="h-3.5 w-3.5 text-indigo-600" />
                Pengalaman Olahraga
              </span>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {FITNESS_LEVEL_OPTIONS.map((option) => {
                  const selected = fitnessLevel === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setFitnessLevel(option.value)}
                      className={`rounded-2xl border p-3.5 text-left transition ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
                          : "border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white"
                      }`}
                    >
                      <p className="text-xs font-extrabold text-slate-950">
                        {option.label}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                        {option.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lokasi & Alat */}
            <div>
              <span className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                Lokasi &amp; Alat Latihan
              </span>
              <div className="grid gap-2 sm:grid-cols-2">
                {WORKOUT_ENVIRONMENT_OPTIONS.map((option) => {
                  const selected = workoutEnvironment === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setWorkoutEnvironment(option.value)}
                      className={`rounded-2xl border p-3 text-left transition ${
                        selected
                          ? "border-slate-950 bg-slate-950 text-white shadow-xs"
                          : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <p className="text-xs font-extrabold">{option.label}</p>
                      <p
                        className={`mt-0.5 text-[11px] ${
                          selected ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        {option.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Durasi Latihan Ideal */}
            <div>
              <span className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                Durasi Latihan Ideal per Sesi
              </span>
              <div className="grid grid-cols-4 gap-2">
                {PREFERRED_DURATION_OPTIONS.map((minutes) => {
                  const selected = preferredDurationMin === minutes;
                  return (
                    <button
                      key={minutes}
                      type="button"
                      onClick={() => setPreferredDurationMin(minutes)}
                      className={`rounded-xl border py-2.5 text-xs font-extrabold tabular-nums transition ${
                        selected
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {minutes} mnt
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Multi-select Kebiasaan Harian */}
            <div>
              <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-600">
                Kebiasaan Harian (Boleh Pilih Lebih dari Satu)
              </span>
              <div className="flex flex-wrap gap-2">
                {HABIT_TAG_OPTIONS.map((tag) => {
                  const active = selectedHabits.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleHabit(tag)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                        active
                          ? "border-slate-950 bg-slate-950 text-white shadow-2xs"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Catatan Alergi & Preferensi Makanan */}
            <div>
              <label
                htmlFor="profile-dietary-notes"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600"
              >
                <UtensilsCrossed className="h-3.5 w-3.5 text-rose-500" />
                Catatan Alergi &amp; Preferensi Makanan (Opsional)
              </label>
              <textarea
                id="profile-dietary-notes"
                rows={2}
                value={dietaryNotes}
                onChange={(e) => setDietaryNotes(e.target.value)}
                placeholder="Contoh: Alergi seafood/udang, hindari susu sapi, lebih suka menu ayam/tempe, tidak makan daging babi..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-950 px-6 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menghitung &amp; Menyimpan...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 text-emerald-400" />
                  <span>Simpan &amp; Hitung Ulang Target</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Pratinjau Kalkulator Real-Time */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="sticky top-22 rounded-3xl bg-slate-950 p-6 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-emerald-400" />
                <h2 className="text-base font-extrabold">
                  Pratinjau Target Harian
                </h2>
              </div>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                Mifflin-St Jeor
              </span>
            </div>

            <div className="mt-5 rounded-2xl bg-white/5 p-4 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Target Kalori Harian
              </p>
              <p className="mt-1 text-4xl font-extrabold tabular-nums text-emerald-400">
                {liveTargets.dailyCalories.toLocaleString("id-ID")}
                <span className="ml-1.5 text-base font-semibold text-slate-300">
                  kkal
                </span>
              </p>
              <p className="mt-1.5 text-xs text-slate-400 tabular-nums">
                TDEE {liveTargets.tdee.toLocaleString("id-ID")} kkal{" "}
                {liveTargets.calorieAdjustment > 0
                  ? `+ ${liveTargets.calorieAdjustment} kkal (Bulking)`
                  : liveTargets.calorieAdjustment < 0
                    ? `- ${Math.abs(liveTargets.calorieAdjustment)} kkal (Cutting)`
                    : "+ 0 kkal (Maintenance)"}
              </p>
            </div>

            {/* BMR & TDEE */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/5 p-3.5">
                <p className="text-[11px] font-semibold text-slate-400">
                  BMR (Metabolisme Basal)
                </p>
                <p className="mt-1 text-lg font-extrabold tabular-nums">
                  {liveTargets.bmr.toLocaleString("id-ID")} kkal
                </p>
              </div>
              <div className="rounded-2xl bg-white/5 p-3.5">
                <p className="text-[11px] font-semibold text-slate-400">
                  TDEE (Kebutuhan Total)
                </p>
                <p className="mt-1 text-lg font-extrabold tabular-nums">
                  {liveTargets.tdee.toLocaleString("id-ID")} kkal
                </p>
              </div>
            </div>

            {/* Proporsi Makro */}
            <div className="mt-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Pembagian Makronutrisi Otomatis
              </p>

              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="bg-rose-500 transition-all"
                  style={{ width: `${liveTargets.macroRatios.proteinPct}%` }}
                />
                <div
                  className="bg-amber-400 transition-all"
                  style={{ width: `${liveTargets.macroRatios.carbsPct}%` }}
                />
                <div
                  className="bg-violet-500 transition-all"
                  style={{ width: `${liveTargets.macroRatios.fatPct}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-2xl bg-white/5 p-3">
                  <p className="text-[11px] font-bold text-rose-400">
                    Protein ({liveTargets.macroRatios.proteinPct}%)
                  </p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums">
                    {liveTargets.proteinGrams}g
                  </p>
                </div>
                <div className="rounded-2xl bg-white/5 p-3">
                  <p className="text-[11px] font-bold text-amber-400">
                    Karbo ({liveTargets.macroRatios.carbsPct}%)
                  </p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums">
                    {liveTargets.carbsGrams}g
                  </p>
                </div>
                <div className="rounded-2xl bg-white/5 p-3">
                  <p className="text-[11px] font-bold text-violet-400">
                    Lemak ({liveTargets.macroRatios.fatPct}%)
                  </p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums">
                    {liveTargets.fatGrams}g
                  </p>
                </div>
              </div>
            </div>

            {/* Ringkasan Personalisasi AI */}
            <div className="mt-5 space-y-2 rounded-2xl bg-white/5 p-4 text-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Konteks Personalisasi AI Coach
              </p>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white">
                  {getFitnessLevelLabel(fitnessLevel)}
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white">
                  {getWorkoutEnvironmentLabel(workoutEnvironment)}
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 tabular-nums">
                  {preferredDurationMin} menit/sesi
                </span>
              </div>
              {selectedHabits.length > 0 && (
                <p className="pt-1 text-[11px] leading-relaxed text-slate-300">
                  Kebiasaan: {selectedHabits.join(" · ")}
                </p>
              )}
            </div>

            {/* Metrik Tambahan: BMI & Hidrasi */}
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs">
              <div className="flex items-start gap-2">
                <Scale className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="text-slate-400">IMT (BMI)</p>
                  <p className="font-bold text-white tabular-nums">
                    {liveTargets.bmi} · {liveTargets.bmiCategory}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Selisih target:{" "}
                    {weightDiff === 0
                      ? "Sudah di target"
                      : `${weightDiff > 0 ? "+" : ""}${weightDiff} kg`}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                <div>
                  <p className="text-slate-400">Target Air Harian</p>
                  <p className="font-bold text-white tabular-nums">
                    {liveTargets.waterTargetMl.toLocaleString("id-ID")} ml
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    ±{(liveTargets.waterTargetMl / 250).toFixed(0)} gelas / hari
                  </p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
