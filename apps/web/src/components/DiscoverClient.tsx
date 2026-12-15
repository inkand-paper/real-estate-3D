"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Building, List, MapPin, Search, ShieldCheck } from "lucide-react";
import { formatBdtCompact, formatDate, t, type Locale } from "@propview/shared";

export interface ProjectSummary {
  id: string;
  slug: string;
  title: string;
  titleBn: string;
  area: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  handoverDate: string;
  status: string;
  developer: {
    companyName: string;
    verificationLevel: string;
    deliveredProjects: number;
  };
  totalUnits: number;
  availableUnits: number;
  minPriceBdt: number;
}

export function DiscoverClient({
  projects,
  locale,
}: {
  projects: ProjectSummary[];
  locale: Locale;
}) {
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("");
  const [view, setView] = useState<"list" | "map">("list");

  const areas = useMemo(
    () => Array.from(new Set(projects.map((p) => p.area))).sort(),
    [projects]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (area && p.area !== area) return false;
      if (q) {
        const hay = `${p.title} ${p.titleBn} ${p.area} ${p.address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, area, query]);

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-8 sm:px-10 sm:py-10">
        <div className="max-w-3xl space-y-3">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {t(locale, "tagline")}
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t(locale, "heroTitle")}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--muted)] sm:text-base">
            {t(locale, "heroSubtitle")}
          </p>
        </div>

        {/* Search & Filters */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(locale, "searchPlaceholder")}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2.5 pl-9 pr-3 text-sm"
            />
          </div>

          <select
            aria-label={t(locale, "filterAllAreas")}
            value={area}
            onChange={(e) => setArea(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
          >
            <option value="">{t(locale, "filterAllAreas")}</option>
            {areas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <div className="flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5">
            <button
              type="button"
              onClick={() => setView("list")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                view === "list" ? "bg-accent text-white" : "text-[var(--muted)]"
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              {t(locale, "viewList")}
            </button>
            <button
              type="button"
              onClick={() => setView("map")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                view === "map" ? "bg-accent text-white" : "text-[var(--muted)]"
              }`}
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {t(locale, "viewMap")}
            </button>
          </div>
        </div>
      </section>

      {/* Results */}
      {view === "map" ? (
        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="mb-3 flex items-center justify-between text-xs text-[var(--muted)]">
            <span>Dhaka Active Apartment Projects (Indicative Coordinates)</span>
            <span>{filtered.length} projects</span>
          </div>
          <div className="relative h-96 w-full overflow-hidden rounded-lg border border-[var(--border)] bg-slate-900 text-white">
            {/* Subtle coordinate grid */}
            <div
              className="absolute inset-0 opacity-15"
              style={{
                backgroundImage:
                  "linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)",
                backgroundSize: "40px 40px",
              }}
            />
            {filtered.map((p) => {
              // Map Dhaka lat [23.72..23.84], lng [90.35..90.44] to percentage
              const leftPct = Math.min(88, Math.max(12, ((p.lng - 90.35) / 0.09) * 100));
              const topPct = Math.min(82, Math.max(18, (1 - (p.lat - 23.72) / 0.12) * 100));
              return (
                <Link
                  key={p.id}
                  href={`/projects/${p.slug}`}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border border-teal-400/50 bg-slate-950/90 px-3 py-2 text-xs shadow-lg transition hover:scale-105 hover:border-teal-300"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-teal-300">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{locale === "bn" ? p.titleBn : p.title}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-300">
                    {p.availableUnits} avail · {formatBdtCompact(p.minPriceBdt, locale)}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <article
              key={p.id}
              className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5 shadow-sm transition hover:border-accent/60"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold text-accent">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {p.developer.verificationLevel === "FULL"
                      ? t(locale, "verificationFull")
                      : t(locale, "verificationBasic")}
                  </span>
                  <span className="text-[var(--muted)]">{p.area}</span>
                </div>

                <h2 className="mt-3 text-lg font-bold tracking-tight">
                  {locale === "bn" ? p.titleBn : p.title}
                </h2>
                <p className="mt-1 text-xs text-[var(--muted)]">{p.developer.companyName}</p>
                <p className="mt-2 text-xs text-[var(--muted)]">{p.address}</p>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-[var(--surface)] p-3 text-xs">
                  <div>
                    <span className="text-[var(--muted)]">{t(locale, "fromPrice")}</span>
                    <p className="mt-0.5 font-bold">{formatBdtCompact(p.minPriceBdt, locale)}</p>
                  </div>
                  <div>
                    <span className="text-[var(--muted)]">{t(locale, "handoverLabel")}</span>
                    <p className="mt-0.5 font-semibold">{formatDate(p.handoverDate, locale)}</p>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--muted)]">
                  <Building className="h-3.5 w-3.5" aria-hidden="true" />
                  {p.availableUnits} / {p.totalUnits} available
                </span>
                <Link
                  href={`/projects/${p.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
                >
                  <span>{t(locale, "explore3D")}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
