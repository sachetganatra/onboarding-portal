import { prisma } from "./db";
import { hashPassword, isValidEmail, normalizeEmail, verifyPassword } from "./passwords";
import { PortalError } from "./portal-error";

export type AdminRole = "admin" | "view";

export type AdminUserPublic = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  superAdmin: boolean;
  createdAt: Date;
};

function asRole(value: string): AdminRole {
  return value === "view" ? "view" : "admin";
}

function toPublic(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  superAdmin: boolean;
  createdAt: Date;
}): AdminUserPublic {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: asRole(user.role),
    superAdmin: user.superAdmin,
    createdAt: user.createdAt,
  };
}

export async function countAdminUsers(): Promise<number> {
  return prisma.adminUser.count();
}

export async function listAdminUsers(): Promise<AdminUserPublic[]> {
  const rows = await prisma.adminUser.findMany({ orderBy: [{ superAdmin: "desc" }, { createdAt: "asc" }] });
  return rows.map(toPublic);
}

export async function getAdminUser(id: string) {
  return prisma.adminUser.findUnique({ where: { id } });
}

export async function findAdminByEmail(email: string) {
  return prisma.adminUser.findUnique({ where: { email: normalizeEmail(email) } });
}

export async function createAdminUser(input: {
  email: string;
  name: string;
  password: string;
  role?: AdminRole;
  superAdmin?: boolean;
}) {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  const password = input.password;
  const role = input.role === "view" ? "view" : "admin";
  if (!isValidEmail(email)) throw new PortalError("Enter a valid email address.");
  if (name.length < 1) throw new PortalError("Enter their name.");
  if (password.length < 8) throw new PortalError("Passwords need at least 8 characters.");
  const existing = await findAdminByEmail(email);
  if (existing) throw new PortalError("That email already has access.");
  const isFirst = (await countAdminUsers()) === 0;
  const user = await prisma.adminUser.create({
    data: {
      email,
      name,
      passwordHash: hashPassword(password),
      role: isFirst ? "admin" : role,
      superAdmin: isFirst || Boolean(input.superAdmin),
    },
  });
  return toPublic(user);
}

export async function updateAdminProfile(
  id: string,
  input: { name: string; email: string; password?: string },
) {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  if (!isValidEmail(email)) throw new PortalError("Enter a valid email address.");
  if (name.length < 1) throw new PortalError("Enter your name.");
  const clash = await prisma.adminUser.findFirst({
    where: { email, NOT: { id } },
    select: { id: true },
  });
  if (clash) throw new PortalError("That email already has access.");
  const data: { name: string; email: string; passwordHash?: string } = { name, email };
  if (input.password?.trim()) {
    if (input.password.length < 8) throw new PortalError("Passwords need at least 8 characters.");
    data.passwordHash = hashPassword(input.password);
  }
  const user = await prisma.adminUser.update({ where: { id }, data });
  return toPublic(user);
}

export async function removeAdminUser(id: string, actorId: string) {
  if (id === actorId) throw new PortalError("You cannot remove your own access.");
  const user = await prisma.adminUser.findUnique({ where: { id } });
  if (!user) throw new PortalError("That person was not found.", 404);
  if (user.superAdmin) throw new PortalError("Super admins cannot be removed.");
  const total = await countAdminUsers();
  if (total <= 1) throw new PortalError("Keep at least one person with access.");
  await prisma.adminUser.delete({ where: { id } });
}

export async function authenticateAdmin(email: string, password: string) {
  const user = await findAdminByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) return null;
  return user;
}

export function canManageUsers(user: { role: string; superAdmin: boolean }): boolean {
  return user.superAdmin || asRole(user.role) === "admin";
}

export function canEditLaunches(user: { role: string; superAdmin: boolean }): boolean {
  return user.superAdmin || asRole(user.role) === "admin";
}
