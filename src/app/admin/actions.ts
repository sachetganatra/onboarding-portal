"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  PortalError,
  approveScope,
  flagSourceConflict,
  markApprovedForBuild,
  markLive,
  markReadyToLaunch,
  requestCorrection,
  saveAsset,
  setCheck,
  updateTask,
} from "@/lib/client-service";
import { REVIEW_CHECKS } from "@/lib/checks";
import { createSampleClient } from "@/lib/sample";
import {
  canEditLaunches,
  canManageUsers,
  createAdminUser,
  getAdminUser,
  removeAdminUser,
  updateAdminProfile,
  type AdminRole,
} from "@/lib/admin-users";
import { SESSION_COOKIE, readSession } from "@/lib/session";
import { assertRasterImage } from "@/lib/uploads";

export type ActionState = { error: string };

type Actor = {
  userId: string;
  role: AdminRole;
  superAdmin: boolean;
  email: string;
  name: string;
};

async function assertSignedIn(): Promise<Actor> {
  const jar = await cookies();
  const cookie = jar.get(SESSION_COOKIE)?.value;
  const fromCookie = await readSession(cookie ? decodeURIComponent(cookie) : cookie);
  const headerStore = await headers();
  const fromHeader = fromCookie ?? (await readSession(headerStore.get("x-launch-session")));
  if (!fromHeader) redirect("/admin/login");
  const user = await getAdminUser(fromHeader.userId);
  if (!user) redirect("/admin/login");
  return {
    userId: user.id,
    role: user.role === "view" ? "view" : "admin",
    superAdmin: user.superAdmin,
    email: user.email,
    name: user.name,
  };
}

async function assertCanEdit(): Promise<Actor> {
  const actor = await assertSignedIn();
  if (!canEditLaunches(actor)) {
    throw new PortalError("View access can look at launches, but cannot change them.");
  }
  return actor;
}

async function assertCanManageUsers(): Promise<Actor> {
  const actor = await assertSignedIn();
  if (!canManageUsers(actor)) {
    throw new PortalError("View access cannot add or remove people.");
  }
  return actor;
}

function message(error: unknown): string {
  if (error instanceof PortalError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Try again.";
}

function noticeRedirect(clientId: string, tab: string, notice: string): never {
  revalidatePath(`/admin/clients/${clientId}`);
  revalidatePath("/admin");
  redirect(`/admin/clients/${clientId}?tab=${tab}&notice=${encodeURIComponent(notice)}`);
}

function settingsRedirect(tab: string, notice?: string, error?: string): never {
  revalidatePath("/admin/settings");
  const params = new URLSearchParams({ tab });
  if (notice) params.set("notice", notice);
  if (error) params.set("error", error);
  redirect(`/admin/settings?${params.toString()}`);
}

export async function loadSampleAction() {
  await assertCanEdit();
  await createSampleClient();
  revalidatePath("/admin");
}

export async function saveTaskAction(formData: FormData) {
  await assertCanEdit();
  const clientId = String(formData.get("clientId") ?? "");
  try {
    const plan = await updateTask({
      clientId,
      key: String(formData.get("key") ?? ""),
      ownerName: String(formData.get("ownerName") ?? ""),
      status: String(formData.get("status") ?? "open"),
      dueDate: String(formData.get("dueDate") ?? ""),
      reason: String(formData.get("reason") ?? ""),
      shiftDownstream: formData.get("shiftDownstream") === "yes",
      changedBy: "Admin",
    });
    const moved = plan.affected.filter((item) => item.moved).map((item) => item.key.replaceAll("_", " "));
    const notice = moved.length
      ? `Date updated. Downstream moved: ${moved.join(", ")}. Original dates are kept in the history.`
      : "Task updated.";
    noticeRedirect(clientId, "tasks", notice);
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    noticeRedirect(clientId, "tasks", message(error));
  }
}

export async function correctionAction(formData: FormData) {
  await assertCanEdit();
  const clientId = String(formData.get("clientId") ?? "");
  try {
    const draft = await requestCorrection({
      clientId,
      fieldKey: String(formData.get("fieldKey") ?? ""),
      fieldLabel: String(formData.get("fieldLabel") ?? "Answer"),
      message: String(formData.get("message") ?? ""),
      ownerName: String(formData.get("ownerName") ?? ""),
      dueDate: String(formData.get("dueDate") ?? ""),
    });
    noticeRedirect(clientId, "tasks", `Correction created for ${draft.ownerName}, due ${draft.dueDate}.`);
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    noticeRedirect(clientId, "intake", message(error));
  }
}

export async function conflictAction(formData: FormData) {
  await assertCanEdit();
  const clientId = String(formData.get("clientId") ?? "");
  try {
    await flagSourceConflict({
      clientId,
      sourceId: String(formData.get("sourceId") ?? ""),
      againstSourceId: String(formData.get("againstSourceId") ?? ""),
      message: String(formData.get("message") ?? ""),
      ownerName: String(formData.get("ownerName") ?? ""),
      dueDate: String(formData.get("dueDate") ?? ""),
    });
    noticeRedirect(clientId, "intake", "Conflict flagged. The client will see it on the knowledge step.");
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    noticeRedirect(clientId, "intake", message(error));
  }
}

export async function checkAction(formData: FormData) {
  await assertCanEdit();
  const clientId = String(formData.get("clientId") ?? "");
  try {
    const key = String(formData.get("key") ?? "");
    let note = String(formData.get("keptShot") ?? "");
    const shot = formData.get("shot");
    if (shot instanceof File && shot.size > 0) {
      const mimeType = assertRasterImage(shot.type);
      note = `qc-${key}`;
      await saveAsset({
        clientId,
        key: note,
        fileName: shot.name || "screenshot",
        mimeType,
        bytes: new Uint8Array(await shot.arrayBuffer()),
      });
    }
    await setCheck({
      clientId,
      key,
      status: String(formData.get("status") ?? "unverified"),
      note,
      checkedBy: "Admin",
    });
    const label = REVIEW_CHECKS.find((check) => check.key === key)?.label ?? "Check";
    noticeRedirect(clientId, "approvals", `${label} saved. Verification stays manual where it cannot be done automatically.`);
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    noticeRedirect(clientId, "approvals", message(error));
  }
}

export async function approveScopeAction(formData: FormData) {
  await assertCanEdit();
  const clientId = String(formData.get("clientId") ?? "");
  try {
    await approveScope(clientId, String(formData.get("approver") ?? ""));
    noticeRedirect(clientId, "approvals", "Scope approved. The approver, timestamp, and approved scope are saved.");
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    noticeRedirect(clientId, "approvals", message(error));
  }
}

export async function buildAction(formData: FormData) {
  await assertCanEdit();
  const clientId = String(formData.get("clientId") ?? "");
  try {
    await markApprovedForBuild(clientId, "Admin");
    noticeRedirect(clientId, "approvals", "Marked approved for build. This is separate from scope approval.");
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    noticeRedirect(clientId, "approvals", message(error));
  }
}

export async function readyAction(formData: FormData) {
  await assertCanEdit();
  const clientId = String(formData.get("clientId") ?? "");
  try {
    await markReadyToLaunch(clientId, "Admin");
    noticeRedirect(clientId, "approvals", "Marked ready to launch after the release checks.");
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    noticeRedirect(clientId, "approvals", message(error));
  }
}

export async function liveAction(formData: FormData) {
  await assertCanEdit();
  const clientId = String(formData.get("clientId") ?? "");
  try {
    await markLive(clientId, "Admin");
    noticeRedirect(clientId, "approvals", "Marked live.");
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    noticeRedirect(clientId, "approvals", message(error));
  }
}

export async function ensureSampleAction() {
  await assertCanEdit();
  await createSampleClient();
  revalidatePath("/admin");
}

export async function addAdminUserAction(formData: FormData) {
  await assertCanManageUsers();
  const role = String(formData.get("role") ?? "admin") === "view" ? "view" : "admin";
  try {
    await createAdminUser({
      email: String(formData.get("email") ?? ""),
      name: String(formData.get("name") ?? ""),
      password: String(formData.get("password") ?? ""),
      role,
    });
    settingsRedirect("users", "Access added. Share their email and password with them.");
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    settingsRedirect("users", undefined, message(error));
  }
}

export async function removeAdminUserAction(formData: FormData) {
  const actor = await assertCanManageUsers();
  try {
    await removeAdminUser(String(formData.get("userId") ?? ""), actor.userId);
    settingsRedirect("users", "Access removed.");
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    settingsRedirect("users", undefined, message(error));
  }
}

export async function updateProfileAction(formData: FormData) {
  const actor = await assertSignedIn();
  try {
    await updateAdminProfile(actor.userId, {
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    });
    settingsRedirect("profile", "Profile saved.");
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    settingsRedirect("profile", undefined, message(error));
  }
}
