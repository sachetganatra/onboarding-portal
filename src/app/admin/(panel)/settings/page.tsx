import Link from "next/link";
import { addAdminUserAction, removeAdminUserAction, updateProfileAction } from "@/app/admin/actions";
import { canManageUsers, listAdminUsers } from "@/lib/admin-users";
import { launchOverviewStats } from "@/lib/dashboard-stats";
import { currentAdminSession } from "@/lib/session-path";
import { buttonClass, fieldClass, Notice } from "@/components/ui";
import { formatTimestamp } from "@/lib/dates";
import { cx } from "@/lib/cx";

export const dynamic = "force-dynamic";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "profile", label: "Profile" },
  { id: "users", label: "Add user" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; notice?: string; error?: string }>;
}) {
  const params = await searchParams;
  const session = await currentAdminSession();
  if (!session) return null;
  const tab = TABS.some((item) => item.id === params.tab) ? (params.tab as TabId) : "overview";
  const users = await listAdminUsers();
  const stats = await launchOverviewStats();
  const manage = canManageUsers(session);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-serif text-4xl tracking-tight">Settings</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Your profile, people with dashboard access, and a quick read on launch status.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto border-b border-line">
        {TABS.map((item) => (
          <Link
            key={item.id}
            href={`/admin/settings?tab=${item.id}`}
            prefetch={false}
            className={cx(
              "shrink-0 px-3 py-2 text-sm",
              tab === item.id ? "-mb-px border-b-2 border-blue font-medium text-blue" : "text-muted",
            )}
          >
            {item.label}
          </Link>
        ))}
      </div>

      {params.notice ? <Notice tone="good">{params.notice}</Notice> : null}
      {params.error ? <Notice tone="bad">{params.error}</Notice> : null}

      {tab === "overview" ? (
        <section className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Live clients" value={stats.live} hint="Marked live" />
          <StatCard label="Pending on client" value={stats.pendingOnClient} hint="Next step is theirs" />
          <StatCard label="Pending on Interact AI" value={stats.pendingOnInteract} hint="Next step is ours" />
          <p className="sm:col-span-3 text-xs text-muted">{stats.total} launches total.</p>
        </section>
      ) : null}

      {tab === "profile" ? (
        <section className="space-y-4 rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
          <h2 className="text-sm font-medium">Your profile</h2>
          {session.superAdmin ? <p className="text-xs text-muted">Super admin — this account cannot be removed.</p> : null}
          <form action={updateProfileAction} className="grid gap-4">
            <label className="text-sm font-medium">
              Name
              <input name="name" required defaultValue={session.name} className={`${fieldClass} mt-1.5`} />
            </label>
            <label className="text-sm font-medium">
              Email
              <input name="email" type="email" required defaultValue={session.email} className={`${fieldClass} mt-1.5`} />
            </label>
            <label className="text-sm font-medium">
              New password
              <input name="password" type="password" minLength={8} placeholder="Leave blank to keep current" className={`${fieldClass} mt-1.5`} />
            </label>
            <button className={buttonClass()}>Save profile</button>
          </form>
        </section>
      ) : null}

      {tab === "users" ? (
        <div className="space-y-8">
          <section className="space-y-4 rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
            <h2 className="text-sm font-medium">Who has access</h2>
            <ul className="divide-y divide-line rounded-xl border border-line bg-white">
              {users.map((user) => (
                <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium">{user.name || user.email}</p>
                    <p className="text-xs text-muted">{user.email}</p>
                    <p className="mt-1 text-xs text-muted">
                      {user.superAdmin ? "Super admin" : user.role === "view" ? "View" : "Admin"}
                      {" · "}
                      Added {formatTimestamp(user.createdAt)}
                    </p>
                  </div>
                  {session.userId === user.id ? (
                    <span className="text-xs text-muted">You</span>
                  ) : manage && !user.superAdmin ? (
                    <form action={removeAdminUserAction}>
                      <input type="hidden" name="userId" value={user.id} />
                      <button className="text-sm text-muted underline" type="submit">
                        Remove
                      </button>
                    </form>
                  ) : user.superAdmin ? (
                    <span className="text-xs text-muted">Protected</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          {manage ? (
            <section className="space-y-4 rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
              <h2 className="text-sm font-medium">Add someone</h2>
              <p className="text-sm leading-6 text-muted">
                Choose Admin for full edit access, or View for read-only. Share their email and initial password with them.
              </p>
              <form action={addAdminUserAction} className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium sm:col-span-2">
                  Name
                  <input name="name" required data-testid="invite-name" className={`${fieldClass} mt-1.5`} />
                </label>
                <label className="text-sm font-medium sm:col-span-2">
                  Email
                  <input name="email" type="email" required data-testid="invite-email" className={`${fieldClass} mt-1.5`} />
                </label>
                <label className="text-sm font-medium sm:col-span-2">
                  Access
                  <select name="role" defaultValue="admin" data-testid="invite-role" className={`${fieldClass} mt-1.5`}>
                    <option value="admin">Admin — can edit launches and invite people</option>
                    <option value="view">View — can only look</option>
                  </select>
                </label>
                <label className="text-sm font-medium sm:col-span-2">
                  Initial password
                  <input name="password" type="password" required minLength={8} data-testid="invite-password" className={`${fieldClass} mt-1.5`} />
                </label>
                <div className="sm:col-span-2">
                  <button data-testid="invite-submit" className={buttonClass()}>
                    Give access
                  </button>
                </div>
              </form>
            </section>
          ) : (
            <Notice>View access cannot add people. Ask an admin.</Notice>
          )}
        </div>
      ) : null}
    </div>
  );
}

function StatCard({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="font-serif text-4xl tracking-tight">{value}</p>
      <p className="mt-1 text-sm font-medium">{label}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </div>
  );
}
