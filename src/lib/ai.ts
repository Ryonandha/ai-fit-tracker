import { createGoogleGenerativeAI } from "@ai-sdk/google";

export const GEMINI_MODEL_ID = "gemini-2.5-flash";

export function getGeminiApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
}

export function getGeminiModel() {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY belum dikonfigurasi di file .env. Silakan tambahkan kunci API Gemini terlebih dahulu."
    );
  }

  const googleProvider = createGoogleGenerativeAI({
    apiKey,
  });

  return googleProvider(GEMINI_MODEL_ID);
}
