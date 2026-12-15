import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { signSessionParts, verifySessionShape } from "./session-crypto";

export { SESSION_COOKIE, adminCookieOptions, sessionSecret } from "./session-crypto";

async function ensureAdminStateTable(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "AdminState" (
      "id" INTEGER NOT NULL DEFAULT 1,
      "sessionEpoch" INTEGER NOT NULL DEFAULT 0,
      CONSTRAINT "AdminState_pkey" PRIMARY KEY ("id")
    );
  `);
}

async function sessionEpoch(): Promise<number> {
  try {
    const row = await prisma.adminState.upsert({
      where: { id: 1 },
      create: { id: 1, sessionEpoch: 0 },
      update: {},
    });
    return row.sessionEpoch;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      await ensureAdminStateTable();
      const row = await prisma.adminState.upsert({
        where: { id: 1 },
        create: { id: 1, sessionEpoch: 0 },
        update: {},
      });
      return row.sessionEpoch;
    }
    throw error;
  }
}

export async function bumpSessionEpoch(): Promise<void> {
  try {
    await prisma.adminState.upsert({
      where: { id: 1 },
      create: { id: 1, sessionEpoch: 1 },
      update: { sessionEpoch: { increment: 1 } },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      await ensureAdminStateTable();
      await prisma.adminState.upsert({
        where: { id: 1 },
        create: { id: 1, sessionEpoch: 1 },
        update: { sessionEpoch: { increment: 1 } },
      });
      return;
    }
    throw error;
  }
}

export async function signSession(userId: string, now = Date.now()): Promise<string> {
  return signSessionParts(userId, await sessionEpoch(), now);
}

export async function verifySession(token: string | undefined | null, now = Date.now()): Promise<boolean> {
  return Boolean(await readSession(token, now));
}

export async function readSession(
  token: string | undefined | null,
  now = Date.now(),
): Promise<{ userId: string; token: string } | null> {
  const shaped = await verifySessionShape(token, now);
  if (!shaped) return null;
  if (shaped.epoch !== (await sessionEpoch())) return null;
  const user = await prisma.adminUser.findUnique({ where: { id: shaped.userId }, select: { id: true } });
  if (!user) return null;
  return { userId: shaped.userId, token: shaped.token };
}
