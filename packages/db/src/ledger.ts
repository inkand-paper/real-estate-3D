import type { Prisma } from "@prisma/client";
import { prisma } from "./client";

export type LedgerAccount =
  | "GATEWAY_CLEARING"
  | "ESCROW_LIABILITY"
  | "DEVELOPER_PAYABLE"
  | "PLATFORM_FEE_REVENUE"
  | "GATEWAY_REFUND_CLEARING";

export async function postLedgerEntry(
  params: {
    bookingId?: string;
    debitAccount: LedgerAccount;
    creditAccount: LedgerAccount;
    amountBdt: number;
    reference: string;
    note?: string;
  },
  tx?: Prisma.TransactionClient
) {
  if (params.amountBdt <= 0) {
    throw new Error("Ledger amount must be positive");
  }
  const db = tx ?? prisma;
  return db.ledgerEntry.create({
    data: {
      bookingId: params.bookingId ?? null,
      debitAccount: params.debitAccount,
      creditAccount: params.creditAccount,
      amountBdt: params.amountBdt,
      reference: params.reference,
      note: params.note ?? null,
    },
  });
}

export async function getLedgerSummary() {
  const entries = await prisma.ledgerEntry.findMany({
    orderBy: { createdAt: "desc" },
  });

  const balances: Record<string, number> = {
    GATEWAY_CLEARING: 0,
    ESCROW_LIABILITY: 0,
    DEVELOPER_PAYABLE: 0,
    PLATFORM_FEE_REVENUE: 0,
    GATEWAY_REFUND_CLEARING: 0,
  };

  let totalDebits = 0;
  let totalCredits = 0;

  for (const e of entries) {
    balances[e.debitAccount] = (balances[e.debitAccount] ?? 0) + e.amountBdt;
    balances[e.creditAccount] = (balances[e.creditAccount] ?? 0) - e.amountBdt;
    totalDebits += e.amountBdt;
    totalCredits += e.amountBdt;
  }

  return {
    entries,
    balances,
    totalDebits,
    totalCredits,
    isBalanced: totalDebits === totalCredits,
  };
}
