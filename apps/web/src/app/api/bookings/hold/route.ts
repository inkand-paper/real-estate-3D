import { NextResponse } from "next/server";
import { z } from "zod";
import { acquireUnitHold, BookingError, prisma } from "@propview/db";
import { getSession } from "@/lib/auth";
import { paymentGateway } from "@/lib/payment";

const holdSchema = z.object({
  unitId: z.string().min(1),
  idempotencyKey: z.string().min(8).optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to reserve a unit." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = holdSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const key =
      parsed.data.idempotencyKey ||
      `hold-${session.userId}-${parsed.data.unitId}-${Date.now()}`;

    const booking = await acquireUnitHold({
      unitId: parsed.data.unitId,
      buyerId: session.userId,
      idempotencyKey: key,
    });

    const intent = await paymentGateway.createEscrowIntent({
      bookingId: booking.id,
      bookingRef: booking.bookingRef,
      amountBdt: booking.tokenAmountBdt,
      buyerEmail: session.email,
    });

    return NextResponse.json({ booking, paymentIntent: intent });
  } catch (err) {
    if (err instanceof BookingError) {
      const status = err.code === "UNIT_NOT_FOUND" ? 404 : 409;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    console.error("Hold error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const bookings = await prisma.booking.findMany({
    where: { buyerId: session.userId },
    include: {
      unit: {
        include: {
          floor: true,
          building: { include: { project: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ bookings });
}
