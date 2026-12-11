"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Loader2,
  Scale,
  TrendingDown,
  TrendingUp,
  Minus,
} from "lucide-react";
import { logWeightAction } from "@/app/actions";
import { formatShortIndonesianDate } from "@/lib/date";
import type { SerializedWeightLog } from "@/lib/fitness-data";

interface WeightTrendCardProps {
  dateKey: string;
  currentWeightKg: number;
  targetWeightKg: number;
  weightLogs: SerializedWeightLog[];
  onSuccessMessage?: (message: string) => void;
  onErrorMessage?: (message: string) => void;
}

export function WeightTrendCard({
  dateKey,
  currentWeightKg,
  targetWeightKg,
  weightLogs,
  onSuccessMessage,
  onErrorMessage,
}: WeightTrendCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const existingForDate = weightLogs.find((item) => item.date === dateKey);
  const [weightInput, setWeightInput] = useState(
    String(existingForDate?.weightKg ?? currentWeightKg)
  );

  useEffect(() => {
    const match = weightLogs.find((item) => item.date === dateKey);
    setWeightInput(String(match?.weightKg ?? currentWeightKg));
  }, [dateKey, currentWeightKg, weightLogs]);

  const handleLogWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(weightInput.replace(",", "."));
    if (!Number.isFinite(numeric) || numeric < 30 || numeric > 250) {
      onErrorMessage?.("Masukkan berat badan yang valid (30–250 kg).");
      return;
    }

    startTransition(async () => {
      const result = await logWeightAction({
        dateKey,
        weightKg: numeric,
      });

      if (!result.success) {
        onErrorMessage?.(result.message);
        return;
      }

      onSuccessMessage?.(result.message);
      router.refresh();
    });
  };

  // Siapkan titik grafik (maksimal 10 catatan terakhir)
  const chartPoints = weightLogs.slice(-10);
  const latestWeight =
    chartPoints.length > 0
      ? chartPoints[chartPoints.length - 1].weightKg
      : currentWeightKg;
  const firstWeight =
    chartPoints.length > 0 ? chartPoints[0].weightKg : currentWeightKg;
  const deltaKg = Number((latestWeight - firstWeight).toFixed(1));
  const remainingToTarget = Number((targetWeightKg - latestWeight).toFixed(1));

  // Koordinat SVG responsif
  const svgWidth = 340;
  const svgHeight = 96;
  const padX = 16;
  const padY = 14;

  const allValues = [
    ...chartPoints.map((p) => p.weightKg),
    ...(chartPoints.length > 0 ? [targetWeightKg] : []),
  ];
  const minVal =
    allValues.length > 0 ? Math.min(...allValues) - 0.6 : currentWeightKg - 2;
  const maxVal =
    allValues.length > 0 ? Math.max(...allValues) + 0.6 : currentWeightKg + 2;
  const range = Math.max(0.5, maxVal - minVal);

  const getY = (val: number) =>
    svgHeight - padY - ((val - minVal) / range) * (svgHeight - padY * 2);

  const coords = chartPoints.map((point, index) => {
    const x =
      chartPoints.length === 1
        ? svgWidth / 2
        : padX +
          (index / (chartPoints.length - 1)) * (svgWidth - padX * 2);
    const y = getY(point.weightKg);
    return { ...point, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const areaPath =
    coords.length >= 2
      ? `M ${coords[0].x},${svgHeight - padY} ` +
        coords.map((c) => `L ${c.x},${c.y}`).join(" ") +
        ` L ${coords[coords.length - 1].x},${svgHeight - padY} Z`
      : "";

  const targetY = getY(targetWeightKg);

  return (
    <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Scale className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-950">
              Tren Berat Badan
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              Saat ini <strong className="text-slate-800">{latestWeight} kg</strong>{" "}
              · Target <strong className="text-emerald-700">{targetWeightKg} kg</strong>
            </p>
          </div>
        </div>

        {chartPoints.length >= 2 ? (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold tabular-nums ${
              deltaKg < 0
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                : deltaKg > 0
                  ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                  : "bg-slate-100 text-slate-600"
            }`}
          >
            {deltaKg < 0 ? (
              <TrendingDown className="h-3.5 w-3.5" />
            ) : deltaKg > 0 ? (
              <TrendingUp className="h-3.5 w-3.5" />
            ) : (
              <Minus className="h-3.5 w-3.5" />
            )}
            <span>
              {deltaKg > 0 ? `+${deltaKg}` : deltaKg} kg ({chartPoints.length} log)
            </span>
          </span>
        ) : (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 tabular-nums">
            {remainingToTarget === 0
              ? "Target tercapai"
              : `Selisih ${remainingToTarget > 0 ? "+" : ""}${remainingToTarget} kg`}
          </span>
        )}
      </div>

      {/* Mini Grafik Tren SVG */}
      <div className="my-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
        {coords.length === 0 ? (
          <div className="flex h-[96px] flex-col items-center justify-center text-center">
            <p className="text-xs font-bold text-slate-600">
              Belum ada riwayat berat badan tercatat
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Catat beratmu hari ini untuk mulai melihat grafik progres otomatis.
            </p>
          </div>
        ) : (
          <div>
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="h-[96px] w-full overflow-visible"
              role="img"
              aria-label="Grafik tren berat badan"
            >
              <defs>
                <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Garis Referensi Target */}
              <line
                x1={padX}
                y1={targetY}
                x2={svgWidth - padX}
                y2={targetY}
                stroke="#94a3b8"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text
                x={svgWidth - padX}
                y={Math.max(10, targetY - 4)}
                textAnchor="end"
                className="fill-slate-400 text-[9px] font-semibold"
              >
                Target {targetWeightKg} kg
              </text>

              {/* Area di bawah garis */}
              {areaPath && (
                <path d={areaPath} fill="url(#weightAreaGrad)" />
              )}

              {/* Garis Tren */}
              {coords.length >= 2 && (
                <polyline
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polylinePoints}
                />
              )}

              {/* Titik Data */}
              {coords.map((c, idx) => {
                const isLast = idx === coords.length - 1;
                return (
                  <g key={c.id}>
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isLast ? 4.5 : 3}
                      className={
                        isLast
                          ? "fill-emerald-600 stroke-white stroke-2"
                          : "fill-white stroke-emerald-600 stroke-2"
                      }
                    >
                      <title>{`${c.date}: ${c.weightKg} kg`}</title>
                    </circle>
                  </g>
                );
              })}
            </svg>

            <div className="mt-1 flex items-center justify-between text-[10px] font-semibold text-slate-400 tabular-nums">
              <span>
                {formatShortIndonesianDate(coords[0].date)} ({coords[0].weightKg}{" "}
                kg)
              </span>
              {coords.length > 1 && (
                <span className="text-emerald-700">
                  {formatShortIndonesianDate(coords[coords.length - 1].date)} (
                  {coords[coords.length - 1].weightKg} kg)
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Input Cepat 1-Klik: Catat Berat Hari Ini */}
      <form onSubmit={handleLogWeight} className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            type="number"
            min={30}
            max={250}
            step="0.1"
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            aria-label="Catat berat badan hari ini (kg)"
            placeholder="70.5"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-3 pr-10 text-sm font-bold tabular-nums text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
            kg
          </span>
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-extrabold text-white shadow-2xs transition hover:bg-slate-800 disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Menyimpan...</span>
            </>
          ) : (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>Catat Berat</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
