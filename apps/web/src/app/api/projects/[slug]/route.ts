import { NextResponse } from "next/server";
import { prisma } from "@propview/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const now = new Date();

  const project = await prisma.project.findUnique({
    where: { slug },
    include: {
      developer: {
        select: {
          id: true,
          companyName: true,
          verificationStatus: true,
          verificationLevel: true,
          rajukRegNo: true,
          deliveredProjects: true,
        },
      },
      buildings: {
        include: {
          floors: { orderBy: { floorNumber: "asc" } },
          units: { orderBy: [{ floor: { floorNumber: "asc" } }, { unitNumber: "asc" }] },
        },
      },
    },
  });

  if (!project || !project.isPublished) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // Normalize expired holds in live response
  const normalized = {
    ...project,
    amenities: JSON.parse(project.amenitiesJson) as string[],
    buildings: project.buildings.map((b) => ({
      ...b,
      units: b.units.map((u) => ({
        ...u,
        status:
          u.status === "HELD" && u.holdExpiresAt && u.holdExpiresAt < now
            ? "AVAILABLE"
            : u.status,
      })),
    })),
  };

  return NextResponse.json({ project: normalized });
}
