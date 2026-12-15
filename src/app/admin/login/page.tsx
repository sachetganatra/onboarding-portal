import { Brand } from "@/components/brand";
import { countAdminUsers } from "@/lib/admin-users";
import { buttonClass, fieldClass, Notice } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = params.next?.startsWith("/admin") && !params.next.startsWith("//") ? params.next : "/admin";
  const needsSetup = (await countAdminUsers()) === 0;

  return (
    <main className="mx-auto flex min-h-[80vh] max-w-md flex-col justify-center px-4 py-16">
      <Brand href="/" />
      {needsSetup ? (
        <>
          <h1 className="mt-8 font-serif text-4xl">Create the first admin</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            No one has access yet. Create your account with email and password. You can invite teammates from Settings after you sign in.
          </p>
          <form action="/api/admin/setup" method="post" className="mt-8 space-y-4">
            <label className="block text-sm font-medium">
              Name
              <input name="name" required autoFocus data-testid="setup-name" className={`${fieldClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-medium">
              Work email
              <input name="email" type="email" required data-testid="setup-email" className={`${fieldClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-medium">
              Password
              <input name="password" type="password" required minLength={8} data-testid="setup-password" className={`${fieldClass} mt-1.5`} />
            </label>
            {params.error ? <Notice tone="bad">{params.error}</Notice> : null}
            <button data-testid="setup-submit" className={buttonClass()}>Create admin</button>
          </form>
        </>
      ) : (
        <>
          <h1 className="mt-8 font-serif text-4xl">Admin sign in</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            Sign in with the email you were given access with. Client, technical, and preview links do not use this.
          </p>
          <form action="/api/admin/login" method="post" className="mt-8 space-y-4">
            <input type="hidden" name="next" value={next} />
            <label className="block text-sm font-medium">
              Email
              <input name="email" type="email" required autoFocus data-testid="login-email" className={`${fieldClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-medium">
              Password
              <input name="password" type="password" required data-testid="login-password" className={`${fieldClass} mt-1.5`} />
            </label>
            {params.error ? <Notice tone="bad">{params.error}</Notice> : null}
            <button data-testid="login-submit" className={buttonClass()}>Sign in</button>
          </form>
        </>
      )}
    </main>
  );
}
