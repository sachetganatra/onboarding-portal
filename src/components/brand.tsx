import Link from "next/link";

export function Brand({ href }: { href?: string }) {
  const mark = (
    <span className="flex items-center gap-3 text-ink">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent font-serif text-sm text-white">IA</span>
      <span>
        <span className="block font-serif text-lg leading-none">Interact AI</span>
        <span className="mt-1 block text-[11px] uppercase tracking-[0.16em] text-muted">Launch Portal</span>
      </span>
    </span>
  );
  if (!href) return mark;
  return (
    <Link href={href} className="rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
      {mark}
    </Link>
  );
}
