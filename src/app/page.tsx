import Link from "next/link";
import { Brand } from "@/components/brand";
import { buttonClass } from "@/components/ui";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-[80vh] max-w-3xl flex-col justify-center px-4 py-16">
      <Brand />
      <h1 className="mt-10 font-serif text-5xl leading-tight">Prepare a launch. Share one link.</h1>
      <p className="mt-4 max-w-xl text-base leading-7 text-muted">
        Create a client, send their intake link, and keep a separate read-only preview for the same company. Answers, tasks, and approvals stay on one record.
      </p>
      <div className="mt-8">
        <Link href="/admin/login" className={buttonClass()}>Admin sign in</Link>
      </div>
      <p className="mt-10 text-xs leading-5 text-muted">Fictional demo data only. Do not enter passwords, API keys, or recovery codes.</p>
    </main>
  );
}
