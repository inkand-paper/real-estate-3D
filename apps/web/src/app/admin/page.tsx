"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Scale, ShieldAlert, ShieldCheck, Wallet } from "lucide-react";
import { formatBdt } from "@propview/shared";

interface AdminOverview {
  developers: {
    id: string;
    companyName: string;
    registrationNo: string;
    tradeLicenceNo: string;
    verificationStatus: string;
    verificationLevel: string;
    _count: { projects: number };
  }[];
  payouts: {
    id: string;
    amountBdt: number;
    status: string;
    firstApproverId: string | null;
    secondApproverId: string | null;
    developer: { companyName: string };
  }[];
  ledger: {
    balances: Record<string, number>;
    totalDebits: number;
    totalCredits: number;
    isBalanced: boolean;
  };
  auditLogs: {
    id: string;
    actorRole: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
  }[];
}

export default function AdminConsolePage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/overview");
    if (!res.ok) {
      const body = await res.json();
      setError(body.error || "Sign in as an Admin (with MFA) to access this console.");
      return;
    }
    setData(await res.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function verifyDeveloper(
    developerId: string,
    verificationStatus: "VERIFIED" | "REJECTED",
    verificationLevel: "NONE" | "BASIC" | "FULL"
  ) {
    setActionMsg(null);
    const res = await fetch("/api/admin/verify-developer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ developerId, verificationStatus, verificationLevel }),
    });
    if (res.ok) {
      setActionMsg("Developer verification updated.");
      await load();
    }
  }

  async function handlePayout(payoutId: string, action: "APPROVE" | "REJECT") {
    setActionMsg(null);
    const res = await fetch("/api/admin/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payoutId, action }),
    });
    const body = await res.json();
    if (!res.ok) {
      setActionMsg(body.error || "Payout action failed");
      return;
    }
    setActionMsg(`Payout ${body.payout.status}`);
    await load();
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

  if (!data) {
    return <div className="py-12 text-center text-sm text-[var(--muted)]">Loading admin console...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-[var(--border)] pb-4">
        <h1 className="text-2xl font-bold tracking-tight">Platform Admin Console</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Developer vetting, two-person payout approvals, double-entry ledger reconciliation, and immutable audit trail.
        </p>
      </div>

      {actionMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-medium">
          <ShieldAlert className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>{actionMsg}</span>
        </div>
      )}

      {/* Double-Entry Ledger Summary */}
      <section className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Scale className="h-4 w-4 text-accent" aria-hidden="true" />
            Double-Entry Ledger Reconciliation
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {data.ledger.isBalanced ? "BALANCED" : "IMBALANCE DETECTED"}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {Object.entries(data.ledger.balances).map(([acct, bal]) => (
            <div key={acct} className="rounded-lg bg-[var(--surface)] p-3 text-xs">
              <p className="truncate font-mono text-[10px] text-[var(--muted)]">{acct}</p>
              <p className="mt-1 font-bold">{formatBdt(bal)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Two-Person Payout Approvals */}
      <section className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
        <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
          <Wallet className="h-4 w-4 text-accent" aria-hidden="true" />
          Payout Queue (Two-Person Approval Rule)
        </h2>
        <div className="space-y-3 text-xs">
          {data.payouts.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-[var(--border)] p-3 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-semibold">{p.developer.companyName}</p>
                <p className="text-[var(--muted)]">
                  Amount: <strong>{formatBdt(p.amountBdt)}</strong> · Status: <strong>{p.status}</strong>
                  {p.firstApproverId ? ` · 1st Approver: ${p.firstApproverId}` : ""}
                </p>
              </div>
              {p.status !== "RELEASED" && p.status !== "REJECTED" && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handlePayout(p.id, "APPROVE")}
                    className="rounded-md bg-accent px-3 py-1.5 font-semibold text-white hover:bg-accent-hover"
                  >
                    {p.status === "FIRST_APPROVED" ? "2nd Approve & Release" : "1st Approve"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePayout(p.id, "REJECT")}
                    className="rounded-md border border-[var(--border)] px-3 py-1.5 font-medium hover:bg-[var(--surface)]"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Developer Verification Queue */}
      <section className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
        <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
          <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
          Developer Verification Queue
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] text-[var(--muted)]">
              <tr>
                <th className="py-2 pr-4">Company</th>
                <th className="py-2 pr-4">Reg / Trade Licence</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {data.developers.map((d) => (
                <tr key={d.id}>
                  <td className="py-2.5 pr-4 font-semibold">{d.companyName}</td>
                  <td className="py-2.5 pr-4 font-mono text-[11px]">
                    {d.registrationNo} · {d.tradeLicenceNo}
                  </td>
                  <td className="py-2.5 pr-4">
                    {d.verificationStatus} ({d.verificationLevel})
                  </td>
                  <td className="py-2.5">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => verifyDeveloper(d.id, "VERIFIED", "FULL")}
                        className="rounded bg-accent px-2.5 py-1 font-semibold text-white"
                      >
                        Approve Full
                      </button>
                      <button
                        type="button"
                        onClick={() => verifyDeveloper(d.id, "REJECTED", "NONE")}
                        className="rounded border border-[var(--border)] px-2.5 py-1"
                      >
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Immutable Audit Log */}
      <section className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
        <h2 className="mb-3 text-base font-semibold">Recent Audit Trail</h2>
        <div className="max-h-64 overflow-y-auto font-mono text-[11px]">
          {data.auditLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap justify-between gap-2 border-b border-[var(--border)] py-1.5"
            >
              <span>
                <strong>{log.action}</strong> · {log.entityType}:{log.entityId}
              </span>
              <span className="text-[var(--muted)]">
                {log.actorRole} · {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
