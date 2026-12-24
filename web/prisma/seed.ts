/**
 * Creates or updates one login user. Run with:
 *   npx tsx prisma/seed.ts you@example.com "a-strong-password"
 *
 * Intentionally a plain script, not `prisma db seed` wired into migrations —
 * this is for adding SDR team members one at a time, not resetting data.
 */
import bcrypt from "bcryptjs";

import { prisma } from "../src/lib/prisma";

async function main() {
  const [email, password, name] = process.argv.slice(2);

  if (!email || !password) {
    console.error('Usage: npx tsx prisma/seed.ts <email> <password> ["Name"]');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, ...(name ? { name } : {}) },
    create: { email, passwordHash, name },
  });

  console.log(`User ready: ${user.email} (${user.id})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
