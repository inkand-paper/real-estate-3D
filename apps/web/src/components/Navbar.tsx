"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Globe, LogOut, Moon, ShieldCheck, Sun, User } from "lucide-react";
import { t, type Locale } from "@propview/shared";

interface NavbarProps {
  locale: Locale;
  user: {
    name: string;
    email: string;
    role: string;
  } | null;
}

export function Navbar({ locale, user }: NavbarProps) {
  const router = useRouter();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("propview_theme");
    if (saved === "dark") {
      document.documentElement.classList.add("dark");
      setDark(true);
    }
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("propview_theme", next ? "dark" : "light");
  }

  async function toggleLocale() {
    const nextLocale: Locale = locale === "en" ? "bn" : "en";
    await fetch("/api/locale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: nextLocale }),
    });
    router.refresh();
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-lg font-semibold tracking-tight"
          >
            <Building2 className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>{t(locale, "brandName")}</span>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-5 text-sm font-medium sm:flex">
            <Link href="/" className="text-[var(--muted)] hover:text-[var(--fg)]">
              {t(locale, "navDiscover")}
            </Link>
            {user && (
              <Link href="/bookings" className="text-[var(--muted)] hover:text-[var(--fg)]">
                {t(locale, "navBookings")}
              </Link>
            )}
            {user?.role === "DEVELOPER" && (
              <Link href="/developer" className="text-[var(--muted)] hover:text-[var(--fg)]">
                {t(locale, "navDeveloper")}
              </Link>
            )}
            {user?.role === "ADMIN" && (
              <Link href="/admin" className="text-[var(--muted)] hover:text-[var(--fg)]">
                {t(locale, "navAdmin")}
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleLocale}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface)]"
            aria-label="Switch language"
          >
            <Globe className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>{locale === "en" ? "বাংলা" : "EN"}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center justify-center rounded-md border border-[var(--border)] p-1.5 hover:bg-[var(--surface)]"
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {dark ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-md bg-[var(--surface)] px-2.5 py-1 text-xs font-medium md:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>{user.name}</span>
                <span className="text-[var(--muted)]">({user.role})</span>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface)]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t(locale, "navSignOut")}</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(locale, "navSignIn")}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
