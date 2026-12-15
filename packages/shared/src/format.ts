import type { Locale } from "./types";

export function formatBdt(amount: number, locale: Locale = "en"): string {
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  return new Intl.NumberFormat(intlLocale, {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatBdtCompact(amount: number, locale: Locale = "en"): string {
  if (amount >= 10_000_000) {
    const crore = (amount / 10_000_000).toFixed(2);
    return locale === "bn" ? `৳${crore} কোটি` : `৳${crore} Cr`;
  }
  if (amount >= 100_000) {
    const lakh = (amount / 100_000).toFixed(1);
    return locale === "bn" ? `৳${lakh} লাখ` : `৳${lakh} Lakh`;
  }
  return formatBdt(amount, locale);
}

export function formatNumber(value: number, locale: Locale = "en"): string {
  return new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD").format(value);
}

export function formatDate(isoDate: string | Date, locale: Locale = "en"): string {
  const d = typeof isoDate === "string" ? new Date(isoDate) : isoDate;
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}
