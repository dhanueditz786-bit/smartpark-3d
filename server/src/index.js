
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import nodemailer from "nodemailer";
import Razorpay from "razorpay";
import QRCode from "qrcode";
import { fileURLToPath } from "url";
import { z } from "zod";
import { prisma, safeUser } from "./lib.js";
import { auth, allow } from "./middleware.js";
import supportRoutes from "./routes/support.js";
import settingsRoutes from "./routes/settings.js";
import walkinRoutes from "./routes/walkins.js";

const app = express();
const clientDistPath = fileURLToPath(new URL("../../client/dist", import.meta.url));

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
app.use("/api/support", supportRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/admin/walkins", walkinRoutes);

const razorpay = process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  ? new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    })
  : null;
const mailer = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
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

const publicBookingSchema = z.object({
  slotId: z.string().min(1),
  vehicleType: z.enum(["CAR", "BIKE"]),
  vehicleCategory: z.enum(["HATCHBACK_SEDAN", "SUV", "LUXURY_SPORTS", "EV", "BIKE"]),
  vehicleNumber: z.string().trim().min(2).max(20),
  phone: z.string().trim().min(5).max(30),
  customerName: z.string().trim().max(100).optional(),
  hours: z.number().int().min(1).max(72)
});

const publicVehicleCategoryLabels = {
  HATCHBACK_SEDAN: "Hatchback/Sedan",
  SUV: "SUV",
  LUXURY_SPORTS: "Luxury/Sports Car",
  EV: "EV",
  BIKE: "Bike"
};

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
  const body = req.body || {};
  const email = String(body.email || "").trim().toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  const user = await prisma.user.findUnique({
    where: { email }
  });

  const loginLog = await prisma.loginLog.create({
    data: {
      userId: user?.id || null,
      userName: user?.name || "Unknown user",
      userEmail: email || "Not provided",
      role: user?.role || "UNKNOWN",
      ipAddress: req.ip || req.socket.remoteAddress || "Unknown",
      deviceInfo: req.get("user-agent") || "Unknown",
      status: user && password && await bcrypt.compare(password, user.passwordHash)
        ? "SUCCESS"
        : "FAILED"
    }
  });

  if (!user || loginLog.status !== "SUCCESS") {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  const token = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  res.json({ token, user: safeUser(user) });
}));

const passwordResetUser = async (identifier) => {
  const value = String(identifier || "").trim();
  if (!value) return null;
  return value.includes("@")
    ? prisma.user.findUnique({ where: { email: value.toLowerCase() } })
    : prisma.user.findUnique({ where: { phone: value } });
};

app.post("/api/auth/forgot-password", asyncRoute(async (req, res) => {
  const identifier = String((req.body || {}).identifier || "").trim();
  if (!identifier) return res.status(400).json({ message: "Enter your email or phone number" });

  const user = await passwordResetUser(identifier);
  if (!user) {
    return res.json({ message: "If an account exists, a reset code will be sent to its registered email." });
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  await prisma.user.update({
    where: { id: user.id },
    data: { resetOtp: otp, resetOtpExpiry: new Date(Date.now() + 10 * 60 * 1000) }
  });

  if (mailer) {
    try {
      await mailer.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: user.email,
        subject: "SmartPark 3D password reset code",
        text: `Your SmartPark 3D password reset code is ${otp}. It expires in 10 minutes.`
      });
    } catch (error) {
      console.error("Password reset email delivery failed:", error);
      return res.status(502).json({ message: "Unable to deliver the reset code right now. Please try again later." });
    }
    return res.json({ message: "Reset code sent to the account's registered email." });
  }

  res.json({
    message: "Demo mode: enter this preview code to continue. It expires in 10 minutes.",
    demoOtp: otp
  });
}));

app.post("/api/auth/verify-otp", asyncRoute(async (req, res) => {
  const body = req.body || {};
  const otp = String(body.otp || "");
  if (!/^\d{6}$/.test(otp)) {
    return res.status(400).json({ message: "Enter a valid 6-digit code" });
  }

  const user = await passwordResetUser(body.identifier);
  if (!user || user.resetOtp !== otp || !user.resetOtpExpiry ||
      user.resetOtpExpiry.getTime() <= Date.now()) {
    return res.status(400).json({ message: "Invalid or expired reset code" });
  }

  res.json({ message: "Code verified" });
}));

app.post("/api/auth/reset-password", asyncRoute(async (req, res) => {
  const body = req.body || {};
  const otp = String(body.otp || "");
  const { newPassword } = body;
  if (!/^\d{6}$/.test(otp) || typeof newPassword !== "string" || newPassword.length < 6) {
    return res.status(400).json({ message: "Enter a valid code and a password of at least 6 characters" });
  }

  const user = await passwordResetUser(body.identifier);
  if (!user || user.resetOtp !== otp || !user.resetOtpExpiry ||
      user.resetOtpExpiry.getTime() <= Date.now()) {
    return res.status(400).json({ message: "Invalid or expired reset code" });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(newPassword, 12),
      resetOtp: null,
      resetOtpExpiry: null
    }
  });
  res.json({ message: "Password updated. You can now log in." });
}));

app.get("/api/auth/me", auth, (req, res) => {
  res.json({ user: req.user });
});

app.get("/api/auth/admin/users-activity", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
  const [users, loginLogs] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        createdAt: true,
        _count: { select: { bookings: true } }
      },
      orderBy: { createdAt: "desc" }
    }),
    prisma.loginLog.findMany({
      orderBy: { loginTime: "desc" },
      take: 500,
      select: {
        userName: true,
        userEmail: true,
        role: true,
        ipAddress: true,
        deviceInfo: true,
        status: true,
        loginTime: true
      }
    })
  ]);

  res.json({
    users: users.map(({ _count, ...user }) => ({ ...user, totalBookings: _count.bookings })),
    loginLogs
  });
}));

app.get("/api/slots", asyncRoute(async (req, res) => {
  const [slots, activeBookings] = await Promise.all([
    prisma.parkingSlot.findMany({
      orderBy: [{ floor: "asc" }, { slotNumber: "asc" }]
    }),
    prisma.booking.findMany({
      where: { status: { notIn: ["COMPLETED", "CANCELLED"] } },
      select: { slotId: true }
    })
  ]);
  const occupiedSlotIds = new Set(activeBookings.map((booking) => booking.slotId));
  res.json({
    slots: slots.map((slot) => ({
      ...slot,
      status: occupiedSlotIds.has(slot.id) || slot.status === "BOOKED"
        ? "OCCUPIED"
        : slot.status
    }))
  });
}));

app.get("/api/slots/analytics", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
  const year = req.query.year === undefined ? new Date().getFullYear() : Number(req.query.year);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    return res.status(400).json({ message: "Select a valid year" });
  }

  const [checkIns, payments, bookings, slots] = await Promise.all([
    prisma.scanLog.findMany({
      where: { action: "CHECK_IN" },
      select: { qrToken: true, scannedAt: true }
    }),
    prisma.payment.findMany({
      where: { status: "PAID" },
      select: { amount: true, updatedAt: true }
    }),
    prisma.booking.findMany({ select: { qrToken: true, slotId: true } }),
    prisma.parkingSlot.findMany({
      select: { id: true, slotNumber: true, floor: true }
    })
  ]);

  const monthly = Array.from({ length: 12 }, (_, index) => ({
    month: new Date(Date.UTC(year, index, 1)).toLocaleString("en", { month: "short", timeZone: "UTC" }),
    entries: 0,
    revenue: 0
  }));
  const yearlyMap = new Map();
  const slotByToken = new Map(bookings.map(booking => [booking.qrToken, booking.slotId]));
  const peakSlotCounts = new Map();

  for (const checkIn of checkIns) {
    const entryYear = checkIn.scannedAt.getUTCFullYear();
    const yearStats = yearlyMap.get(entryYear) || { year: entryYear, entries: 0, revenue: 0 };
    yearStats.entries += 1;
    yearlyMap.set(entryYear, yearStats);
    if (entryYear === year) monthly[checkIn.scannedAt.getUTCMonth()].entries += 1;
    const slotId = slotByToken.get(checkIn.qrToken);
    if (slotId) peakSlotCounts.set(slotId, (peakSlotCounts.get(slotId) || 0) + 1);
  }

  for (const payment of payments) {
    const paymentYear = payment.updatedAt.getUTCFullYear();
    const yearStats = yearlyMap.get(paymentYear) || { year: paymentYear, entries: 0, revenue: 0 };
    yearStats.revenue += payment.amount;
    yearlyMap.set(paymentYear, yearStats);
    if (paymentYear === year) monthly[payment.updatedAt.getUTCMonth()].revenue += payment.amount;
  }

  const slotById = new Map(slots.map(slot => [slot.id, slot]));
  const peakSlots = [...peakSlotCounts.entries()]
    .map(([slotId, entries]) => ({ ...slotById.get(slotId), entries }))
    .filter(slot => slot.id)
    .sort((left, right) => right.entries - left.entries)
    .slice(0, 10);

  res.json({
    year,
    monthly,
    yearly: [...yearlyMap.values()].sort((left, right) => left.year - right.year),
    peakSlots
  });
}));

app.post("/api/public/bookings/confirm", asyncRoute(async (req, res) => {
  const parsed = publicBookingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Enter valid customer, vehicle, duration, and slot details." });
  }

  const data = parsed.data;
  const expectedVehicleType = data.vehicleCategory === "BIKE" ? "BIKE" : "CAR";
  if (data.vehicleType !== expectedVehicleType) {
    return res.status(400).json({ message: "Selected category does not match the vehicle type." });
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
    if (claimedSlot.count !== 1) return null;

    const slot = await tx.parkingSlot.findUnique({ where: { id: data.slotId } });
    const startTime = new Date();
    const totalAmount = data.hours * slot.pricePerHour;
    return tx.booking.create({
      data: {
        bookingCode: `SP-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
        qrToken: crypto.randomBytes(24).toString("hex"),
        userId: null,
        slotId: slot.id,
        vehicleType: data.vehicleType,
        vehicleCategory: publicVehicleCategoryLabels[data.vehicleCategory],
        vehicleNumber: data.vehicleNumber.toUpperCase(),
        customerName: data.customerName || null,
        customerPhone: data.phone,
        startTime,
        endTime: new Date(startTime.getTime() + data.hours * 60 * 60 * 1000),
        totalAmount,
        status: "CONFIRMED",
        payment: {
          create: {
            amount: totalAmount,
            status: "PENDING_VERIFICATION",
            provider: "UPI"
          }
        }
      },
      include: { slot: true, payment: true }
    });
  });

  if (!booking) {
    return res.status(409).json({ message: "That slot is no longer available. Choose another slot." });
  }

  res.status(201).json({
    booking: {
      ...booking,
      phone: data.phone,
      vehicleCategory: publicVehicleCategoryLabels[data.vehicleCategory],
      payment: { ...booking.payment, method: "UPI" }
    }
  });
}));

app.post("/api/bookings", auth, allow("CUSTOMER"), asyncRoute(async (req, res) => {
  const { slotId, vehicleType, vehicleNumber, startTime, endTime } = req.body;

  const start = new Date(startTime);
  const end = new Date(endTime);

  if (!slotId || !vehicleNumber || !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) || end <= start) {
    return res.status(400).json({ message: "Invalid booking details" });
  }

  const booking = await prisma.$transaction(async (tx) => {
    const activeBooking = await tx.booking.findFirst({
      where: {
        slotId,
        status: { notIn: ["COMPLETED", "CANCELLED"] }
      },
      select: { id: true }
    });
    if (activeBooking) return null;

    const claimedSlot = await tx.parkingSlot.updateMany({
      where: { id: slotId, status: "AVAILABLE", vehicleType },
      data: { status: "OCCUPIED" }
    });
    if (claimedSlot.count !== 1) return null;

    const slot = await tx.parkingSlot.findUnique({ where: { id: slotId } });
    const hours = Math.ceil((end - start) / 3600000);
    const totalAmount = hours * slot.pricePerHour;
    return tx.booking.create({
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
  });

  if (!booking) {
    return res.status(400).json({ message: "Parking slot is not available" });
  }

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

app.post("/api/security/bookings/:bookingId/verify-upi", auth, allow("ADMIN", "SECURITY"), asyncRoute(async (req, res) => {
  const { bookingId } = req.params;
  const result = await prisma.$transaction(async (tx) => {
    const paymentUpdate = await tx.payment.updateMany({
      where: {
        bookingId,
        provider: "UPI",
        status: "PENDING_VERIFICATION"
      },
      data: { status: "PAID" }
    });
    if (paymentUpdate.count !== 1) return null;

    return tx.booking.update({
      where: { id: bookingId },
      data: { status: "CONFIRMED" },
      include: { slot: true, payment: true }
    });
  });

  if (!result) {
    return res.status(409).json({ message: "This booking is not awaiting UPI verification." });
  }

  res.json({
    message: "UPI payment verified. Scan again to check the vehicle in.",
    booking: {
      ...result,
      customer: result.customerName || result.customerPhone || "Customer",
      payment: { ...result.payment, method: result.payment.provider }
    }
  });
}));

app.get("/api/admin/overview", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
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

app.get("/api/admin/bookings", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
  const bookings = await prisma.booking.findMany({
    include: {
      user: {
        select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true }
      },
      slot: true,
      payment: true
    },
    orderBy: { createdAt: "desc" }
  });
  res.json({
    bookings: bookings.map((booking) => ({
      ...booking,
      customerName: booking.customerName || booking.user?.name || "Guest customer",
      phone: booking.customerPhone || booking.user?.phone,
      isWalkin: Boolean(booking.customerPhone),
      payment: booking.payment
        ? {
            ...booking.payment,
            method: booking.payment.provider,
            utr: booking.payment.providerPaymentId
          }
        : null
    }))
  });
}));

app.post("/api/admin/slots", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
  const { slotNumber, floor, vehicleType, pricePerHour } = req.body;

  const slot = await prisma.parkingSlot.create({
    data: { slotNumber, floor, vehicleType, pricePerHour }
  });

  res.status(201).json({ slot });
}));

app.post("/api/admin/slots/:slotId/release", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
  const { slotId } = req.params;
  const slot = await prisma.$transaction(async (tx) => {
    await tx.booking.updateMany({
      where: {
        slotId,
        status: { notIn: ["COMPLETED", "CANCELLED"] }
      },
      data: { status: "COMPLETED" }
    });
    return tx.parkingSlot.update({
      where: { id: slotId },
      data: { status: "AVAILABLE" }
    });
  });
  res.json({ slot });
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
  const { qrToken: rawTicketCode, action } = req.body;
  const ticketCode = typeof rawTicketCode === "string" ? rawTicketCode.trim() : "";

  if (!["CHECK_IN", "CHECK_OUT"].includes(action)) {
    return res.status(400).json({ message: "Invalid scan action" });
  }
  if (!ticketCode) {
    return res.status(400).json({ message: "Enter a QR token or booking code." });
  }

  const booking = await prisma.booking.findFirst({
    where: {
      OR: [
        { qrToken: ticketCode.toLowerCase() },
        { bookingCode: ticketCode.toUpperCase() }
      ]
    },
    include: { user: true, slot: true, payment: true }
  });

  if (!booking) {
    return res.status(400).json({ message: "Invalid ticket or payment not confirmed" });
  }

  const bookingDetails = {
    id: booking.id,
    bookingCode: booking.bookingCode,
    vehicleNumber: booking.vehicleNumber,
    customer: booking.customerName || booking.user?.name || booking.customerPhone || "Customer",
    slot: booking.slot.slotNumber,
    totalAmount: booking.totalAmount,
    paymentStatus: booking.payment?.status || "PENDING"
  };

  if (booking.status !== "CONFIRMED") {
    return res.status(400).json({ message: `This booking is ${booking.status.toLowerCase()} and cannot be scanned.` });
  }

  if (booking.payment?.status === "PENDING_VERIFICATION") {
    return res.json({
      message: "UPI payment is awaiting Gate/Admin verification. Do not allow entry yet.",
      needsPaymentVerification: true,
      booking: bookingDetails
    });
  }

  if (booking.payment?.status !== "PAID") {
    return res.status(400).json({ message: "Invalid ticket or payment not confirmed" });
  }

  await prisma.$transaction(async (tx) => {
    await tx.scanLog.create({ data: { qrToken: booking.qrToken, action } });
    if (action === "CHECK_OUT") {
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: "COMPLETED" }
      });
      const activeBookings = await tx.booking.count({
        where: {
          slotId: booking.slotId,
          id: { not: booking.id },
          status: { notIn: ["COMPLETED", "CANCELLED"] }
        }
      });
      await tx.parkingSlot.update({
        where: { id: booking.slotId },
        data: { status: activeBookings ? "OCCUPIED" : "AVAILABLE" }
      });
    } else {
      await tx.parkingSlot.update({
        where: { id: booking.slotId },
        data: { status: "OCCUPIED" }
      });
    }
  });

  res.json({
    message: action === "CHECK_IN" ? "Vehicle checked in" : "Vehicle checked out",
    booking: bookingDetails
  });
}));

app.use(express.static(clientDistPath));
app.get("/{*path}", (req, res, next) => {
  if (req.path === "/api" || req.path.startsWith("/api/")) {
    return next();
  }
  res.sendFile(fileURLToPath(new URL("../../client/dist/index.html", import.meta.url)), (error) => {
    if (error) next(error);
  });
});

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
