import { ProfileFormClient } from "@/components/ProfileFormClient";
import { getFitnessSnapshot } from "@/lib/fitness-data";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const snapshot = await getFitnessSnapshot();

  return (
    <ProfileFormClient
      profile={snapshot.profile}
      dbConnected={snapshot.dbConnected}
      dbError={snapshot.dbError}
    />
  );
}
