import { NextResponse } from "next/server";
import { generateTotpCode } from "@/lib/auth";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 404 });
  }
  return NextResponse.json({ code: generateTotpCode("JBSWY3DPEHPK3PXP") });
}
