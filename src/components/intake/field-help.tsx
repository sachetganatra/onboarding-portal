"use client";

import { cx } from "@/lib/cx";

export function FieldHelp({
  label,
  help,
  example,
  children,
  className,
}: {
  label: string;
  help: string;
  example?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("block space-y-1.5 text-sm", className)}>
      <p className="font-medium text-ink">{label}</p>
      <p className="text-sm leading-6 text-muted">{help}</p>
      {example ? <p className="text-xs leading-5 text-muted">Example: {example}</p> : null}
      <div className="pt-1">{children}</div>
    </div>
  );
}
