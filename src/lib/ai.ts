import { createGoogleGenerativeAI } from "@ai-sdk/google";

export const GEMINI_MODEL_ID = "gemini-3.5-flash-lite" as const;
export const GEMINI_MODEL_LABEL = "Gemini 3.5 Flash-Lite" as const;

export function getGeminiApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
}

export function getGoogleProvider() {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY belum dikonfigurasi di file .env. Silakan tambahkan kunci API Gemini terlebih dahulu."
    );
  }

  return createGoogleGenerativeAI({
    apiKey,
  });
}

/**
 * Helper terpusat untuk semua panggilan Gemini AI (streamText & generateObject).
 */
export function getGeminiModel() {
  const google = getGoogleProvider();
  return google(GEMINI_MODEL_ID);
}
