import { prisma } from "./db";
import { SESSION_COOKIE, adminCookieOptions, signSessionParts, verifySessionShape } from "./session-crypto";

export { SESSION_COOKIE, adminCookieOptions, sessionSecret } from "./session-crypto";

async function sessionEpoch(): Promise<number> {
  const row = await prisma.adminState.upsert({
    where: { id: 1 },
    create: { id: 1, sessionEpoch: 0 },
    update: {},
  });
  return row.sessionEpoch;
}

export async function bumpSessionEpoch(): Promise<void> {
  await prisma.adminState.upsert({
    where: { id: 1 },
    create: { id: 1, sessionEpoch: 1 },
    update: { sessionEpoch: { increment: 1 } },
  });
}

export async function signSession(now = Date.now()): Promise<string> {
  return signSessionParts(await sessionEpoch(), now);
}

export async function verifySession(token: string | undefined | null, now = Date.now()): Promise<boolean> {
  const shaped = await verifySessionShape(token, now);
  if (!shaped) return false;
  return shaped.epoch === (await sessionEpoch());
}
