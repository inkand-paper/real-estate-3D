import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma, writeAuditLog } from "@propview/db";
import type { UserRole } from "@propview/shared";
import { createSessionToken, setSessionCookie, verifyTotp } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  totpCode: z.string().optional(),
});

// Simple in-memory rate limit per email (5 attempts / 5 min)
const attempts = new Map<string, { count: number; resetAt: number }>();

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid credentials format" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const now = Date.now();
    const rec = attempts.get(email);
    if (rec && rec.resetAt > now && rec.count >= 5) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait 5 minutes." },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      attempts.set(email, {
        count: (rec && rec.resetAt > now ? rec.count : 0) + 1,
        resetAt: now + 5 * 60 * 1000,
      });
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const requiresMfa = user.role === "DEVELOPER" || user.role === "ADMIN";
    let mfaVerified = !requiresMfa;

    if (requiresMfa) {
      if (!parsed.data.totpCode) {
        return NextResponse.json(
          { error: "MFA_REQUIRED", message: "6-digit TOTP code required for this role" },
          { status: 403 }
        );
      }
      if (!user.mfaSecret || !verifyTotp(user.mfaSecret, parsed.data.totpCode)) {
        return NextResponse.json({ error: "Invalid MFA code" }, { status: 401 });
      }
      mfaVerified = true;
    }

    attempts.delete(email);

    const token = createSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRole,
      developerId: user.developerId,
      mfaVerified,
    });
    await setSessionCookie(token);

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "USER_LOGIN",
      entityType: "User",
      entityId: user.id,
      tenantId: user.developerId,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        developerId: user.developerId,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
