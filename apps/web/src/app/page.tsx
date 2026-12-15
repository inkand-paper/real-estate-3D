import { prisma } from "@propview/db";
import { DiscoverClient, type ProjectSummary } from "@/components/DiscoverClient";
import { getLocale } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const locale = await getLocale();

  const rows = await prisma.project.findMany({
    where: {
      isPublished: true,
      developer: { verificationStatus: "VERIFIED" },
    },
    include: {
      developer: {
        select: {
          companyName: true,
          verificationLevel: true,
          deliveredProjects: true,
        },
      },
      buildings: {
        include: {
          units: { select: { priceBdt: true, status: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const projects: ProjectSummary[] = rows.map((p) => {
    const allUnits = p.buildings.flatMap((b) => b.units);
    const availableUnits = allUnits.filter((u) => u.status === "AVAILABLE").length;
    const minPriceBdt = allUnits.length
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
      availableUnits,
      minPriceBdt,
    };
  });

  return <DiscoverClient projects={projects} locale={locale} />;
}
