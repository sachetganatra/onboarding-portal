"use client";

import { startTransition, useCallback, useRef, useState } from "react";

export type SaveState = "saved" | "saving" | "retry";

export function useAutosave<T>(url: string, initial: T) {
  const [value, setValue] = useState(initial);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const timer = useRef<number | null>(null);
  const latest = useRef(initial);
  const dirty = useRef(false);
  latest.current = value;

  const persist = useCallback(
    async (next: T, mySeq: number) => {
      setSaveState("saving");
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(next),
        });
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        if (mySeq !== seq.current) return;
        if (!response.ok) {
          setSaveState("retry");
          setError(body.error ?? "Could not save");
          return;
        }
        dirty.current = false;
        setSaveState("saved");
        setError(null);
      } catch {
        if (mySeq !== seq.current) return;
        setSaveState("retry");
        setError("Could not reach the server. Retry to keep this answer.");
      }
    },
    [url],
  );

  const update = useCallback(
    (recipe: T | ((current: T) => T)) => {
      const next = typeof recipe === "function" ? (recipe as (current: T) => T)(latest.current) : recipe;
      latest.current = next;
      dirty.current = true;
      startTransition(() => setValue(next));
      const mySeq = ++seq.current;
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void persist(next, mySeq), 900);
    },
    [persist],
  );

  const retry = useCallback(() => {
    const mySeq = ++seq.current;
    void persist(latest.current, mySeq);
  }, [persist]);

  const flush = useCallback(() => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    if (!dirty.current && saveState !== "retry") return;
    const mySeq = ++seq.current;
    void persist(latest.current, mySeq);
  }, [persist, saveState]);

  return { value, update, saveState, error, retry, flush };
}
