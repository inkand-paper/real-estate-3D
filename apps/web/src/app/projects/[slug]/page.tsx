import { notFound } from "next/navigation";
import { prisma } from "@propview/db";
import type { UnitStatus } from "@propview/shared";
import { ProjectExplorer, type ProjectDetailData } from "@/components/ProjectExplorer";
import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [locale, session, project] = await Promise.all([
    getLocale(),
    getSession(),
    prisma.project.findUnique({
      where: { slug },
      include: {
        developer: {
          select: {
            companyName: true,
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
    }),
  ]);

  if (!project || !project.isPublished) {
    notFound();
  }

  const now = new Date();
  const detail: ProjectDetailData = {
    id: project.id,
    slug: project.slug,
    title: project.title,
    titleBn: project.titleBn,
    description: project.description,
    descriptionBn: project.descriptionBn,
    area: project.area,
    address: project.address,
    handoverDate: project.handoverDate,
    status: project.status,
    amenities: JSON.parse(project.amenitiesJson) as string[],
    developer: project.developer,
    buildings: project.buildings.map((b) => ({
      id: b.id,
      name: b.name,
      totalFloors: b.totalFloors,
      activeModelUrl: b.activeModelUrl,
      modelVersion: b.modelVersion,
      floors: b.floors.map((f) => ({
        id: f.id,
        floorNumber: f.floorNumber,
        label: f.label,
      })),
      units: b.units.map((u) => ({
        id: u.id,
        unitCode: u.unitCode,
        unitNumber: u.unitNumber,
        bedrooms: u.bedrooms,
        bathrooms: u.bathrooms,
        facing: u.facing,
        carpetAreaSqft: u.carpetAreaSqft,
        builtUpAreaSqft: u.builtUpAreaSqft,
        balconyAreaSqft: u.balconyAreaSqft,
        priceBdt: u.priceBdt,
        bookingTokenBdt: u.bookingTokenBdt,
        status: (u.status === "HELD" && u.holdExpiresAt && u.holdExpiresAt < now
          ? "AVAILABLE"
          : u.status) as UnitStatus,
        floorId: u.floorId,
      })),
    })),
  };

  return (
    <ProjectExplorer
      initialProject={detail}
      locale={locale}
      isSignedIn={Boolean(session)}
    />
  );
}
