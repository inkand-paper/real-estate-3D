import assert from "node:assert/strict";
import test from "node:test";
import {
  acquireUnitHold,
  confirmBookingFromWebhook,
  getLedgerSummary,
  prisma,
  refundBooking,
} from "../src";

test("100 concurrent hold attempts on one unit produce exactly one hold", async () => {
  const unit = await prisma.unit.findFirst({
    where: { status: "AVAILABLE" },
  });
  assert.ok(unit, "Expected an AVAILABLE unit in seeded DB");

  const attempts = Array.from({ length: 100 }, (_, i) =>
    acquireUnitHold({
      unitId: unit.id,
      buyerId: "user-buyer-1",
      idempotencyKey: `concurrency-test-${unit.id}-${i}`,
    })
  );

  const results = await Promise.allSettled(attempts);
  const succeeded = results.filter((r) => r.status === "fulfilled");
  const failed = results.filter((r) => r.status === "rejected");

  assert.equal(succeeded.length, 1, "Exactly 1 hold must succeed");
  assert.equal(failed.length, 99, "99 concurrent holds must be rejected");

  const booking = (succeeded[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof acquireUnitHold>>>).value;

  // Confirm booking & test webhook replay idempotency
  const firstConfirm = await confirmBookingFromWebhook({
    bookingId: booking.id,
    gatewayRef: `SSL-TEST-${booking.bookingRef}`,
    paidAmountBdt: booking.tokenAmountBdt,
  });
  assert.equal(firstConfirm.idempotentReplay, false);
  assert.equal(firstConfirm.booking.status, "CONFIRMED");

  const replayConfirm = await confirmBookingFromWebhook({
    bookingId: booking.id,
    gatewayRef: `SSL-TEST-${booking.bookingRef}`,
    paidAmountBdt: booking.tokenAmountBdt,
  });
  assert.equal(replayConfirm.idempotentReplay, true);

  // Verify ledger balances
  const ledger = await getLedgerSummary();
  assert.equal(ledger.isBalanced, true, "Double-entry ledger must balance");

  // Clean up test booking by refunding so unit returns to AVAILABLE
  await refundBooking({
    bookingId: booking.id,
    adminId: "user-admin-1",
    reason: "Automated concurrency test cleanup",
  });

  const restoredUnit = await prisma.unit.findUnique({ where: { id: unit.id } });
  assert.equal(restoredUnit?.status, "AVAILABLE");
});
