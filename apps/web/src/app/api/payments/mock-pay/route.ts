import { NextResponse } from "next/server";
import { z } from "zod";
import { confirmBookingFromWebhook, prisma } from "@propview/db";
import { getSession } from "@/lib/auth";
import { paymentGateway } from "@/lib/payment";

const schema = z.object({
  bookingId: z.string().min(1),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bookingId" }, { status: 400 });
  }

  // Server-side lookup only: client never supplies amount
  const booking = await prisma.booking.findUnique({
    where: { id: parsed.data.bookingId },
  });
  if (!booking || booking.buyerId !== session.userId) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const payload = JSON.stringify({
    bookingId: booking.id,
    gatewayRef: `SSL-ESC-${booking.bookingRef}`,
    paidAmountBdt: booking.tokenAmountBdt,
  });
  const sig = paymentGateway.signWebhookPayload(payload);
  if (!paymentGateway.verifyWebhookSignature(payload, sig)) {
    return NextResponse.json({ error: "Signature verification failed" }, { status: 500 });
  }

  const result = await confirmBookingFromWebhook({
    bookingId: booking.id,
    gatewayRef: `SSL-ESC-${booking.bookingRef}`,
    paidAmountBdt: booking.tokenAmountBdt,
  });

  return NextResponse.json({ ok: true, booking: result.booking });
}
