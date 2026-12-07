import crypto from "crypto";
import express from "express";
import { z } from "zod";
import { prisma } from "../lib.js";
import { auth, allow } from "../middleware.js";

const router = express.Router();
const asyncRoute = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const walkinSchema = z.object({
  slotId: z.string().min(1),
  vehicleType: z.enum(["BIKE", "CAR", "SUV"]),
  vehicleNumber: z.string().trim().min(2).max(20),
  phone: z.string().trim().min(5).max(30),
  customerName: z.string().trim().min(2).max(100),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  totalAmount: z.number().int().positive(),
  paymentMode: z.enum(["CASH", "CARD", "UPI"]),
  utr: z.string().regex(/^\d{12}$/).optional()
});

router.post("/", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
  const parsed = walkinSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid walk-in entry or payment details." });
  }
  const data = parsed.data;
  if (new Date(data.endTime) <= new Date(data.startTime)) {
    return res.status(400).json({ message: "End time must be after start time." });
  }
  if (data.paymentMode === "UPI" && !data.utr) {
    return res.status(400).json({ message: "Enter the 12-digit UPI transaction ID / UTR." });
  }
  if (data.paymentMode !== "UPI" && data.utr) {
    return res.status(400).json({ message: "A UTR is only accepted for UPI payments." });
  }

  const booking = await prisma.$transaction(async (tx) => {
    const activeBooking = await tx.booking.findFirst({
      where: {
        slotId: data.slotId,
        status: { notIn: ["COMPLETED", "CANCELLED"] }
      },
      select: { id: true }
    });
    if (activeBooking) return null;

    const claimedSlot = await tx.parkingSlot.updateMany({
      where: { id: data.slotId, status: "AVAILABLE", vehicleType: data.vehicleType },
      data: { status: "OCCUPIED" }
    });
    if (claimedSlot.count !== 1) {
      return null;
    }
    const slot = await tx.parkingSlot.findUnique({ where: { id: data.slotId } });

    const created = await tx.booking.create({
      data: {
        bookingCode: `SP-${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
        qrToken: crypto.randomBytes(24).toString("hex"),
        userId: req.user.id,
        slotId: slot.id,
        vehicleType: data.vehicleType,
        vehicleNumber: data.vehicleNumber.toUpperCase(),
        customerName: data.customerName,
        customerPhone: data.phone,
        startTime: new Date(data.startTime),
        endTime: new Date(data.endTime),
        totalAmount: data.totalAmount,
        status: "CONFIRMED",
        payment: {
          create: {
            amount: data.totalAmount,
            status: "PAID",
            provider: data.paymentMode,
            providerPaymentId: data.utr || null
          }
        }
      },
      include: { slot: true, payment: true }
    });

    return created;
  });

  if (!booking) {
    return res.status(409).json({ message: "That slot is no longer available. Refresh slots and try again." });
  }

  res.status(201).json({
    booking: {
      ...booking,
      phone: data.phone,
      customerName: data.customerName,
      paymentMode: data.paymentMode,
      vehicleCategory: data.vehicleType,
      isWalkin: true
    }
  });
}));

export default router;
