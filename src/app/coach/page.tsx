import { CoachClient } from "@/components/CoachClient";
import { getGeminiApiKey } from "@/lib/ai";
import { getTodayDateKey } from "@/lib/date";
import { getFitnessSnapshot } from "@/lib/fitness-data";

export const dynamic = "force-dynamic";

interface CoachPageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function CoachPage({ searchParams }: CoachPageProps) {
  const params = await searchParams;
  const snapshot = await getFitnessSnapshot(params.date ?? getTodayDateKey());
  const hasGeminiKey = Boolean(getGeminiApiKey());

  return <CoachClient snapshot={snapshot} hasGeminiKey={hasGeminiKey} />;
}
