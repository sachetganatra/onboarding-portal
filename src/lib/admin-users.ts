import { prisma } from "./db";
import { hashPassword, isValidEmail, normalizeEmail, verifyPassword } from "./passwords";
import { PortalError } from "./portal-error";

export type AdminUserPublic = {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
};

function toPublic(user: { id: string; email: string; name: string; createdAt: Date }): AdminUserPublic {
  return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt };
}

export async function countAdminUsers(): Promise<number> {
  return prisma.adminUser.count();
}

export async function listAdminUsers(): Promise<AdminUserPublic[]> {
  const rows = await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map(toPublic);
}

export async function getAdminUser(id: string) {
  return prisma.adminUser.findUnique({ where: { id } });
}

export async function findAdminByEmail(email: string) {
  return prisma.adminUser.findUnique({ where: { email: normalizeEmail(email) } });
}

export async function createAdminUser(input: { email: string; name: string; password: string }) {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  const password = input.password;
  if (!isValidEmail(email)) throw new PortalError("Enter a valid email address.");
  if (name.length < 1) throw new PortalError("Enter their name.");
  if (password.length < 8) throw new PortalError("Passwords need at least 8 characters.");
  const existing = await findAdminByEmail(email);
  if (existing) throw new PortalError("That email already has access.");
  const user = await prisma.adminUser.create({
    data: {
      email,
      name,
      passwordHash: hashPassword(password),
    },
  });
  return toPublic(user);
}

export async function removeAdminUser(id: string, actorId: string) {
  if (id === actorId) throw new PortalError("You cannot remove your own access.");
  const total = await countAdminUsers();
  if (total <= 1) throw new PortalError("Keep at least one person with access.");
  const user = await prisma.adminUser.findUnique({ where: { id } });
  if (!user) throw new PortalError("That person was not found.", 404);
  await prisma.adminUser.delete({ where: { id } });
}

export async function authenticateAdmin(email: string, password: string) {
  const user = await findAdminByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) return null;
  return user;
}
