import { NextResponse } from "next/server";
import { getLedgerSummary, prisma } from "@propview/db";
import { requireRole } from "@/lib/auth";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);

    const [developers, bookings, payouts, auditLogs, ledger] = await Promise.all([
      prisma.developer.findMany({
        include: { documents: true, _count: { select: { projects: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.booking.findMany({
        include: {
          buyer: { select: { name: true, email: true } },
          unit: { include: { building: { include: { project: true } } } },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.payout.findMany({
        include: { developer: { select: { companyName: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      getLedgerSummary(),
    ]);

    return NextResponse.json({
      developers,
      bookings,
      payouts,
      auditLogs,
      ledger,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN" || msg === "MFA_REQUIRED") {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
