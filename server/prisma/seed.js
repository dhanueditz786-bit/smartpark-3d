
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Admin@123", 12);

  await prisma.user.upsert({
    where: { email: "admin@smartpark.com" },
    update: {},
    create: {
      name: "SmartPark Admin",
      email: "admin@smartpark.com",
      phone: "9999999999",
      passwordHash,
      role: "ADMIN"
    }
  });

  const slots = [];

  for (let i = 1; i <= 20; i++) {
    slots.push({
      slotNumber: `C${String(i).padStart(2, "0")}`,
      floor: 1,
      vehicleType: i <= 10 ? "CAR" : "BIKE",
      pricePerHour: i <= 10 ? 5000 : 2000
    });
  }

  for (const slot of slots) {
    await prisma.parkingSlot.upsert({
      where: { slotNumber: slot.slotNumber },
      update: {},
      create: slot
    });
  }

  console.log("SmartPark 3D seed completed");
  console.log("Admin email: admin@smartpark.com");
  console.log("Admin password: Admin@123");
}
 
main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
