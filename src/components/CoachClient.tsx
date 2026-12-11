"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Droplets,
  Dumbbell,
  Flame,
  Loader2,
  Moon,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  User,
  Wand2,
} from "lucide-react";
import { PlanGeneratorCard } from "@/components/PlanGeneratorCard";
import type { FitnessContextSnapshot } from "@/lib/fitness-data";
import { getGoalShortLabel } from "@/lib/nutrition";

interface CoachClientProps {
  snapshot: FitnessContextSnapshot;
  hasGeminiKey: boolean;
}

const QUICK_PROMPTS = [
  "Evaluasi asupan kalori dan makro saya hari ini — apa yang masih kurang?",
  "Berikan 2 ide makan malam khas Indonesia yang pas dengan sisa kalori & protein saya.",
  "Melihat durasi tidur dan latihan hari ini, apakah aman saya latihan beban berat?",
  "Susun strategi hidrasi dan pemulihan terbaik untuk sisa hari ini.",
];

function extractMessageText(message: UIMessage): string {
  return message.parts
    .filter(
      (part): part is Extract<(typeof message.parts)[number], { type: "text" }> =>
        part.type === "text"
    )
    .map((part) => part.text)
    .join("");
}

/**
 * Merender teks markdown sederhana (tebal **...**, baris baru, daftar poin) secara aman tanpa HTML mentah.
 */
function FormattedCoachText({ content }: { content: string }) {
  const lines = content.split("\n");

  const renderInlineBold = (text: string) => {
    const segments = text.split(/(\*\*[^*]+\*\*)/g);
    return segments.map((segment, index) => {
      if (segment.startsWith("**") && segment.endsWith("**")) {
        return (
          <strong key={index} className="font-bold text-slate-950">
            {segment.slice(2, -2)}
          </strong>
        );
      }
      return <span key={index}>{segment}</span>;
    });
  };

  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={index} className="h-1.5" />;
        }
        if (trimmed.startsWith("### ")) {
          return (
            <h4 key={index} className="pt-1 text-sm font-extrabold text-slate-950">
              {renderInlineBold(trimmed.slice(4))}
            </h4>
          );
        }
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <p className="flex-1">{renderInlineBold(trimmed.slice(2))}</p>
            </div>
          );
        }
        return <p key={index}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

export function CoachClient({ snapshot, hasGeminiKey }: CoachClientProps) {
  const { profile, summary, dateKey, formattedDate, dbConnected, dbError } =
    snapshot;

  const [input, setInput] = useState("");
  const [activeMobileTab, setActiveMobileTab] = useState<"chat" | "planner">(
    "chat"
  );
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: { dateKey },
      }),
    [dateKey]
  );

  const { messages, sendMessage, status, stop, error, setMessages, clearError } =
    useChat({
      id: `coach-${dateKey}`,
      transport,
    });

  const isBusy = status === "submitted" || status === "streaming";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  const handleSend = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || isBusy) return;
    setInput("");
    clearError();
    await sendMessage({ text: content });
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSend();
  };

  return (
    <div className="space-y-6">
      {!hasGeminiKey && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="text-xs leading-relaxed sm:text-sm">
            <p className="font-bold">GEMINI_API_KEY Belum Ditemukan</p>
            <p className="mt-0.5 text-amber-800">
              Tambahkan <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">GEMINI_API_KEY</code> di file <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">.env</code> untuk mengaktifkan obrolan streaming dan generator rencana 1-klik Gemini 3.5 Flash-Lite.
            </p>
          </div>
        </div>
      )}

      {!dbConnected && dbError && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{dbError}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Dasbor</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              AI Fitness &amp; Lifestyle Coach
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
              <Sparkles className="h-3.5 w-3.5" />
              Berbasis Data Hari Ini
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Semua jawaban Gemini disesuaikan langsung dengan profil, sisa makro, latihan, hidrasi, dan tidurmu pada {formattedDate}.
          </p>
        </div>

        {/* Switcher Tab Mobile */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setActiveMobileTab("chat")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              activeMobileTab === "chat"
                ? "bg-slate-950 text-white"
                : "text-slate-600"
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            <span>Obrolan Coach</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMobileTab("planner")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              activeMobileTab === "planner"
                ? "bg-slate-950 text-white"
                : "text-slate-600"
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>Rencana 1-Klik</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Konteks Real-Time yang dibaca Gemini */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Program
          </p>
          <p className="mt-1 text-sm font-extrabold text-slate-950">
            {getGoalShortLabel(profile.goal)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            Target {profile.dailyCalories} kkal
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Flame className="h-3 w-3 text-emerald-500" />
            Sisa Kalori
          </p>
          <p
            className={`mt-1 text-sm font-extrabold tabular-nums ${
              summary.remainingCalories < 0
                ? "text-rose-600"
                : "text-slate-950"
            }`}
          >
            {summary.remainingCalories >= 0
              ? `${summary.remainingCalories} kkal`
              : `Lebih ${Math.abs(summary.remainingCalories)} kkal`}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            Masuk {summary.consumedCalories} kkal
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-500">
            Sisa Protein
          </p>
          <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-950">
            {Math.max(0, summary.remainingProtein)}g
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {summary.consumedProtein} / {profile.proteinGrams}g
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-sky-600">
            <Droplets className="h-3 w-3" />
            Hidrasi
          </p>
          <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-950">
            {summary.waterMl} ml
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {summary.waterProgressPct}% dari {summary.waterTargetMl} ml
          </p>
        </div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:col-span-1">
          <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-indigo-600">
            <Moon className="h-3 w-3" />
            Tidur &amp; Latihan
          </p>
          <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-950">
            {summary.sleepHours > 0 ? `${summary.sleepHours} jam` : "Belum diisi"}
          </p>
          <p className="flex items-center gap-1 text-[11px] text-slate-500">
            <Dumbbell className="h-3 w-3" />
            {summary.workoutCount} sesi ({summary.caloriesBurned} kkal)
          </p>
        </div>
      </section>

      {/* Area Utama: Obrolan Streaming + Generator Rencana 1-Klik */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Panel Obrolan Streaming */}
        <section
          className={`flex h-[640px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs lg:col-span-7 ${
            activeMobileTab === "chat" ? "flex" : "hidden lg:flex"
          }`}
        >
          {/* Header Chat */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-950 px-5 py-4 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-400/30">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold">AI Fit Coach</h2>
                <p className="text-[11px] text-slate-400">
                  Gemini 3.5 Flash-Lite · Konteks otomatis tersinkronisasi
                </p>
              </div>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  stop();
                  setMessages([]);
                  clearError();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Mulai Ulang</span>
              </button>
            )}
          </div>

          {/* Daftar Pesan */}
          <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/50 p-4 sm:p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs">
                  <div className="flex items-center gap-2 text-emerald-700">
                    <Sparkles className="h-4 w-4" />
                    <span className="text-xs font-extrabold uppercase tracking-wider">
                      Siap Membantu, {profile.name}!
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    Saya sudah membaca progresmu hari ini:{" "}
                    <strong className="text-slate-950">
                      {summary.consumedCalories}/{profile.dailyCalories} kkal
                    </strong>
                    , protein{" "}
                    <strong className="text-slate-950">
                      {summary.consumedProtein}/{profile.proteinGrams}g
                    </strong>
                    , air{" "}
                    <strong className="text-slate-950">
                      {summary.waterMl} ml
                    </strong>
                    , dan tidur{" "}
                    <strong className="text-slate-950">
                      {summary.sleepHours > 0
                        ? `${summary.sleepHours} jam (${summary.sleepRecovery.label})`
                        : "belum dicatat"}
                    </strong>
                    . Tanyakan apa saja soal diet, latihan, atau pemulihanmu!
                  </p>
                </div>

                <div>
                  <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Pertanyaan Cepat
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {QUICK_PROMPTS.map((promptText) => (
                      <button
                        key={promptText}
                        type="button"
                        onClick={() => handleSend(promptText)}
                        disabled={isBusy}
                        className="rounded-2xl border border-slate-200 bg-white p-3.5 text-left text-xs font-semibold leading-relaxed text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-slate-950 disabled:opacity-50"
                      >
                        {promptText}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {messages.map((message) => {
                  const isUser = message.role === "user";
                  const text = extractMessageText(message);

                  return (
                    <div
                      key={message.id}
                      className={`flex items-start gap-2.5 ${
                        isUser ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isUser
                            ? "bg-slate-950 text-white"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {isUser ? (
                          <User className="h-4 w-4" />
                        ) : (
                          <Bot className="h-4 w-4" />
                        )}
                      </div>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-2xs ${
                          isUser
                            ? "bg-slate-950 text-white"
                            : "border border-slate-200 bg-white text-slate-800"
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap text-sm leading-relaxed">
                            {text}
                          </p>
                        ) : (
                          <FormattedCoachText content={text} />
                        )}
                      </div>
                    </div>
                  );
                })}

                {status === "submitted" && (
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                      <Bot className="h-4 w-4" />
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                      <span>AI Coach sedang menganalisis data hari ini...</span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {error && (
            <div className="border-t border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
              Gagal mendapatkan respons AI: {error.message}
            </div>
          )}

          {/* Input Chat */}
          <form
            onSubmit={handleFormSubmit}
            className="border-t border-slate-200 bg-white p-3.5"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Tulis pertanyaan diet, latihan, atau pemulihanmu..."
                disabled={isBusy}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60"
              />
              {isBusy ? (
                <button
                  type="button"
                  onClick={() => stop()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Hentikan</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Kirim</span>
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Panel Generator Rencana 1-Klik AI */}
        <div
          className={`lg:col-span-5 ${
            activeMobileTab === "planner" ? "block" : "hidden lg:block"
          }`}
        >
          <PlanGeneratorCard
            dateKey={dateKey}
            remainingCalories={summary.remainingCalories}
            remainingProtein={summary.remainingProtein}
            sleepHours={summary.sleepHours}
            compact
          />
        </div>
      </div>
    </div>
  );
}
