import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { NextResponse } from "next/server";
import { getGeminiApiKey, getGeminiModel } from "@/lib/ai";
import { buildCoachSystemPrompt, getFitnessSnapshot } from "@/lib/fitness-data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    if (!getGeminiApiKey()) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY belum diatur di environment (.env). Tambahkan kunci API Gemini untuk mengaktifkan AI Coach.",
        },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      messages?: UIMessage[];
      dateKey?: string;
    };

    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (messages.length === 0) {
      return NextResponse.json(
        { error: "Pesan percakapan tidak boleh kosong." },
        { status: 400 }
      );
    }

    // Ambil profil & log harian terbaru dari PostgreSQL sebelum memanggil Gemini
    const snapshot = await getFitnessSnapshot(body.dateKey);
    const systemPrompt = buildCoachSystemPrompt(snapshot);

    const result = streamText({
      model: getGeminiModel(),
      system: systemPrompt,
      messages: convertToModelMessages(messages),
      temperature: 0.7,
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error("[POST /api/chat] Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan saat menghubungi AI Coach.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
