import { NextResponse } from "next/server";
import { prisma } from "@propview/db";

export async function GET() {
  await prisma.$queryRaw`SELECT 1`;
  return NextResponse.json({ ok: true, timestamp: new Date().toISOString() });
}
