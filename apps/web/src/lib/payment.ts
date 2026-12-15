import crypto from "node:crypto";

const WEBHOOK_SECRET =
  process.env.PAYMENT_WEBHOOK_SECRET || "whsec_dev_secret_change_in_production";

export interface PaymentIntent {
  gatewayRef: string;
  checkoutUrl: string;
  amountBdt: number;
}

export interface PaymentGatewayAdapter {
  providerName: string;
  createEscrowIntent(params: {
    bookingId: string;
    bookingRef: string;
    amountBdt: number;
    buyerEmail: string;
  }): Promise<PaymentIntent>;
  signWebhookPayload(payload: string): string;
  verifyWebhookSignature(payload: string, signature: string): boolean;
}

export class MockBangladeshGateway implements PaymentGatewayAdapter {
  providerName = "mock-sslcommerz-escrow";

  async createEscrowIntent(params: {
    bookingId: string;
    bookingRef: string;
    amountBdt: number;
    buyerEmail: string;
  }): Promise<PaymentIntent> {
    const gatewayRef = `SSL-ESC-${params.bookingRef}`;
    return {
      gatewayRef,
      checkoutUrl: `/bookings/${params.bookingId}?gatewayRef=${encodeURIComponent(gatewayRef)}`,
      amountBdt: params.amountBdt,
    };
  }

  signWebhookPayload(payload: string): string {
    return crypto
      .createHmac("sha256", WEBHOOK_SECRET)
      .update(payload)
      .digest("hex");
  }

  verifyWebhookSignature(payload: string, signature: string): boolean {
    const expected = this.signWebhookPayload(payload);
    if (expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  }
}

export const paymentGateway: PaymentGatewayAdapter = new MockBangladeshGateway();
