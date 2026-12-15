import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Clock, FileText, ShieldCheck } from "lucide-react";
import { prisma } from "@propview/db";
import { formatBdt, formatDate, t } from "@propview/shared";
import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";

export const dynamic = "force-dynamic";

const LEGAL_STEPS = [
  { key: "TOKEN_ESCROWED", label: "1. Booking Token Escrowed" },
  { key: "TITLE_CHECK", label: "2. Title Verification (Partner Law Firm)" },
  { key: "AGREEMENT_DRAFTED", label: "3. Sale Agreement Drafted" },
  { key: "SIGNED", label: "4. Agreement Signed & Handover" },
];

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ confirmed?: string }>;
}) {
  const [session, locale, params] = await Promise.all([
    getSession(),
    getLocale(),
    searchParams,
  ]);

  if (!session) {
    redirect("/login?next=/bookings");
  }

  const bookings = await prisma.booking.findMany({
    where: { buyerId: session.userId },
    include: {
      unit: {
        include: {
          floor: true,
          building: { include: { project: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t(locale, "navBookings")}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Track your unit holds, escrow receipts, and post-booking legal milestones.
        </p>
      </div>

      {params.confirmed && (
        <div className="flex items-center gap-2 rounded-lg border border-teal-300 bg-teal-50 px-4 py-3 text-sm text-teal-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200">
          <CheckCircle2 className="h-5 w-5 text-accent" aria-hidden="true" />
          <span>
            Booking confirmed! Reference:{" "}
            <strong className="font-mono">{params.confirmed}</strong>. Your token is held
            in segregated escrow.
          </span>
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <p className="text-sm text-[var(--muted)]">No bookings yet.</p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white"
          >
            Explore 3D Projects
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((b) => {
            const currentIdx = LEGAL_STEPS.findIndex((s) => s.key === b.legalStage);
            return (
              <div
                key={b.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-3 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-mono text-xs text-[var(--muted)]">{b.bookingRef}</p>
                    <h2 className="text-lg font-bold">
                      {b.unit.building.project.title} — Unit {b.unit.unitNumber}
                    </h2>
                    <p className="text-xs text-[var(--muted)]">
                      {b.unit.floor.label} · {b.unit.carpetAreaSqft} sqft ·{" "}
                      {formatDate(b.createdAt, locale)}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      {b.status}
                    </span>
                    <p className="mt-1 text-sm font-bold">
                      Token: {formatBdt(b.tokenAmountBdt, locale)}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                    <FileText className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    {t(locale, "afterBookingTitle")}
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                    {LEGAL_STEPS.map((step, idx) => {
                      const done = idx <= currentIdx;
                      return (
                        <div
                          key={step.key}
                          className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs ${
                            done
                              ? "border-accent bg-accent-soft/40 font-semibold text-[var(--fg)]"
                              : "border-[var(--border)] text-[var(--muted)]"
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                          ) : (
                            <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>{step.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
