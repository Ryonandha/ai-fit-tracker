const INDONESIA_TIMEZONE = "Asia/Jakarta";
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Mengembalikan tanggal hari ini dalam format YYYY-MM-DD (zona waktu WIB / Asia/Jakarta).
 */
export function getTodayDateKey(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: INDONESIA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

export function isValidDateKey(value?: string | null): value is string {
  if (!value || !DATE_KEY_REGEX.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function normalizeDateKey(value?: string | null): string {
  return isValidDateKey(value) ? value : getTodayDateKey();
}

/**
 * Mengonversi YYYY-MM-DD ke Date UTC tengah malam agar cocok dengan kolom PostgreSQL @db.Date.
 */
export function dateKeyToUtcDate(dateKey: string): Date {
  const safeKey = normalizeDateKey(dateKey);
  return new Date(`${safeKey}T00:00:00.000Z`);
}

export function utcDateToDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const base = dateKeyToUtcDate(dateKey);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return utcDateToDateKey(base);
}

export function formatIndonesianDate(dateKey: string): string {
  const safeKey = normalizeDateKey(dateKey);
  const date = new Date(`${safeKey}T12:00:00.000Z`);
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatShortIndonesianDate(dateKey: string): string {
  const safeKey = normalizeDateKey(dateKey);
  const date = new Date(`${safeKey}T12:00:00.000Z`);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export type IndonesianTimeOfDay = "Pagi" | "Siang" | "Sore" | "Malam";

/**
 * Mengembalikan jam lokal Indonesia (WIB / Asia/Jakarta), periode hari (Pagi/Siang/Sore/Malam),
 * serta waktu makan bawaan sesuai jam saat ini.
 */
export function getCurrentWibTimeInfo(): {
  hour: number;
  formattedTime: string;
  timeOfDay: IndonesianTimeOfDay;
  defaultMealType: "SARAPAN" | "MAKAN_SIANG" | "MAKAN_MALAM" | "CAMILAN";
} {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: INDONESIA_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "12");
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  const formattedTime = `${String(hour).padStart(2, "0")}:${minute} WIB`;

  let timeOfDay: IndonesianTimeOfDay = "Siang";
  if (hour >= 4 && hour <= 10) {
    timeOfDay = "Pagi";
  } else if (hour >= 11 && hour <= 14) {
    timeOfDay = "Siang";
  } else if (hour >= 15 && hour <= 17) {
    timeOfDay = "Sore";
  } else {
    timeOfDay = "Malam";
  }

  let defaultMealType: "SARAPAN" | "MAKAN_SIANG" | "MAKAN_MALAM" | "CAMILAN" =
    "MAKAN_SIANG";
  if (hour >= 4 && hour <= 10) {
    defaultMealType = "SARAPAN";
  } else if (hour >= 11 && hour <= 14) {
    defaultMealType = "MAKAN_SIANG";
  } else if (hour >= 18 && hour <= 21) {
    defaultMealType = "MAKAN_MALAM";
  } else {
    defaultMealType = "CAMILAN";
  }

  return { hour, formattedTime, timeOfDay, defaultMealType };
}
