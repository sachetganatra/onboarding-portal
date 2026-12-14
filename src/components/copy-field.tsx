"use client";

import { useEffect, useState } from "react";
import { urlForThisBrowser } from "@/lib/browser-url";
import { buttonClass } from "./ui";

function openPath(value: string): string {
  try {
    const parsed = new URL(value, "http://localhost");
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return value.startsWith("/") ? value : `/${value}`;
  }
}

export function CopyField({ label, value, testId, action = "Copy", hint }: { label: string; value: string; testId: string; action?: string; hint?: string }) {
  const [url, setUrl] = useState(value);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setUrl(urlForThisBrowser(value, window.location.origin));
  }, [value]);
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>
        {hint ? <p className="text-xs leading-5 text-muted">{hint}</p> : null}
        <input readOnly value={url} data-testid={testId} aria-label={label} className="mt-1 w-full min-w-0 truncate border-0 bg-transparent p-0 text-xs text-muted outline-none" />
      </div>
      <div className="flex shrink-0 gap-2">
        <a href={openPath(url)} className={buttonClass("ghost")}>Open</a>
        <button
          type="button"
          className={buttonClass()}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "Copied" : action}
        </button>
      </div>
    </div>
  );
}
