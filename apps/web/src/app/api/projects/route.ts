import { NextResponse } from "next/server";
import { prisma } from "@propview/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const area = searchParams.get("area")?.trim() || "";
  const beds = Number(searchParams.get("beds") || "0");
  const q = searchParams.get("q")?.trim().toLowerCase() || "";

  const projects = await prisma.project.findMany({
    where: {
      isPublished: true,
      developer: { verificationStatus: "VERIFIED" },
      ...(area ? { area } : {}),
    },
    include: {
      developer: {
        select: {
          id: true,
          companyName: true,
          verificationLevel: true,
          deliveredProjects: true,
        },
      },
      buildings: {
        include: {
          units: {
            select: {
              id: true,
              bedrooms: true,
              priceBdt: true,
              status: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const filtered = projects
    .filter((p) => {
      if (q) {
        const hay = `${p.title} ${p.titleBn} ${p.area} ${p.address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (beds > 0) {
        const hasBed = p.buildings.some((b) =>
          b.units.some((u) => u.bedrooms >= beds && u.status === "AVAILABLE")
        );
        if (!hasBed) return false;
      }
      return true;
    })
    .map((p) => {
      const allUnits = p.buildings.flatMap((b) => b.units);
      const availableUnits = allUnits.filter((u) => u.status === "AVAILABLE");
      const minPrice = allUnits.length
        ? Math.min(...allUnits.map((u) => u.priceBdt))
        : 0;
      return {
        id: p.id,
        slug: p.slug,
        title: p.title,
        titleBn: p.titleBn,
        area: p.area,
        city: p.city,
        address: p.address,
        lat: p.lat,
        lng: p.lng,
        handoverDate: p.handoverDate,
        status: p.status,
        developer: p.developer,
        totalUnits: allUnits.length,
        availableUnits: availableUnits.length,
        minPriceBdt: minPrice,
      };
    });

  return NextResponse.json({ projects: filtered });
}
