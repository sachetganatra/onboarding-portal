import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { canEditLaunches } from "@/lib/admin-users";
import { currentAdminSession, sessionPath } from "@/lib/session-path";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await currentAdminSession();
  if (!session) redirect("/admin/login?error=session");
  const canEdit = canEditLaunches(session);
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-card/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Brand href={sessionPath("/admin", session.token)} />
            <Link href="/admin" prefetch={false} className="text-sm font-medium text-ink underline-offset-4 hover:underline">
              Home
            </Link>
          </div>
          <div className="flex items-center gap-4">
            <p className="hidden text-sm text-muted sm:block">
              {session.email}
              <span className="ml-2 text-xs uppercase tracking-wide text-muted">
                {session.superAdmin ? "super admin" : session.role}
              </span>
            </p>
            <Link href="/admin/settings" prefetch={false} className="text-sm text-muted underline">
              Settings
            </Link>
            <form action="/api/admin/logout" method="post">
              <button className="text-sm text-muted underline">Log out</button>
            </form>
          </div>
        </div>
        {!canEdit ? (
          <div className="border-t border-line bg-accentSoft/40 px-4 py-2 text-center text-xs text-muted sm:px-6">
            View access — you can open launches, but not edit them, create clients, or manage people.
          </div>
        ) : null}
      </header>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</div>
    </div>
  );
}
