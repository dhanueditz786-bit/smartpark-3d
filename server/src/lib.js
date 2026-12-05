
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

export function safeUser(user) {
  if (!user) return null;

  const { passwordHash, resetOtp, resetOtpExpiry, ...safe } = user;
  return safe;
}
