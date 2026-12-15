import { addAdminUserAction, removeAdminUserAction } from "@/app/admin/actions";
import { listAdminUsers } from "@/lib/admin-users";
import { currentAdminSession } from "@/lib/session-path";
import { buttonClass, fieldClass, Notice } from "@/components/ui";
import { formatTimestamp } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  const params = await searchParams;
  const session = await currentAdminSession();
  const users = await listAdminUsers();

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-serif text-4xl tracking-tight">Settings</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          People listed here can sign in to the admin dashboard with their own email and password. Client intake links stay separate.
        </p>
      </div>

      {params.notice ? <Notice tone="good">{params.notice}</Notice> : null}
      {params.error ? <Notice tone="bad">{params.error}</Notice> : null}

      <section className="space-y-4 rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
        <h2 className="text-sm font-medium">Who has access</h2>
        <ul className="divide-y divide-line rounded-xl border border-line bg-white">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-medium">{user.name || user.email}</p>
                <p className="text-xs text-muted">{user.email}</p>
                <p className="mt-1 text-xs text-muted">Added {formatTimestamp(user.createdAt)}</p>
              </div>
              {session && user.id === session.userId ? (
                <span className="text-xs text-muted">You</span>
              ) : (
                <form action={removeAdminUserAction}>
                  <input type="hidden" name="userId" value={user.id} />
                  <button className="text-sm text-muted underline" type="submit">
                    Remove
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
        <h2 className="text-sm font-medium">Add someone</h2>
        <p className="text-sm leading-6 text-muted">
          Enter their work email and set an initial password. Share those with them so they can sign in. They can be removed later from this list.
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
    </div>
  );
}
