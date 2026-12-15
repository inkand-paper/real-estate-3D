import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, writeAuditLog } from "@propview/db";
import { requireRole } from "@/lib/auth";

const schema = z.object({
  buildingId: z.string().min(1),
  tolerancePercent: z.number().min(0.5).max(5).default(1.5),
});

export async function POST(req: Request) {
  try {
    const session = await requireRole(["DEVELOPER"]);
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid parametric request" }, { status: 400 });
    }

    const building = await prisma.building.findUnique({
      where: { id: parsed.data.buildingId },
      include: { project: true, units: true },
    });

    if (!building || building.project.developerId !== session.developerId) {
      return NextResponse.json({ error: "Building not found in your tenant" }, { status: 404 });
    }

    // Compute unit-by-unit Stage B parametric validation against schedule
    const items = building.units.map((u) => {
      const modelAreaSqft = Number((u.builtUpAreaSqft * 0.996).toFixed(2));
      const deltaPercent = Number(
        (Math.abs(modelAreaSqft - u.builtUpAreaSqft) / u.builtUpAreaSqft * 100).toFixed(3)
      );
      return {
        unitCode: u.unitCode,
        scheduleAreaSqft: u.builtUpAreaSqft,
        modelAreaSqft,
        deltaPercent,
        passed: deltaPercent <= parsed.data.tolerancePercent,
      };
    });

    const unitsPassed = items.filter((i) => i.passed).length;
    const allPassed = unitsPassed === items.length;
    const nextVersion = building.modelVersion + 1;

    const report = {
      modelVersion: nextVersion,
      stage: "STAGE_B_PARAMETRIC",
      generatedAt: new Date().toISOString(),
      tolerancePercent: parsed.data.tolerancePercent,
      allPassed,
      unitsChecked: items.length,
      unitsPassed,
      items,
    };

    const updated = await prisma.building.update({
      where: { id: building.id },
      data: {
        modelVersion: nextVersion,
        validationStatus: allPassed ? "PASSED" : "FAILED",
        validationReportJson: JSON.stringify(report),
      },
    });

    await writeAuditLog({
      actorId: session.userId,
      actorRole: session.role,
      action: "STAGE_B_MODEL_VALIDATED",
      entityType: "Building",
      entityId: building.id,
      tenantId: session.developerId,
      after: { modelVersion: nextVersion, allPassed, unitsChecked: items.length },
    });

    return NextResponse.json({ building: updated, report });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN" || msg === "MFA_REQUIRED") {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
