import bcrypt from "bcryptjs";
import { prisma } from "./client";

async function main() {
  console.log("Seeding PropView3D database...");

  const passwordHash = await bcrypt.hash("DemoPass123!", 10);

  // 1. Developers
  const dev1 = await prisma.developer.upsert({
    where: { id: "dev-gulshan-crest" },
    update: {},
    create: {
      id: "dev-gulshan-crest",
      companyName: "Crestline Developments Ltd.",
      registrationNo: "C-148291/2018",
      tradeLicenceNo: "DNCC-TL-2025-88412",
      rajukRegNo: "RAJUK/DEV/2019/412",
      contactEmail: "projects@crestlinedhaka.com",
      contactPhone: "+8801711000111",
      verificationStatus: "VERIFIED",
      verificationLevel: "FULL",
      verifiedAt: new Date("2026-01-15T10:00:00Z"),
      deliveredProjects: 7,
      documents: {
        create: [
          {
            docType: "COMPANY_REG",
            fileName: "crestline_incorporation.pdf",
            storageKey: "docs/dev-gulshan-crest/incorporation.pdf",
            status: "APPROVED",
          },
          {
            docType: "TRADE_LICENCE",
            fileName: "dncc_trade_licence_2026.pdf",
            storageKey: "docs/dev-gulshan-crest/trade_licence.pdf",
            status: "APPROVED",
          },
          {
            docType: "RAJUK_APPROVAL",
            fileName: "rajuk_plan_approval_gulshan.pdf",
            storageKey: "docs/dev-gulshan-crest/rajuk.pdf",
            status: "APPROVED",
          },
        ],
      },
    },
  });

  const dev2 = await prisma.developer.upsert({
    where: { id: "dev-banani-sky" },
    update: {},
    create: {
      id: "dev-banani-sky",
      companyName: "Horizon Urban Builders",
      registrationNo: "C-192044/2021",
      tradeLicenceNo: "DNCC-TL-2025-33109",
      rajukRegNo: "RAJUK/DEV/2022/109",
      contactEmail: "hello@horizonurban.bd",
      contactPhone: "+8801811000222",
      verificationStatus: "VERIFIED",
      verificationLevel: "BASIC",
      verifiedAt: new Date("2026-02-10T10:00:00Z"),
      deliveredProjects: 3,
    },
  });

  await prisma.developer.upsert({
    where: { id: "dev-pending-example" },
    update: {},
    create: {
      id: "dev-pending-example",
      companyName: "Metroline Housing Co.",
      registrationNo: "C-205112/2024",
      tradeLicenceNo: "DSCC-TL-2026-10294",
      contactEmail: "compliance@metroline.bd",
      contactPhone: "+8801911000333",
      verificationStatus: "PENDING",
      verificationLevel: "NONE",
      deliveredProjects: 0,
      documents: {
        create: [
          {
            docType: "TRADE_LICENCE",
            fileName: "dscc_trade_licence.pdf",
            storageKey: "docs/dev-pending-example/trade.pdf",
            status: "SUBMITTED",
          },
        ],
      },
    },
  });

  // 2. Users (Buyer, Developer, 2 Admins for two-person payout rule)
  await prisma.user.upsert({
    where: { email: "buyer@propview.bd" },
    update: {},
    create: {
      id: "user-buyer-1",
      email: "buyer@propview.bd",
      phone: "+8801700000001",
      name: "Nafisa Rahman",
      passwordHash,
      role: "BUYER",
      mfaEnabled: false,
    },
  });

  await prisma.user.upsert({
    where: { email: "developer@propview.bd" },
    update: {},
    create: {
      id: "user-dev-1",
      email: "developer@propview.bd",
      phone: "+8801700000002",
      name: "Tariqul Islam",
      passwordHash,
      role: "DEVELOPER",
      mfaEnabled: true,
      mfaSecret: "JBSWY3DPEHPK3PXP",
      developerId: dev1.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "admin1@propview.bd" },
    update: {},
    create: {
      id: "user-admin-1",
      email: "admin1@propview.bd",
      name: "Farhana Karim (Admin 1)",
      passwordHash,
      role: "ADMIN",
      mfaEnabled: true,
      mfaSecret: "JBSWY3DPEHPK3PXP",
    },
  });

  await prisma.user.upsert({
    where: { email: "admin2@propview.bd" },
    update: {},
    create: {
      id: "user-admin-2",
      email: "admin2@propview.bd",
      name: "Sajid Hossain (Admin 2)",
      passwordHash,
      role: "ADMIN",
      mfaEnabled: true,
      mfaSecret: "JBSWY3DPEHPK3PXP",
    },
  });

  // 3. Projects, Buildings, Floors, Units
  const projectsSeed = [
    {
      id: "proj-gulshan-lakefront",
      developerId: dev1.id,
      slug: "gulshan-lakefront-residences",
      title: "Gulshan Lakefront Residences",
      titleBn: "গুলশান লেকফ্রন্ট রেসিডেন্সেস",
      description:
        "10-storey lake-facing residential tower on Road 71, Gulshan-2 with 4 units per typical floor, rooftop garden, and double-glazed facade.",
      descriptionBn:
        "গুলশান-২ এর ৭১ নম্বর রোডে ১০ তলা লেক-মুখী আবাসিক ভবন, প্রতিটি ফ্লোরে ৪টি করে প্রশস্ত ইউনিট এবং রুফটপ গার্ডেন।",
      area: "Gulshan",
      address: "Plot 14, Road 71, Gulshan-2, Dhaka 1212",
      lat: 23.7925,
      lng: 90.4078,
      handoverDate: "2027-12-01",
      status: "UNDER_CONSTRUCTION",
      amenities: ["Rooftop Garden", "24/7 Generator", "Basement Parking", "EV Charging", "CCTV & Access Control"],
      modelUrl: "/models/gulshan-lakefront.glb",
      codePrefix: "GUL-T1",
      totalFloors: 8,
      basePriceBdt: 28_500_000,
      tokenBdt: 250_000,
      carpetSqft: 1850,
    },
    {
      id: "proj-banani-skycrest",
      developerId: dev2.id,
      slug: "banani-skycrest-tower",
      title: "Banani Skycrest Tower",
      titleBn: "বনানী স্কাইক্রেস্ট টাওয়ার",
      description:
        "Contemporary 6-storey boutique apartment tower in Banani Block F, engineered for natural cross-ventilation and abundant daylight.",
      descriptionBn:
        "বনানী ব্লক এফ-এ ৬ তলা আধুনিক বুটিক অ্যাপার্টমেন্ট টাওয়ার, পর্যাপ্ত আলো-বাতাসের জন্য পরিকল্পিত।",
      area: "Banani",
      address: "House 28, Road 11, Block F, Banani, Dhaka 1213",
      lat: 23.7937,
      lng: 90.4066,
      handoverDate: "2027-06-15",
      status: "UNDER_CONSTRUCTION",
      amenities: ["Fitness Studio", "Community Lounge", "Solar Backup", "Intercom"],
      modelUrl: "/models/banani-skycrest.glb",
      codePrefix: "BAN-T1",
      totalFloors: 6,
      basePriceBdt: 21_000_000,
      tokenBdt: 200_000,
      carpetSqft: 1520,
    },
    {
      id: "proj-dhanmondi-heritage",
      developerId: dev1.id,
      slug: "dhanmondi-heritage-enclave",
      title: "Dhanmondi Heritage Enclave",
      titleBn: "ধানমন্ডি হেরিটেজ এনক্লেভ",
      description:
        "Move-in ready 6-storey family residences near Dhanmondi Lake with generous balconies and dedicated driver waiting area.",
      descriptionBn:
        "ধানমন্ডি লেকের কাছে ৬ তলা রেডি ফ্যামিলি রেসিডেন্স, প্রশস্ত ব্যালকনি ও আধুনিক নিরাপত্তা ব্যবস্থা।",
      area: "Dhanmondi",
      address: "House 19, Road 8A, Dhanmondi, Dhaka 1209",
      lat: 23.7461,
      lng: 90.3742,
      handoverDate: "2026-12-30",
      status: "READY",
      amenities: ["Near Dhanmondi Lake", "Double Lift", "Rainwater Harvesting", "Children Play Area"],
      modelUrl: "/models/dhanmondi-heritage.glb",
      codePrefix: "DHN-T1",
      totalFloors: 6,
      basePriceBdt: 19_200_000,
      tokenBdt: 150_000,
      carpetSqft: 1410,
    },
  ];

  const facings = ["South", "South-East", "North", "East"];

  for (const p of projectsSeed) {
    const existing = await prisma.project.findUnique({ where: { id: p.id } });
    if (existing) continue;

    const project = await prisma.project.create({
      data: {
        id: p.id,
        developerId: p.developerId,
        slug: p.slug,
        title: p.title,
        titleBn: p.titleBn,
        description: p.description,
        descriptionBn: p.descriptionBn,
        city: "Dhaka",
        area: p.area,
        address: p.address,
        lat: p.lat,
        lng: p.lng,
        handoverDate: p.handoverDate,
        status: p.status,
        amenitiesJson: JSON.stringify(p.amenities),
        isPublished: true,
      },
    });

    const building = await prisma.building.create({
      data: {
        projectId: project.id,
        name: "Tower 1",
        totalFloors: p.totalFloors,
        activeModelUrl: p.modelUrl,
        modelVersion: 1,
        modelStage: "STAGE_B_PARAMETRIC",
        validationStatus: "PASSED",
        validationReportJson: JSON.stringify({
          modelVersion: 1,
          stage: "STAGE_B_PARAMETRIC",
          generatedAt: new Date().toISOString(),
          tolerancePercent: 1.5,
          allPassed: true,
          unitsChecked: p.totalFloors * 4,
          unitsPassed: p.totalFloors * 4,
          items: [],
        }),
      },
    });

    for (let f = 1; f <= p.totalFloors; f++) {
      const floor = await prisma.floor.create({
        data: {
          buildingId: building.id,
          floorNumber: f,
          label: `Floor ${f}`,
          elevationMeters: (f - 1) * 3.1,
          floorHeightMeters: 3.1,
        },
      });

      for (let u = 1; u <= 4; u++) {
        const unitCode = `${p.codePrefix}-F${String(f).padStart(2, "0")}-U${String(u).padStart(2, "0")}`;
        const unitNumber = `${f}0${u}`;
        const facing = facings[(u - 1) % facings.length];
        const floorPremium = (f - 1) * 350_000;
        const cornerPremium = u <= 2 ? 600_000 : 0;
        const priceBdt = p.basePriceBdt + floorPremium + cornerPremium;
        const carpet = p.carpetSqft + (u <= 2 ? 120 : 0);
        const balcony = u <= 2 ? 180 : 140;
        const builtUp = Math.round((carpet + balcony) * 1.14);

        let status = "AVAILABLE";
        if (f === 1 && u === 1) status = "SOLD";
        else if (f === 2 && u === 2) status = "BOOKED";

        await prisma.unit.create({
          data: {
            buildingId: building.id,
            floorId: floor.id,
            unitCode,
            unitNumber,
            bedrooms: u <= 2 ? 4 : 3,
            bathrooms: u <= 2 ? 4 : 3,
            facing,
            carpetAreaSqft: carpet,
            builtUpAreaSqft: builtUp,
            balconyAreaSqft: balcony,
            priceBdt,
            bookingTokenBdt: p.tokenBdt,
            status,
          },
        });
      }
    }
  }

  // Sample Payout for Admin two-person approval demo
  const existingPayout = await prisma.payout.findUnique({ where: { id: "payout-demo-1" } });
  if (!existingPayout) {
    await prisma.payout.create({
      data: {
        id: "payout-demo-1",
        developerId: dev1.id,
        amountBdt: 237_500,
        status: "FIRST_APPROVED",
        firstApproverId: "user-admin-1",
      },
    });
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
