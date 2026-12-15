"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Lock, ShieldAlert } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Buyer (Nafisa)", email: "buyer@propview.bd", role: "BUYER" },
  { label: "Developer (Crestline)", email: "developer@propview.bd", role: "DEVELOPER" },
  { label: "Admin 1 (Farhana)", email: "admin1@propview.bd", role: "ADMIN" },
  { label: "Admin 2 (Sajid)", email: "admin2@propview.bd", role: "ADMIN" },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";

  const [email, setEmail] = useState("buyer@propview.bd");
  const [password, setPassword] = useState("DemoPass123!");
  const [totpCode, setTotpCode] = useState("");
  const [needsMfa, setNeedsMfa] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function fillDemo(acc: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(acc.email);
    setPassword("DemoPass123!");
    setError(null);
    const mfaRequired = acc.role === "DEVELOPER" || acc.role === "ADMIN";
    setNeedsMfa(mfaRequired);
    if (mfaRequired) {
      const res = await fetch("/api/auth/dev-totp");
      if (res.ok) {
        const data = await res.json();
        setTotpCode(data.code);
      }
    } else {
      setTotpCode("");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, totpCode: totpCode || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error === "MFA_REQUIRED") {
          setNeedsMfa(true);
          setError("Enter your 6-digit TOTP authenticator code.");
        } else {
          setError(data.error || "Sign in failed");
        }
        return;
      }

      if (data.user.role === "DEVELOPER") router.push("/developer");
      else if (data.user.role === "ADMIN") router.push("/admin");
      else router.push(nextPath);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-8">
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6 shadow-sm">
        <div className="flex items-center gap-2 text-lg font-bold">
          <Lock className="h-5 w-5 text-accent" aria-hidden="true" />
          <h1>Sign in to PropView3D</h1>
        </div>
        <p className="mt-1 text-xs text-[var(--muted)]">
          Developers and Admins require TOTP MFA on every session.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--muted)]">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--muted)]">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
            />
          </div>

          {needsMfa && (
            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-[var(--muted)]">
                <KeyRound className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                TOTP MFA Code (6 digits)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="123456"
                className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm tracking-widest"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
          >
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>

      {/* Demo Quick-Fill */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
          Demo Accounts (Local Dev)
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => fillDemo(acc)}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-left text-xs hover:border-accent"
            >
              <div className="font-semibold">{acc.label}</div>
              <div className="text-[10px] text-[var(--muted)]">{acc.role}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
