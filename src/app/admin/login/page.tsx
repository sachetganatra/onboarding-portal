import { Brand } from "@/components/brand";
import { buttonClass, fieldClass, Notice } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = params.next?.startsWith("/admin") && !params.next.startsWith("//") ? params.next : "/admin";
  return (
    <main className="mx-auto flex min-h-[80vh] max-w-md flex-col justify-center px-4 py-16">
      <Brand href="/" />
      <h1 className="mt-8 font-serif text-4xl">Admin sign in</h1>
      <p className="mt-2 text-sm leading-6 text-muted">The dashboard is behind this password. Client, technical, and preview links do not use it.</p>
      <form action="/api/admin/login" method="post" className="mt-8 space-y-4">
        <input type="hidden" name="next" value={next} />
        <label className="block text-sm font-medium">
          Password
          <input name="password" type="password" required autoFocus data-testid="login-password" className={`${fieldClass} mt-1.5`} />
        </label>
        {params.error ? <Notice tone="bad">{params.error}</Notice> : null}
        <button data-testid="login-submit" className={buttonClass()}>Sign in</button>
      </form>
    </main>
  );
}
