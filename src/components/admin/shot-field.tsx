"use client";

import { useState } from "react";

export function ShotField() {
  const [name, setName] = useState("");
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 py-2 text-sm text-ink hover:border-blue">
      <input
        name="shot"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif"
        className="sr-only"
        onChange={(event) => setName(event.target.files?.[0]?.name ?? "")}
      />
      <svg viewBox="0 0 20 20" className="h-4 w-4 text-blue" fill="none" aria-hidden="true">
        <path d="M4 14.5 7.2 11l2.3 2.2L13 9.5 16 13" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="3" y="4" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <span className="max-w-[12rem] truncate">{name || "Add screenshot"}</span>
    </label>
  );
}
