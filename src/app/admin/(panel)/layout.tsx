import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { currentSession, sessionPath } from "@/lib/session-path";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await currentSession();
  if (!session) redirect("/admin/login?error=session");
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-card/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Brand href={sessionPath("/admin", session)} />
          <form action="/api/admin/logout" method="post">
            <button className="text-sm text-muted underline">Log out</button>
          </form>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</div>
    </div>
  );
}
