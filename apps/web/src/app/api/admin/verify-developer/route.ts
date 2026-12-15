import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, writeAuditLog } from "@propview/db";
import { requireRole } from "@/lib/auth";

const schema = z.object({
  developerId: z.string().min(1),
  verificationStatus: z.enum(["VERIFIED", "REJECTED"]),
  verificationLevel: z.enum(["NONE", "BASIC", "FULL"]),
});

export async function POST(req: Request) {
  try {
    const session = await requireRole(["ADMIN"]);
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid verification payload" }, { status: 400 });
    }

    const updated = await prisma.developer.update({
      where: { id: parsed.data.developerId },
      data: {
        verificationStatus: parsed.data.verificationStatus,
        verificationLevel: parsed.data.verificationLevel,
        verifiedAt: parsed.data.verificationStatus === "VERIFIED" ? new Date() : null,
        verifiedById: session.userId,
      },
    });

    await writeAuditLog({
      actorId: session.userId,
      actorRole: session.role,
      action: "DEVELOPER_VERIFICATION_DECISION",
      entityType: "Developer",
      entityId: updated.id,
      tenantId: updated.id,
      after: parsed.data,
    });

    return NextResponse.json({ developer: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN" || msg === "MFA_REQUIRED") {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
