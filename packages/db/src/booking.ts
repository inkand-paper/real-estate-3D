import { prisma } from "./client";
import { writeAuditLog } from "./audit";
import { postLedgerEntry } from "./ledger";

const HOLD_TTL_MINUTES = 15;
const PLATFORM_FEE_RATE = 0.05; // 5% of booking token

export class BookingError extends Error {
  constructor(
    public code:
      | "UNIT_NOT_FOUND"
      | "UNIT_UNAVAILABLE"
      | "BOOKING_NOT_FOUND"
      | "HOLD_EXPIRED"
      | "INVALID_STATE",
    message: string
  ) {
    super(message);
  }
}

export async function acquireUnitHold(params: {
  unitId: string;
  buyerId: string;
  idempotencyKey: string;
}) {
  const existing = await prisma.booking.findUnique({
    where: { idempotencyKey: params.idempotencyKey },
    include: { unit: true },
  });
  if (existing) {
    return existing;
  }

  const now = new Date();
  const holdExpiresAt = new Date(now.getTime() + HOLD_TTL_MINUTES * 60 * 1000);

  return prisma.$transaction(async (tx) => {
    const unit = await tx.unit.findUnique({
      where: { id: params.unitId },
      include: { building: { include: { project: true } } },
    });

    if (!unit) {
      throw new BookingError("UNIT_NOT_FOUND", "Unit not found");
    }

    const isExpiredHold =
      unit.status === "HELD" &&
      unit.holdExpiresAt !== null &&
      unit.holdExpiresAt < now;

    if (unit.status !== "AVAILABLE" && !isExpiredHold) {
      throw new BookingError(
        "UNIT_UNAVAILABLE",
        `Unit ${unit.unitCode} is currently ${unit.status}`
      );
    }

    // Optimistic version lock prevents concurrent double-booking
    const updated = await tx.unit.updateMany({
      where: {
        id: unit.id,
        version: unit.version,
        status: unit.status,
      },
      data: {
        status: "HELD",
        holdExpiresAt,
        version: { increment: 1 },
      },
    });

    if (updated.count !== 1) {
      throw new BookingError(
        "UNIT_UNAVAILABLE",
        `Unit ${unit.unitCode} was just reserved by another buyer`
      );
    }

    if (isExpiredHold) {
      await tx.booking.updateMany({
        where: { unitId: unit.id, status: "HELD" },
        data: { status: "EXPIRED" },
      });
    }

    const bookingRef = `PV-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;
    const platformFeeBdt = Math.round(unit.bookingTokenBdt * PLATFORM_FEE_RATE);

    const booking = await tx.booking.create({
      data: {
        bookingRef,
        unitId: unit.id,
        buyerId: params.buyerId,
        status: "HELD",
        tokenAmountBdt: unit.bookingTokenBdt,
        platformFeeBdt,
        holdExpiresAt,
        idempotencyKey: params.idempotencyKey,
      },
      include: { unit: true },
    });

    await writeAuditLog(
      {
        actorId: params.buyerId,
        actorRole: "BUYER",
        action: "UNIT_HOLD_ACQUIRED",
        entityType: "Booking",
        entityId: booking.id,
        tenantId: unit.building.project.developerId,
        after: { unitCode: unit.unitCode, holdExpiresAt },
      },
      tx
    );

    return booking;
  });
}

export async function confirmBookingFromWebhook(params: {
  bookingId: string;
  gatewayRef: string;
  paidAmountBdt: number;
}) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: params.bookingId },
      include: { unit: { include: { building: { include: { project: true } } } } },
    });

    if (!booking) {
      throw new BookingError("BOOKING_NOT_FOUND", "Booking not found");
    }

    // Idempotent: replayed webhooks change nothing
    if (booking.status === "CONFIRMED") {
      return { booking, idempotentReplay: true };
    }

    if (booking.status !== "HELD") {
      throw new BookingError(
        "INVALID_STATE",
        `Cannot confirm booking in status ${booking.status}`
      );
    }

    if (params.paidAmountBdt !== booking.tokenAmountBdt) {
      throw new BookingError(
        "INVALID_STATE",
        "Payment amount mismatch against server-side booking token"
      );
    }

    const updatedBooking = await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: "CONFIRMED",
        gatewayRef: params.gatewayRef,
        legalStage: "TITLE_CHECK",
      },
      include: { unit: true },
    });

    await tx.unit.update({
      where: { id: booking.unitId },
      data: {
        status: "BOOKED",
        holdExpiresAt: null,
        version: { increment: 1 },
      },
    });

    await postLedgerEntry(
      {
        bookingId: booking.id,
        debitAccount: "GATEWAY_CLEARING",
        creditAccount: "ESCROW_LIABILITY",
        amountBdt: booking.tokenAmountBdt,
        reference: `ESCROW-IN-${booking.bookingRef}`,
        note: `Token received via ${params.gatewayRef}`,
      },
      tx
    );

    await writeAuditLog(
      {
        actorId: booking.buyerId,
        actorRole: "BUYER",
        action: "BOOKING_CONFIRMED",
        entityType: "Booking",
        entityId: booking.id,
        tenantId: booking.unit.building.project.developerId,
        after: { gatewayRef: params.gatewayRef, amountBdt: booking.tokenAmountBdt },
      },
      tx
    );

    return { booking: updatedBooking, idempotentReplay: false };
  });
}

export async function refundBooking(params: {
  bookingId: string;
  adminId: string;
  reason: string;
}) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: params.bookingId },
      include: { unit: { include: { building: { include: { project: true } } } } },
    });
    if (!booking) {
      throw new BookingError("BOOKING_NOT_FOUND", "Booking not found");
    }
    if (booking.status === "REFUNDED") {
      return booking;
    }
    if (booking.status !== "CONFIRMED") {
      throw new BookingError("INVALID_STATE", "Only confirmed bookings can be refunded");
    }

    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: "REFUNDED",
        disputeStatus: "RESOLVED",
        disputeNote: params.reason,
      },
    });

    await tx.unit.update({
      where: { id: booking.unitId },
      data: { status: "AVAILABLE", version: { increment: 1 } },
    });

    await postLedgerEntry(
      {
        bookingId: booking.id,
        debitAccount: "ESCROW_LIABILITY",
        creditAccount: "GATEWAY_REFUND_CLEARING",
        amountBdt: booking.tokenAmountBdt,
        reference: `REFUND-${booking.bookingRef}`,
        note: params.reason,
      },
      tx
    );

    await writeAuditLog(
      {
        actorId: params.adminId,
        actorRole: "ADMIN",
        action: "BOOKING_REFUNDED",
        entityType: "Booking",
        entityId: booking.id,
        tenantId: booking.unit.building.project.developerId,
        after: { reason: params.reason },
      },
      tx
    );

    return updated;
  });
}
