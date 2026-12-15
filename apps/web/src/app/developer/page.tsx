"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Box,
  CheckCircle2,
  FileSpreadsheet,
  History,
  Save,
  ShieldCheck,
} from "lucide-react";
import { formatBdt, type ModelValidationReport } from "@propview/shared";

interface UnitRow {
  id: string;
  unitCode: string;
  unitNumber: string;
  bedrooms: number;
  carpetAreaSqft: number;
  builtUpAreaSqft: number;
  priceBdt: number;
  bookingTokenBdt: number;
  status: string;
  priceHistory: {
    id: string;
    oldPriceBdt: number;
    newPriceBdt: number;
    createdAt: string;
  }[];
}

interface BuildingData {
  id: string;
  name: string;
  modelVersion: number;
  validationStatus: string;
  validationReportJson: string | null;
  units: UnitRow[];
}

interface DeveloperData {
  id: string;
  companyName: string;
  verificationStatus: string;
  verificationLevel: string;
  rajukRegNo: string | null;
  projects: {
    id: string;
    slug: string;
    title: string;
    area: string;
    buildings: BuildingData[];
  }[];
  payouts: { id: string; amountBdt: number; status: string; createdAt: string }[];
}

export default function DeveloperDashboardPage() {
  const [dev, setDev] = useState<DeveloperData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingPrice, setEditingPrice] = useState<Record<string, string>>({});
  const [csvText, setCsvText] = useState(
    "unitCode,priceBdt,bookingTokenBdt,carpetAreaSqft,builtUpAreaSqft\nGUL-T1-F01-U02,29200000,250000,1970,2451"
  );
  const [csvResult, setCsvResult] = useState<string | null>(null);
  const [validationReport, setValidationReport] =
    useState<ModelValidationReport | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/developer/units");
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Sign in as a Developer (with MFA) to access this dashboard.");
      return;
    }
    const data = await res.json();
    setDev(data.developer);
    const firstBld = data.developer?.projects?.[0]?.buildings?.[0];
    if (firstBld?.validationReportJson) {
      setValidationReport(JSON.parse(firstBld.validationReportJson));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveUnitPrice(unit: UnitRow) {
    const raw = editingPrice[unit.id];
    const priceBdt = Number(raw);
    if (!Number.isFinite(priceBdt) || priceBdt <= 0) return;

    const res = await fetch("/api/developer/units", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unitId: unit.id, priceBdt }),
    });
    if (res.ok) {
      await load();
    }
  }

  async function runCsvImport(buildingId: string) {
    setCsvResult(null);
    const res = await fetch("/api/developer/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ buildingId, csvText }),
    });
    const data = await res.json();
    if (res.ok) {
      setCsvResult(
        `Updated ${data.updatedCount} unit(s). Row errors: ${data.rowErrors.length}`
      );
      await load();
    } else {
      setCsvResult(data.error || "Import failed");
    }
  }

  async function runParametricValidation(buildingId: string) {
    const res = await fetch("/api/developer/parametric", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ buildingId, tolerancePercent: 1.5 }),
    });
    if (res.ok) {
      const data = await res.json();
      setValidationReport(data.report);
      await load();
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
        <p className="text-sm font-medium">{error}</p>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white"
        >
          Go to Sign in
        </Link>
      </div>
    );
  }

  if (!dev) {
    return <div className="py-12 text-center text-sm text-[var(--muted)]">Loading developer workspace...</div>;
  }

  const project = dev.projects[0];
  const building = project?.buildings[0];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold text-accent">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {dev.verificationStatus} ({dev.verificationLevel})
            </span>
            {dev.rajukRegNo && (
              <span className="text-[var(--muted)]">{dev.rajukRegNo}</span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-bold">{dev.companyName} — Dashboard</h1>
        </div>

        {project && (
          <Link
            href={`/projects/${project.slug}`}
            className="rounded-md border border-[var(--border)] px-3 py-2 text-xs font-semibold hover:bg-[var(--surface)]"
          >
            View Live 3D Listing
          </Link>
        )}
      </div>

      {/* Stage B Parametric Validator & CSV Import */}
      {building && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Box className="h-4 w-4 text-accent" aria-hidden="true" />
                Stage B Parametric 3D Validation
              </h2>
              <span className="text-xs font-mono text-[var(--muted)]">
                Model v{building.modelVersion} · {building.validationStatus}
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Compares generated 3D unit geometry areas against the developer unit schedule within 1.5% tolerance.
            </p>
            <button
              type="button"
              onClick={() => runParametricValidation(building.id)}
              className="mt-4 rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              Run Stage B Validation & Bump Version
            </button>

            {validationReport && (
              <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-xs">
                <div className="flex items-center justify-between font-semibold">
                  <span className="flex items-center gap-1.5 text-accent">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {validationReport.unitsPassed} / {validationReport.unitsChecked} units passed
                  </span>
                  <span>Tolerance: {validationReport.tolerancePercent}%</span>
                </div>
                {validationReport.items.length > 0 && (
                  <div className="mt-2 max-h-36 overflow-y-auto border-t border-[var(--border)] pt-2 font-mono text-[11px]">
                    {validationReport.items.slice(0, 8).map((item) => (
                      <div key={item.unitCode} className="flex justify-between py-0.5">
                        <span>{item.unitCode}</span>
                        <span>
                          Sched {item.scheduleAreaSqft} vs 3D {item.modelAreaSqft} ({item.deltaPercent}%)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <FileSpreadsheet className="h-4 w-4 text-accent" aria-hidden="true" />
              Bulk Unit Schedule CSV Import
            </h2>
            <textarea
              rows={4}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="mt-3 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] p-2.5 font-mono text-xs"
            />
            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => runCsvImport(building.id)}
                className="rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
              >
                Import CSV Schedule
              </button>
              {csvResult && <span className="text-xs font-medium text-accent">{csvResult}</span>}
            </div>
          </div>
        </div>
      )}

      {/* Inline Unit Inventory Manager */}
      {building && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
          <h2 className="mb-4 text-base font-semibold">
            Unit Inventory & Price Change History ({project.title})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th className="py-2 pr-4">Unit Code</th>
                  <th className="py-2 pr-4">Specs</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Price (BDT)</th>
                  <th className="py-2 pr-4">Action</th>
                  <th className="py-2">Last Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {building.units.slice(0, 12).map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-4 font-mono font-semibold">{u.unitCode}</td>
                    <td className="py-2.5 pr-4">
                      {u.bedrooms} Bed · {u.carpetAreaSqft} sqft
                    </td>
                    <td className="py-2.5 pr-4 font-semibold">{u.status}</td>
                    <td className="py-2.5 pr-4">
                      <input
                        type="number"
                        defaultValue={u.priceBdt}
                        onChange={(e) =>
                          setEditingPrice((prev) => ({ ...prev, [u.id]: e.target.value }))
                        }
                        className="w-32 rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 font-mono text-xs"
                      />
                    </td>
                    <td className="py-2.5 pr-4">
                      <button
                        type="button"
                        onClick={() => saveUnitPrice(u)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-2.5 py-1 text-xs font-medium hover:border-accent"
                      >
                        <Save className="h-3 w-3" aria-hidden="true" />
                        Save
                      </button>
                    </td>
                    <td className="py-2.5 text-[var(--muted)]">
                      {u.priceHistory[0] ? (
                        <span className="inline-flex items-center gap-1">
                          <History className="h-3 w-3" aria-hidden="true" />
                          {formatBdt(u.priceHistory[0].oldPriceBdt)} →{" "}
                          {formatBdt(u.priceHistory[0].newPriceBdt)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
