"use client";

import { useEffect, useId, useRef, useState } from "react";
import { formatShortDate, isIsoDate, todayIso } from "@/lib/dates";
import { cx } from "@/lib/cx";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function monthStart(isoMonth: string): Date {
  const [year, month] = isoMonth.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1));
}

function shiftMonth(isoMonth: string, delta: number): string {
  const date = monthStart(isoMonth);
  date.setUTCMonth(date.getUTCMonth() + delta);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function monthLabel(isoMonth: string): string {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(monthStart(isoMonth));
}

function cells(isoMonth: string): Array<{ iso: string; day: number; outside: boolean }> {
  const start = monthStart(isoMonth);
  const lead = (start.getUTCDay() + 6) % 7;
  const gridStart = new Date(start);
  gridStart.setUTCDate(1 - lead);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setUTCDate(gridStart.getUTCDate() + index);
    const iso = date.toISOString().slice(0, 10);
    return { iso, day: date.getUTCDate(), outside: date.getUTCMonth() !== start.getUTCMonth() };
  });
}

export function DateField({
  label,
  value,
  onChange,
  testId,
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = isIsoDate(value) ? value : "";
  const [cursor, setCursor] = useState((selected || todayIso()).slice(0, 7));
  const root = useRef<HTMLDivElement>(null);
  const labelId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      {label ? <span id={labelId} className="mb-1.5 block text-sm font-medium">{label}</span> : <span id={labelId} className="sr-only">Date</span>}
      <button
        type="button"
        data-testid={testId}
        aria-labelledby={labelId}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setCursor((selected || todayIso()).slice(0, 7));
          setOpen((current) => !current);
        }}
        className="flex w-full items-center justify-between rounded-lg border border-line bg-card px-3 py-2 text-left text-sm text-ink"
      >
        <span>{selected ? formatShortDate(selected) : "Choose a date"}</span>
        <span className="text-xs uppercase tracking-[0.14em] text-muted">Calendar</span>
      </button>
      {open ? (
        <div role="dialog" aria-label={label} className="absolute z-20 mt-2 w-[18rem] rounded-xl border border-line bg-card p-3 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <button type="button" className="rounded-full px-2 py-1 text-sm text-muted" onClick={() => setCursor((current) => shiftMonth(current, -1))} aria-label="Previous month">←</button>
            <p className="text-sm font-medium">{monthLabel(cursor)}</p>
            <button type="button" className="rounded-full px-2 py-1 text-sm text-muted" onClick={() => setCursor((current) => shiftMonth(current, 1))} aria-label="Next month">→</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] uppercase tracking-wide text-muted">
            {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells(cursor).map((cell) => (
              <button
                key={cell.iso}
                type="button"
                onClick={() => {
                  onChange(cell.iso);
                  setOpen(false);
                }}
                className={cx(
                  "rounded-full py-1.5 text-sm",
                  cell.iso === selected ? "bg-ink text-paper" : cell.outside ? "text-muted/50" : "text-ink hover:bg-paper",
                )}
              >
                {cell.day}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
