import { cx } from "@/lib/cx";
import { statusLabel } from "@/lib/domain";

export const fieldClass =
  "w-full min-w-0 max-w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-blue";

export function buttonClass(variant: "primary" | "ghost" | "accent" = "primary"): string {
  const base =
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";
  if (variant === "ghost") return cx(base, "border border-line bg-white text-ink hover:border-blue");
  if (variant === "accent") return cx(base, "bg-blue text-white hover:bg-ink");
  return cx(base, "bg-accent text-white hover:bg-ink");
}

export function Pill({ tone = "neutral", children }: { tone?: "neutral" | "good" | "warn" | "bad" | "accent"; children: React.ReactNode }) {
  const tones = {
    neutral: "bg-paper text-ink",
    good: "bg-goodSoft text-good",
    warn: "bg-warnSoft text-warn",
    bad: "bg-badSoft text-bad",
    accent: "bg-accentSoft text-accent",
  };
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium", tones[tone])}>{children}</span>;
}

export function StatusPill({ status }: { status: string }) {
  const tone = status === "done" || status === "passed" ? "good" : status === "failed" || status === "blocked" ? "bad" : status === "deferred" || status === "not_applicable" || status === "pending" ? "warn" : status === "in_progress" ? "accent" : "neutral";
  return <Pill tone={tone}>{statusLabel(status)}</Pill>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-xs leading-5 text-muted">{hint}</span> : null}
    </label>
  );
}

export function Chevron() {
  return (
    <svg className="chev h-4 w-4 shrink-0 text-muted" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M7 4.5 12.5 10 7 15.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Notice({ children, tone = "warn" }: { children: React.ReactNode; tone?: "warn" | "bad" | "good" }) {
  const tones = { warn: "border-warn/30 bg-warnSoft text-ink", bad: "border-bad/30 bg-badSoft text-ink", good: "border-good/30 bg-goodSoft text-ink" };
  return <div className={cx("rounded-xl border px-4 py-3 text-sm leading-6", tones[tone])}>{children}</div>;
}
