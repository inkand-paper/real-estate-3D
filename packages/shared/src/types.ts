export type Locale = "en" | "bn";

export type UserRole = "BUYER" | "DEVELOPER" | "ADMIN";

export type UnitStatus = "AVAILABLE" | "HELD" | "BOOKED" | "SOLD";

export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type VerificationLevel = "NONE" | "BASIC" | "FULL";

export type BookingStatus = "HELD" | "CONFIRMED" | "EXPIRED" | "CANCELLED" | "REFUNDED";

export type PayoutStatus = "PENDING" | "FIRST_APPROVED" | "RELEASED" | "REJECTED";

export interface UnitValidationItem {
  unitCode: string;
  scheduleAreaSqft: number;
  modelAreaSqft: number;
  deltaPercent: number;
  passed: boolean;
  reason?: string;
}

export interface ModelValidationReport {
  modelVersion: number;
  stage: "STAGE_A_INGEST" | "STAGE_B_PARAMETRIC" | "STAGE_C_PLAN";
  generatedAt: string;
  tolerancePercent: number;
  allPassed: boolean;
  unitsChecked: number;
  unitsPassed: number;
  items: UnitValidationItem[];
}

export const UNIT_STATUS_META: Record<
  UnitStatus,
  {
    colorHex: string;
    badgeClass: string;
    pattern: "solid" | "striped" | "dotted" | "crossed";
    labelEn: string;
    labelBn: string;
  }
> = {
  AVAILABLE: {
    colorHex: "#0f766e",
    badgeClass: "bg-teal-700 text-white",
    pattern: "solid",
    labelEn: "Available",
    labelBn: "উপলব্ধ",
  },
  HELD: {
    colorHex: "#b45309",
    badgeClass: "bg-amber-700 text-white",
    pattern: "striped",
    labelEn: "Held (15m)",
    labelBn: "হোল্ড করা (১৫ মি.)",
  },
  BOOKED: {
    colorHex: "#1d4ed8",
    badgeClass: "bg-blue-700 text-white",
    pattern: "dotted",
    labelEn: "Booked",
    labelBn: "বুকড",
  },
  SOLD: {
    colorHex: "#475569",
    badgeClass: "bg-slate-600 text-white",
    pattern: "crossed",
    labelEn: "Sold",
    labelBn: "বিক্রিত",
  },
};
