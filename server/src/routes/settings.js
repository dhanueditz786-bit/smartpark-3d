import express from "express";
import { z } from "zod";
import { prisma } from "../lib.js";
import { auth, allow } from "../middleware.js";

const router = express.Router();
const DEFAULT_UPI = { upiId: "9579293124@ybl", merchantName: "SmartPark 3D" };
const SETTING_KEY = "upi_config";
const asyncRoute = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

async function getUpiConfig() {
  const setting = await prisma.appSetting.findUnique({ where: { key: SETTING_KEY } });
  if (!setting) return DEFAULT_UPI;
  try {
    const config = JSON.parse(setting.value);
    return {
      upiId: config.upiId || DEFAULT_UPI.upiId,
      merchantName: config.merchantName || DEFAULT_UPI.merchantName
    };
  } catch (error) {
    console.error("Stored UPI setting is invalid JSON:", error);
    throw new Error("Stored UPI settings are invalid. An admin must update them.");
  }
}

router.get("/upi", asyncRoute(async (_req, res) => {
  res.json(await getUpiConfig());
}));

router.post("/upi", auth, allow("ADMIN"), asyncRoute(async (req, res) => {
  const parsed = z.object({
    upiId: z.string().trim().regex(/^[\w.-]{2,256}@[A-Za-z][A-Za-z0-9.-]{1,63}$/, "Enter a valid UPI ID."),
    merchantName: z.string().trim().min(2).max(80)
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid UPI settings." });
  }

  const config = parsed.data;
  await prisma.appSetting.upsert({
    where: { key: SETTING_KEY },
    create: { key: SETTING_KEY, value: JSON.stringify(config) },
    update: { value: JSON.stringify(config) }
  });
  res.json(config);
}));

export default router;
