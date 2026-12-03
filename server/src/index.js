
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import Razorpay from "razorpay";
import QRCode from "qrcode";
import { z } from "zod";
import { prisma, safeUser } from "./lib.js";
import { auth, allow } from "./middleware.js";

const app = express();

app.use(helmet());
const allowedOrigins = (process.env.CLIENT_ORIGIN || process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)
  .map((origin) => new URL(origin).origin);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    callback(new Error("Origin is not allowed by CORS"));
  }
}));
app.use(express.json());

const razorpay = process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  ? new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    })
  : null;

const asyncRoute = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(10),
  password: z.string().min(6)
});

app.get("/api/health", (req, res) => {
  res.json({ status: "SmartPark 3D API running" });
});

app.post("/api/auth/register", asyncRoute(async (req, res) => {
  const data = registerSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(data.password, 12);

  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email.toLowerCase(),
      phone: data.phone,
      passwordHash,
      role: "CUSTOMER"
    }
  });

  res.status(201).json({ user: safeUser(user) });
}));

app.post("/api/auth/login", asyncRoute(async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email: String(email).toLowerCase() }
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  const token = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  res.json({ token, user: safeUser(user) });
}));

app.get("/api/auth/me", auth, (req, res) => {
  res.json({ user: req.user });
});

app.get("/api/slots", asyncRoute(async (req, res) => {
  const slots = await prisma.parkingSlot.findMany({
    orderBy: [{ floor: "asc" }, { slotNumber: "asc" }]
  });
  res.json({ slots });
}));

app.post("/api/bookings", auth, allow("CUSTOMER"), asyncRoute(async (req, res) => {
  const { slotId, vehicleType, vehicleNumber, startTime, endTime } = req.body;

  const start = new Date(startTime);
  const end = new Date(endTime);

  if (!slotId || !vehicleNumber || !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) || end <= start) {
    return res.status(400).json({ message: "Invalid booking details" });
  }

  const slot = await prisma.parkingSlot.findUnique({ where: { id: slotId } });

  if (!slot || slot.status !== "AVAILABLE" || slot.vehicleType !== vehicleType) {
    return res.status(400).json({ message: "Parking slot is not available" });
  }

  const hours = Math.ceil((end - start) / 3600000);
  const totalAmount = hours * slot.pricePerHour;

  const booking = await prisma.booking.create({
    data: {
      bookingCode: "SP-" + crypto.randomBytes(5).toString("hex").toUpperCase(),
      qrToken: crypto.randomBytes(24).toString("hex"),
      userId: req.user.id,
      slotId,
      vehicleType,
      vehicleNumber: String(vehicleNumber).toUpperCase(),
      startTime: start,
      endTime: end,
      totalAmount,
      payment: { create: { amount: totalAmount } }
    },
    include: { slot: true, payment: true }
  });

  res.status(201).json({ booking });
}));

app.get("/api/bookings/mine", auth, asyncRoute(async (req, res) => {
  const bookings = await prisma.booking.findMany({
    where: { userId: req.user.id },
    include: { slot: true, payment: true },
    orderBy: { createdAt: "desc" }
  });

  res.json({
    bookings: bookings.map(({ qrToken, ...booking }) => ({
      ...booking,
      qrToken
    }))
  });
}));

app.get("/api/bookings/:id/ticket", auth, asyncRoute(async (req, res) => {
  const booking = await prisma.booking.findFirst({
    where: { id: req.params.id, userId: req.user.id },
    include: { slot: true, payment: true }
  });

  if (!booking) return res.status(404).json({ message: "Booking not found" });

  const qrData = await QRCode.toDataURL(booking.qrToken);
  res.json({
    booking: {
      ...booking,
      qrData
    }
  });
}));

app.get("/api/admin/overview", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
  app.get("/api/admin/bookings", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
  const bookings = await prisma.booking.findMany({
    include: { user: true, slot: true, payment: true },
    orderBy: { createdAt: "desc" }
  });
  res.json({ bookings });
}));
  const [users, bookings, slots, paid] = await Promise.all([
    prisma.user.count(),
    prisma.booking.count(),
    prisma.parkingSlot.count(),
    prisma.payment.aggregate({
      where: { status: "PAID" },
      _sum: { amount: true }
    })
  ]);

  res.json({
    users,
    bookings,
    slots,
    revenue: paid._sum.amount || 0
  });
}));

app.post("/api/admin/slots", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
  const { slotNumber, floor, vehicleType, pricePerHour } = req.body;

  const slot = await prisma.parkingSlot.create({
    data: { slotNumber, floor, vehicleType, pricePerHour }
  });

  res.status(201).json({ slot });
}));

app.post("/api/payments/razorpay/order", auth, allow("CUSTOMER"), asyncRoute(async (req, res) => {
  if (!razorpay) {
    return res.status(503).json({ message: "Razorpay test keys are not configured" });
  }

  const booking = await prisma.booking.findFirst({
    where: { id: req.body.bookingId, userId: req.user.id },
    include: { payment: true }
  });

  if (!booking || !booking.payment) {
    return res.status(404).json({ message: "Booking not found" });
  }

  const order = await razorpay.orders.create({
    amount: booking.totalAmount,
    currency: "INR",
    receipt: booking.bookingCode
  });

  await prisma.payment.update({
    where: { bookingId: booking.id },
    data: { provider: "RAZORPAY", providerOrderId: order.id }
  });

  res.json({
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID
  });
}));

app.post("/api/payments/razorpay/verify", auth, allow("CUSTOMER"), asyncRoute(async (req, res) => {
  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  const payment = await prisma.payment.findFirst({
    where: {
      bookingId,
      booking: { userId: req.user.id }
    },
    include: { booking: true }
  });

  if (!payment || payment.providerOrderId !== razorpay_order_id) {
    return res.status(400).json({ message: "Payment order not found" });
  }

  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (expected !== razorpay_signature) {
    return res.status(400).json({ message: "Payment signature verification failed" });
  }

  await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "PAID",
        provider: "RAZORPAY",
        providerPaymentId: razorpay_payment_id
      }
    }),
    prisma.booking.update({
      where: { id: bookingId },
      data: { status: "CONFIRMED" }
    })
  ]);

  res.json({ message: "Payment verified. Booking confirmed." });
}));

app.post("/api/security/scan", auth, allow("ADMIN", "SECURITY"), asyncRoute(async (req, res) => {
  const { qrToken, action } = req.body;

  if (!["CHECK_IN", "CHECK_OUT"].includes(action)) {
    return res.status(400).json({ message: "Invalid scan action" });
  }

  const booking = await prisma.booking.findUnique({
    where: { qrToken },
    include: { user: true, slot: true, payment: true }
  });

  if (!booking || booking.status !== "CONFIRMED" || booking.payment?.status !== "PAID") {
    return res.status(400).json({ message: "Invalid ticket or payment not confirmed" });
  }

  await prisma.scanLog.create({
    data: { qrToken, action }
  });

  res.json({
    message: action === "CHECK_IN" ? "Vehicle checked in" : "Vehicle checked out",
    booking: {
      bookingCode: booking.bookingCode,
      vehicleNumber: booking.vehicleNumber,
      customer: booking.user.name,
      slot: booking.slot.slotNumber
    }
  });
}));

app.use((err, req, res, next) => {
  console.error(err);

  if (err instanceof z.ZodError) {
    return res.status(400).json({ message: "Invalid input", errors: err.issues });
  }

  if (err.code === "P2002") {
    return res.status(409).json({ message: "Email, phone or slot already exists" });
  }

  res.status(500).json({ message: "Server error" });
});

const port = Number(process.env.PORT || 4000);

app.listen(port, () => {
  console.log(`SmartPark 3D API running at http://localhost:${port}`);
});
