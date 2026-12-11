import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { AppNavbar } from "@/components/AppNavbar";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "AI FIT — Pelacak Diet, Latihan & AI Coach Gemini",
  description:
    "Aplikasi pelacak diet (cutting, bulking, maintenance), latihan, hidrasi, dan tidur dengan Gemini AI Coach dalam Bahasa Indonesia.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakartaSans.variable}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-emerald-200 selection:text-slate-950">
        <AppNavbar />
        <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6 md:pb-12">
          {children}
        </main>
      </body>
    </html>
  );
}
