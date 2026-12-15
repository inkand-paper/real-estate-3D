import { NextResponse } from "next/server";
import { z } from "zod";
import { BookingError, confirmBookingFromWebhook } from "@propview/db";
import { paymentGateway } from "@/lib/payment";

const webhookSchema = z.object({
  bookingId: z.string().min(1),
  gatewayRef: z.string().min(1),
  paidAmountBdt: z.number().int().positive(),
});

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-gateway-signature") || "";

    if (!paymentGateway.verifyWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    const parsed = webhookSchema.safeParse(JSON.parse(rawBody));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid webhook payload" }, { status: 400 });
    }

    const result = await confirmBookingFromWebhook(parsed.data);
    return NextResponse.json({
      ok: true,
      idempotentReplay: result.idempotentReplay,
      booking: result.booking,
    });
  } catch (err) {
    if (err instanceof BookingError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Webhook error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
