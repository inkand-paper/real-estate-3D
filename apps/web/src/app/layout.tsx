import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = {
  title: "PropView3D — Verified 3D Real Estate Unit Selection & Booking",
  description:
    "Explore verified apartment towers in interactive 3D, inspect schedule-verified unit areas, and reserve with escrow protection.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [locale, session] = await Promise.all([getLocale(), getSession()]);

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <Navbar
          locale={locale}
          user={
            session
              ? { name: session.name, email: session.email, role: session.role }
              : null
          }
        />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
        <footer className="mt-16 border-t border-[var(--border)] bg-[var(--surface)] py-8 text-xs text-[var(--muted)]">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <p className="font-semibold text-[var(--fg)]">PropView3D</p>
              <p>
                3D models are indicative visualizations. Signed floor plans and unit schedules are the source of truth.
              </p>
            </div>
            <div className="flex flex-wrap gap-4">
              <span>Escrow-protected booking tokens</span>
              <span>Security Disclosure: security@propview.bd</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
