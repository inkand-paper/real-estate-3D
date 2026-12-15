import assert from "node:assert/strict";
import test from "node:test";
import {
  createSessionToken,
  generateTotpCode,
  verifySessionToken,
  verifyTotp,
} from "../src/lib/auth";
import { paymentGateway } from "../src/lib/payment";

test("Session token signs and rejects tampered payloads", () => {
  const token = createSessionToken({
    userId: "u1",
    email: "dev@propview.bd",
    name: "Dev",
    role: "DEVELOPER",
    developerId: "dev-1",
    mfaVerified: true,
  });

  const valid = verifySessionToken(token);
  assert.equal(valid?.userId, "u1");
  assert.equal(valid?.role, "DEVELOPER");

  const tampered = token.slice(0, -4) + "AAAA";
  assert.equal(verifySessionToken(tampered), null);
});

test("TOTP MFA verifies current window code and rejects invalid codes", () => {
  const secret = "JBSWY3DPEHPK3PXP";
  const code = generateTotpCode(secret);
  assert.equal(verifyTotp(secret, code), true);
  assert.equal(verifyTotp(secret, "000000"), false);
});

test("Payment gateway HMAC signature verifies authentic payloads only", () => {
  const payload = JSON.stringify({
    bookingId: "bk_1",
    gatewayRef: "SSL-1",
    paidAmountBdt: 250000,
  });
  const sig = paymentGateway.signWebhookPayload(payload);
  assert.equal(paymentGateway.verifyWebhookSignature(payload, sig), true);
  assert.equal(
    paymentGateway.verifyWebhookSignature(
      payload.replace("250000", "100"),
      sig
    ),
    false
  );
});
