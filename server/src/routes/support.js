import express from "express";
import { z } from "zod";
import { prisma } from "../lib.js";
import { auth, allow } from "../middleware.js";

const router = express.Router();
const asyncRoute = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const ticketSchema = z.object({
  name: z.string().trim().min(2).max(100),
  contact: z.string().trim().min(5).max(160),
  category: z.string().trim().min(2).max(80),
  message: z.string().trim().min(5).max(2000)
});

function getHelpReply(message, availableSlots, priceRows) {
  const query = message.toLowerCase();
  const asksHuman = /(admin|human|person|agent|staff|insaan|kisi se baat|baat karna|help desk)/i.test(query);
  const priceQuery = /(price|pricing|rate|cost|charge|kitna|kitne|कितना|कितने|bhav|daam|दाम)/i.test(query);
  const paymentQuery = /(upi|payment|भुगतान|पेमेंट|pay|receipt|रसीद|bill|gpay|google pay|phonepe|transaction|utr)/i.test(query);
  const loginQuery = /(otp|login|log in|password|पासवर्ड|ओटीपी|लॉगिन)/i.test(query);
  const cancelQuery = /(cancel|cancellation|refund|रद्द|रिफंड)/i.test(query);
  const exitQuery = /(exit|gate|checkout|check out|बाहर|निकास|गेट)/i.test(query);
  const category = /(suv|एसयूवी)/i.test(query)
    ? "SUV"
    : /(bike|बाइक|two.?wheeler|2 wheeler)/i.test(query)
      ? "BIKE"
      : /(car|कार|four.?wheeler)/i.test(query)
        ? "CAR"
        : null;

  if (asksHuman) {
    return {
      reply: "Main aapki baat admin tak pahunchane ke liye ticket bana sakta hoon. Neeche “Raise Admin Ticket” dabayein; apna naam aur contact confirm karke issue submit karein.",
      needsHuman: true
    };
  }
  if (needsLiveSlotsQuery(query)) {
    const matchingSlots = category
      ? availableSlots.find((row) => row.vehicleType === category)?._count._all || 0
      : availableSlots.reduce((total, row) => total + row._count._all, 0);
    const liveCounts = availableSlots
      .map((row) => `${row.vehicleType}: ${row._count._all}`)
      .join(", ") || "none";
    const rates = priceRows
      .filter((row) => !category || row.vehicleType === category)
      .map((row) => `${row.vehicleType}: ₹${(row._min.pricePerHour || 0) / 100}/hour`)
      .join(", ");
    return {
      reply: `Live availability: ${matchingSlots} ${category || ""} slot(s) are open right now. Category breakdown: ${liveCounts}.${rates ? ` Current rates: ${rates}.` : ""} Please select an available slot in Book Parking and confirm your booking.`,
      needsHuman: false
    };
  }
  if (priceQuery) {
    const prices = priceRows
      .map((row) => `${row.vehicleType}: ₹${(row._min.pricePerHour || 0) / 100}/hour`)
      .join(", ");
    return {
      reply: prices
        ? `Current slot rates are ${prices}. Rates shown here come from the live slot configuration; the booking screen shows the rate for your selected slot.`
        : "Slot rates are not configured yet. Please raise an admin ticket and the team can confirm the current price.",
      needsHuman: !prices
    };
  }
  if (paymentQuery) {
    return {
      reply: "Payment/receipt help: 1) Open Bookings & History and select your booking. 2) Complete payment using the available payment option. 3) After payment is confirmed, open the booking ticket and choose Print / Save Ticket as PDF. UPI transfers can take a moment to appear; keep your UTR for the admin.",
      needsHuman: false
    };
  }
  if (loginQuery) {
    return {
      reply: "Login/OTP help: 1) On Login, choose “Forgot password?”. 2) Enter the registered email or phone. 3) Enter the 6-digit code before it expires, then save a new password. If no code arrives, check the registered email or raise an admin ticket.",
      needsHuman: false
    };
  }
  if (cancelQuery) {
    return {
      reply: "Cancellation/refund requests need an admin to review the booking and payment. Please raise an admin ticket with your booking ID and registered contact; do not make a second payment while it is being checked.",
      needsHuman: true
    };
  }
  if (exitQuery) {
    return {
      reply: "Gate exit help: keep your paid parking pass ready and ask the gate attendant to scan its QR code using CHECK_OUT. If the scanner rejects it, do not leave before the attendant verifies the booking and payment.",
      needsHuman: true
    };
  }
  return {
    reply: "Main booking, live slot availability, pricing, UPI/receipt, OTP/login, cancellation aur gate-exit mein help kar sakta hoon. Apna sawaal thoda detail mein likhein, ya “Talk to Admin” dabakar ticket raise karein.",
    needsHuman: true
  };
}

function needsLiveSlotsQuery(query) {
  return /(slot|स्लॉट|parking|पार्किंग|space|available|availability|khali|jagah|जगह|खाली)/i.test(query);
}

router.post("/ai-chat", asyncRoute(async (req, res) => {
  const message = z.string().trim().min(1).max(1000).safeParse(req.body?.message);
  if (!message.success) {
    return res.status(400).json({ message: "Enter a message of up to 1000 characters." });
  }

  const query = message.data.toLowerCase();
  const needsLiveSlots = /(slot|स्लॉट|parking|पार्किंग|space|available|availability|khali|jagah|जगह|खाली)/i.test(query);
  const needsLivePrices = /(price|pricing|rate|cost|charge|kitna|kitne|कितना|कितने|bhav|daam|दाम)/i.test(query);
  const [availableSlots, priceRows] = await Promise.all([
    needsLiveSlots
      ? prisma.parkingSlot.groupBy({
          by: ["vehicleType"],
          where: { status: "AVAILABLE" },
          _count: { _all: true }
        })
      : Promise.resolve([]),
    needsLivePrices
      ? prisma.parkingSlot.groupBy({
          by: ["vehicleType"],
          _min: { pricePerHour: true }
        })
      : Promise.resolve([])
  ]);
  res.json(getHelpReply(message.data, availableSlots, priceRows));
}));

router.post("/", asyncRoute(async (req, res) => {
  const parsed = ticketSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Provide your name, a contact method, and a short description of the issue." });
  }
  const ticket = await prisma.supportTicket.create({ data: parsed.data });
  res.status(201).json({ message: "Your support ticket was sent to the admin team.", ticket });
}));

router.get("/admin/tickets", auth, allow("ADMIN"), asyncRoute(async (_req, res) => {
  const tickets = await prisma.supportTicket.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }]
  });
  res.json({ tickets });
}));

router.patch("/admin/tickets/:id/resolve", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
  const resolution = z.string().trim().max(1000).optional().safeParse(req.body?.resolution);
  if (!resolution.success) {
    return res.status(400).json({ message: "Resolution must be 1000 characters or fewer." });
  }
  const ticket = await prisma.supportTicket.update({
    where: { id: req.params.id },
    data: { status: "RESOLVED", resolution: resolution.data || null }
  });
  res.json({ ticket });
}));

export default router;
