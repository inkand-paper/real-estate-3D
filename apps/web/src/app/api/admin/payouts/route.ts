import { NextResponse } from "next/server";
import { z } from "zod";
import { postLedgerEntry, prisma, writeAuditLog } from "@propview/db";
import { requireRole } from "@/lib/auth";

const schema = z.object({
  payoutId: z.string().min(1),
  action: z.enum(["APPROVE", "REJECT"]),
});

export async function POST(req: Request) {
  try {
    const session = await requireRole(["ADMIN"]);
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payout action" }, { status: 400 });
    }

    const payout = await prisma.payout.findUnique({
      where: { id: parsed.data.payoutId },
    });
    if (!payout) {
      return NextResponse.json({ error: "Payout not found" }, { status: 404 });
    }

    if (parsed.data.action === "REJECT") {
      const rejected = await prisma.payout.update({
        where: { id: payout.id },
        data: { status: "REJECTED" },
      });
      await writeAuditLog({
        actorId: session.userId,
        actorRole: session.role,
        action: "PAYOUT_REJECTED",
        entityType: "Payout",
        entityId: payout.id,
        tenantId: payout.developerId,
      });
      return NextResponse.json({ payout: rejected });
    }

    if (payout.status === "PENDING") {
      const firstApproved = await prisma.payout.update({
        where: { id: payout.id },
        data: { status: "FIRST_APPROVED", firstApproverId: session.userId },
      });
      await writeAuditLog({
        actorId: session.userId,
        actorRole: session.role,
        action: "PAYOUT_FIRST_APPROVAL",
        entityType: "Payout",
        entityId: payout.id,
        tenantId: payout.developerId,
      });
      return NextResponse.json({ payout: firstApproved });
    }

    if (payout.status === "FIRST_APPROVED") {
      if (payout.firstApproverId === session.userId) {
        return NextResponse.json(
          { error: "Two-person rule: second approver must be a different admin" },
          { status: 409 }
        );
      }

      const released = await prisma.$transaction(async (tx) => {
        const p = await tx.payout.update({
          where: { id: payout.id },
          data: {
            status: "RELEASED",
            secondApproverId: session.userId,
            releasedAt: new Date(),
          },
        });

        await postLedgerEntry(
          {
            debitAccount: "ESCROW_LIABILITY",
            creditAccount: "DEVELOPER_PAYABLE",
            amountBdt: payout.amountBdt,
            reference: `PAYOUT-REL-${payout.id}`,
            note: "Two-person approved escrow release",
          },
          tx
        );

        await writeAuditLog(
          {
            actorId: session.userId,
            actorRole: session.role,
            action: "PAYOUT_RELEASED",
            entityType: "Payout",
            entityId: payout.id,
            tenantId: payout.developerId,
            after: { firstApproverId: payout.firstApproverId, secondApproverId: session.userId },
          },
          tx
        );
        return p;
      });

      return NextResponse.json({ payout: released });
    }

    return NextResponse.json({ error: "Payout already finalized" }, { status: 409 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN" || msg === "MFA_REQUIRED") {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
