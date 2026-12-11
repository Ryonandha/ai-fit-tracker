import { DashboardClient } from "@/components/DashboardClient";
import { getTodayDateKey } from "@/lib/date";
import { getFitnessSnapshot } from "@/lib/fitness-data";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const todayDateKey = getTodayDateKey();
  const snapshot = await getFitnessSnapshot(params.date ?? todayDateKey);

  return <DashboardClient snapshot={snapshot} todayDateKey={todayDateKey} />;
}
