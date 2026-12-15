import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { currentAdminSession, sessionPath } from "@/lib/session-path";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await currentAdminSession();
  if (!session) redirect("/admin/login?error=session");
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-card/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Brand href={sessionPath("/admin", session.token)} />
          <div className="flex items-center gap-4">
            <p className="hidden text-sm text-muted sm:block">{session.email}</p>
            <Link href="/admin/settings" prefetch={false} className="text-sm text-muted underline">
              Settings
            </Link>
            <form action="/api/admin/logout" method="post">
              <button className="text-sm text-muted underline">Log out</button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</div>
    </div>
  );
}
