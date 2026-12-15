"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Grid2X2,
  Layers,
  Lock,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  formatBdt,
  formatNumber,
  t,
  UNIT_STATUS_META,
  type Locale,
  type UnitStatus,
} from "@propview/shared";
import { BuildingViewer3D } from "./BuildingViewer3D";

export interface UnitRecord {
  id: string;
  unitCode: string;
  unitNumber: string;
  bedrooms: number;
  bathrooms: number;
  facing: string;
  carpetAreaSqft: number;
  builtUpAreaSqft: number;
  balconyAreaSqft: number;
  priceBdt: number;
  bookingTokenBdt: number;
  status: UnitStatus;
  floorId: string;
}

export interface FloorRecord {
  id: string;
  floorNumber: number;
  label: string;
}

export interface ProjectDetailData {
  id: string;
  slug: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  area: string;
  address: string;
  handoverDate: string;
  status: string;
  amenities: string[];
  developer: {
    companyName: string;
    verificationLevel: string;
    rajukRegNo: string | null;
    deliveredProjects: number;
  };
  buildings: {
    id: string;
    name: string;
    totalFloors: number;
    activeModelUrl: string | null;
    modelVersion: number;
    floors: FloorRecord[];
    units: UnitRecord[];
  }[];
}

export function ProjectExplorer({
  initialProject,
  locale,
  isSignedIn,
}: {
  initialProject: ProjectDetailData;
  locale: Locale;
  isSignedIn: boolean;
}) {
  const router = useRouter();
  const [project, setProject] = useState<ProjectDetailData>(initialProject);
  const building = project.buildings[0];
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [isolatedFloor, setIsolatedFloor] = useState<number | null>(null);
  const [lowDetail, setLowDetail] = useState(false);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(
    building?.units.find((u) => u.status === "AVAILABLE")?.id ?? building?.units[0]?.id ?? null
  );
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [bookingState, setBookingState] = useState<{
    bookingId: string;
    bookingRef: string;
    tokenAmountBdt: number;
    holdExpiresAt: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live availability refresh every 5 seconds
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/projects/${project.slug}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data.project) setProject(data.project);
        }
      } catch {
        // Ignore transient network polling errors
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [project.slug]);

  const floorNumberById = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of building?.floors ?? []) m.set(f.id, f.floorNumber);
    return m;
  }, [building]);

  const viewerUnits = useMemo(
    () =>
      (building?.units ?? []).map((u) => ({
        id: u.id,
        unitCode: u.unitCode,
        unitNumber: u.unitNumber,
        floorNumber: floorNumberById.get(u.floorId) ?? 1,
        status: u.status,
      })),
    [building, floorNumberById]
  );

  const selectedUnit = useMemo(
    () => building?.units.find((u) => u.id === selectedUnitId) ?? null,
    [building, selectedUnitId]
  );

  const compareUnits = useMemo(
    () => (building?.units ?? []).filter((u) => compareIds.includes(u.id)),
    [building, compareIds]
  );

  function toggleCompare(unitId: string) {
    setCompareIds((prev) => {
      if (prev.includes(unitId)) return prev.filter((id) => id !== unitId);
      if (prev.length >= 3) return [...prev.slice(1), unitId];
      return [...prev, unitId];
    });
  }

  async function handleHoldUnit() {
    if (!selectedUnit) return;
    if (!isSignedIn) {
      router.push(`/login?next=/projects/${project.slug}`);
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/bookings/hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitId: selectedUnit.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to hold unit");
        return;
      }
      setBookingState({
        bookingId: data.booking.id,
        bookingRef: data.booking.bookingRef,
        tokenAmountBdt: data.booking.tokenAmountBdt,
        holdExpiresAt: data.booking.holdExpiresAt,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handlePayToken() {
    if (!bookingState) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/payments/mock-pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: bookingState.bookingId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Payment failed");
        return;
      }
      router.push("/bookings?confirmed=" + encodeURIComponent(bookingState.bookingRef));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Project Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 md:flex-row md:items-end">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold text-accent">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {project.developer.verificationLevel === "FULL"
                ? t(locale, "verificationFull")
                : t(locale, "verificationBasic")}
            </span>
            <span className="text-[var(--muted)]">
              {project.developer.companyName}
              {project.developer.rajukRegNo ? ` · ${project.developer.rajukRegNo}` : ""}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {locale === "bn" ? project.titleBn : project.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">{project.address}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("3d")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
              viewMode === "3d"
                ? "bg-accent text-white"
                : "border border-[var(--border)] hover:bg-[var(--surface)]"
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            {t(locale, "mode3D")}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("2d")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
              viewMode === "2d"
                ? "bg-accent text-white"
                : "border border-[var(--border)] hover:bg-[var(--surface)]"
            }`}
          >
            <Grid2X2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t(locale, "mode2DFallback")}
          </button>
          {viewMode === "3d" && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border)] px-2.5 py-1.5 text-xs">
              <input
                type="checkbox"
                checked={lowDetail}
                onChange={(e) => setLowDetail(e.target.checked)}
                className="accent-teal-700"
              />
              {t(locale, "lowDetailMode")}
            </label>
          )}
        </div>
      </div>

      {/* Main 3D / 2D + Unit Panel Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {/* Floor Isolation Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsolatedFloor(null)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                isolatedFloor === null
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "border border-[var(--border)] hover:bg-[var(--surface)]"
              }`}
            >
              {t(locale, "floorAll")}
            </button>
            {(building?.floors ?? []).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() =>
                  setIsolatedFloor((prev) =>
                    prev === f.floorNumber ? null : f.floorNumber
                  )
                }
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  isolatedFloor === f.floorNumber
                    ? "bg-accent text-white"
                    : "border border-[var(--border)] hover:bg-[var(--surface)]"
                }`}
              >
                F{f.floorNumber}
              </button>
            ))}
          </div>

          {viewMode === "3d" && building?.activeModelUrl ? (
            <BuildingViewer3D
              modelUrl={building.activeModelUrl}
              units={viewerUnits}
              selectedUnitId={selectedUnitId}
              isolatedFloor={isolatedFloor}
              lowDetail={lowDetail}
              onSelectUnit={(id) => setSelectedUnitId(id)}
            />
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="space-y-3">
                {(building?.floors ?? [])
                  .filter(
                    (f) => isolatedFloor === null || f.floorNumber === isolatedFloor
                  )
                  .slice()
                  .reverse()
                  .map((f) => {
                    const floorUnits = (building?.units ?? []).filter(
                      (u) => u.floorId === f.id
                    );
                    return (
                      <div
                        key={f.id}
                        className="flex flex-col gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 sm:flex-row sm:items-center"
                      >
                        <div className="w-20 shrink-0 text-xs font-semibold text-[var(--muted)]">
                          {f.label}
                        </div>
                        <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
                          {floorUnits.map((u) => {
                            const meta = UNIT_STATUS_META[u.status];
                            const selected = u.id === selectedUnitId;
                            return (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => setSelectedUnitId(u.id)}
                                className={`flex flex-col items-start rounded-md border p-2 text-left text-xs transition ${
                                  selected
                                    ? "border-accent ring-2 ring-accent/40"
                                    : "border-[var(--border)] hover:border-accent/60"
                                }`}
                              >
                                <div className="flex w-full items-center justify-between">
                                  <span className="font-semibold">Unit {u.unitNumber}</span>
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                                  >
                                    {locale === "bn" ? meta.labelBn : meta.labelEn}
                                  </span>
                                </div>
                                <span className="mt-1 text-[11px] text-[var(--muted)]">
                                  {u.bedrooms} Bed · {formatNumber(u.carpetAreaSqft, locale)} sqft
                                </span>
                                <span className="mt-0.5 font-semibold">
                                  {formatBdt(u.priceBdt, locale)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Status Legend + Indicative Disclaimer */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              {(["AVAILABLE", "HELD", "BOOKED", "SOLD"] as UnitStatus[]).map((st) => {
                const meta = UNIT_STATUS_META[st];
                return (
                  <span key={st} className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block h-3 w-3 rounded-sm"
                      style={{ backgroundColor: meta.colorHex }}
                      aria-hidden="true"
                    />
                    <span>{locale === "bn" ? meta.labelBn : meta.labelEn}</span>
                  </span>
                );
              })}
            </div>
            <span className="text-[11px] text-[var(--muted)]">
              Model v{building?.modelVersion ?? 1} · Schedule-verified
            </span>
          </div>

          <p className="text-xs text-[var(--muted)]">
            {t(locale, "indicativeDisclaimer")}
          </p>
        </div>

        {/* Unit Panel */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5 shadow-sm">
            <h2 className="text-base font-semibold">{t(locale, "unitPanelTitle")}</h2>

            {!selectedUnit ? (
              <p className="mt-3 text-sm text-[var(--muted)]">
                {t(locale, "selectUnitPrompt")}
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-mono text-[var(--muted)]">
                      {selectedUnit.unitCode}
                    </p>
                    <p className="text-xl font-bold">Unit {selectedUnit.unitNumber}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      UNIT_STATUS_META[selectedUnit.status].badgeClass
                    }`}
                  >
                    {locale === "bn"
                      ? UNIT_STATUS_META[selectedUnit.status].labelBn
                      : UNIT_STATUS_META[selectedUnit.status].labelEn}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-lg bg-[var(--surface)] p-3 text-xs">
                  <div>
                    <dt className="text-[var(--muted)]">{t(locale, "areaCarpet")}</dt>
                    <dd className="mt-0.5 font-semibold">
                      {formatNumber(selectedUnit.carpetAreaSqft, locale)} sqft
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">{t(locale, "areaBuiltUp")}</dt>
                    <dd className="mt-0.5 font-semibold">
                      {formatNumber(selectedUnit.builtUpAreaSqft, locale)} sqft
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">{t(locale, "areaBalcony")}</dt>
                    <dd className="mt-0.5 font-semibold">
                      {formatNumber(selectedUnit.balconyAreaSqft, locale)} sqft
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">{t(locale, "facingLabel")}</dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1 font-semibold">
                      <Compass className="h-3 w-3 text-accent" aria-hidden="true" />
                      {selectedUnit.facing}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-1 border-t border-[var(--border)] pt-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[var(--muted)]">
                      {t(locale, "priceLabel")}
                    </span>
                    <span className="text-lg font-bold">
                      {formatBdt(selectedUnit.priceBdt, locale)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[var(--muted)]">
                      {t(locale, "tokenLabel")}
                    </span>
                    <span className="text-sm font-semibold text-accent">
                      {formatBdt(selectedUnit.bookingTokenBdt, locale)}
                    </span>
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 p-2.5 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {bookingState ? (
                  <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/30">
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      {t(locale, "holdActiveNotice")}
                    </p>
                    <p className="text-[var(--muted)]">
                      Ref: <span className="font-mono font-semibold">{bookingState.bookingRef}</span>
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handlePayToken}
                      className="w-full rounded-md bg-accent px-3 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                    >
                      {busy
                        ? "Processing..."
                        : `Pay ${formatBdt(bookingState.tokenAmountBdt, locale)} via Escrow Gateway`}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={busy || selectedUnit.status !== "AVAILABLE"}
                      onClick={handleHoldUnit}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Lock className="h-4 w-4" aria-hidden="true" />
                      {selectedUnit.status === "AVAILABLE"
                        ? t(locale, "reserveUnit")
                        : `Currently ${selectedUnit.status}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(selectedUnit.id)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--border)] px-3 py-2 text-xs font-medium hover:bg-[var(--surface)]"
                    >
                      <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                      {compareIds.includes(selectedUnit.id)
                        ? t(locale, "compareRemove")
                        : t(locale, "compareAdd")}
                    </button>
                  </div>
                )}

                <div className="space-y-1.5 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted)]">
                  <p className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    {t(locale, "refundTermsShort")}
                  </p>
                  <p>{t(locale, "escrowNotice")}</p>
                </div>
              </div>
            )}
          </div>

          {/* Compare Drawer */}
          {compareUnits.length > 0 && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  {t(locale, "compareTitle")}
                </h3>
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="text-xs text-accent hover:underline"
                >
                  Clear
                </button>
              </div>
              <div className="space-y-2 text-xs">
                {compareUnits.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2"
                  >
                    <div>
                      <span className="font-semibold">Unit {u.unitNumber}</span>
                      <span className="ml-2 text-[var(--muted)]">
                        {u.carpetAreaSqft} sqft · {u.facing}
                      </span>
                    </div>
                    <span className="font-semibold">{formatBdt(u.priceBdt, locale)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Amenities */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Amenities
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {project.amenities.map((a) => (
                <span
                  key={a}
                  className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-xs"
                >
                  {a}
                </span>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
