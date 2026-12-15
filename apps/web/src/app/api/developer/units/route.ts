import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, writeAuditLog } from "@propview/db";
import { requireRole } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireRole(["DEVELOPER"]);
    if (!session.developerId) {
      return NextResponse.json({ error: "No developer tenant linked" }, { status: 403 });
    }

    const developer = await prisma.developer.findUnique({
      where: { id: session.developerId },
      include: {
        documents: true,
        payouts: { orderBy: { createdAt: "desc" } },
        projects: {
          include: {
            buildings: {
              include: {
                floors: { orderBy: { floorNumber: "asc" } },
                units: {
                  orderBy: [{ floor: { floorNumber: "asc" } }, { unitNumber: "asc" }],
                  include: { priceHistory: { orderBy: { createdAt: "desc" }, take: 5 } },
                },
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ developer });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN" || msg === "MFA_REQUIRED") {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

const patchSchema = z.object({
  unitId: z.string().min(1),
  priceBdt: z.number().int().positive().optional(),
  status: z.enum(["AVAILABLE", "SOLD"]).optional(),
  reason: z.string().max(200).optional(),
});

export async function PATCH(req: Request) {
  try {
    const session = await requireRole(["DEVELOPER"]);
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
    }

    const unit = await prisma.unit.findUnique({
      where: { id: parsed.data.unitId },
      include: { building: { include: { project: true } } },
    });

    if (!unit || unit.building.project.developerId !== session.developerId) {
      return NextResponse.json({ error: "Unit not found in your tenant" }, { status: 404 });
    }

    const newPrice = parsed.data.priceBdt ?? unit.priceBdt;
    const newStatus = parsed.data.status ?? unit.status;

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.unit.update({
        where: { id: unit.id },
        data: { priceBdt: newPrice, status: newStatus, version: { increment: 1 } },
      });

      await tx.unitPriceHistory.create({
        data: {
          unitId: unit.id,
          changedById: session.userId,
          oldPriceBdt: unit.priceBdt,
          newPriceBdt: newPrice,
          oldStatus: unit.status,
          newStatus,
          reason: parsed.data.reason ?? "Inline dashboard update",
        },
      });

      await writeAuditLog(
        {
          actorId: session.userId,
          actorRole: session.role,
          action: "UNIT_UPDATED",
          entityType: "Unit",
          entityId: unit.id,
          tenantId: session.developerId,
          before: { priceBdt: unit.priceBdt, status: unit.status },
          after: { priceBdt: newPrice, status: newStatus },
        },
        tx
      );

      return u;
    });

    return NextResponse.json({ unit: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN" || msg === "MFA_REQUIRED") {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

const csvImportSchema = z.object({
  buildingId: z.string().min(1),
  csvText: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const session = await requireRole(["DEVELOPER"]);
    const body = await req.json();
    const parsed = csvImportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid CSV payload" }, { status: 400 });
    }

    const building = await prisma.building.findUnique({
      where: { id: parsed.data.buildingId },
      include: { project: true, floors: true },
    });
    if (!building || building.project.developerId !== session.developerId) {
      return NextResponse.json({ error: "Building not found in your tenant" }, { status: 404 });
    }

    const lines = parsed.data.csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      return NextResponse.json({ error: "CSV must have header and at least 1 row" }, { status: 400 });
    }

    const rowErrors: { row: number; message: string }[] = [];
    let updatedCount = 0;

    // Expected columns: unitCode,priceBdt,bookingTokenBdt,carpetAreaSqft,builtUpAreaSqft
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim());
      if (cols.length < 5) {
        rowErrors.push({ row: i + 1, message: "Expected 5 columns: unitCode,priceBdt,bookingTokenBdt,carpetAreaSqft,builtUpAreaSqft" });
        continue;
      }
      const [unitCode, priceStr, tokenStr, carpetStr, builtUpStr] = cols;
      const priceBdt = Number(priceStr);
      const bookingTokenBdt = Number(tokenStr);
      const carpetAreaSqft = Number(carpetStr);
      const builtUpAreaSqft = Number(builtUpStr);

      if (!unitCode || !Number.isFinite(priceBdt) || priceBdt <= 0 || !Number.isFinite(carpetAreaSqft) || carpetAreaSqft <= 0) {
        rowErrors.push({ row: i + 1, message: `Invalid numeric values for ${unitCode || "empty unitCode"}` });
        continue;
      }

      const existing = await prisma.unit.findFirst({
        where: { unitCode, buildingId: building.id },
      });
      if (!existing) {
        rowErrors.push({ row: i + 1, message: `Unit ${unitCode} not found in building` });
        continue;
      }

      await prisma.unit.update({
        where: { id: existing.id },
        data: {
          priceBdt: Math.round(priceBdt),
          bookingTokenBdt: Math.round(bookingTokenBdt),
          carpetAreaSqft,
          builtUpAreaSqft,
        },
      });
      updatedCount++;
    }

    await writeAuditLog({
      actorId: session.userId,
      actorRole: session.role,
      action: "UNIT_SCHEDULE_CSV_IMPORT",
      entityType: "Building",
      entityId: building.id,
      tenantId: session.developerId,
      after: { updatedCount, errorCount: rowErrors.length },
    });

    return NextResponse.json({ updatedCount, rowErrors });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN" || msg === "MFA_REQUIRED") {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
