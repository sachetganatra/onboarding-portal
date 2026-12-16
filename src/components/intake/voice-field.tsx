"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { fieldClass } from "../ui";

type SpeechRec = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

function getSpeechRecognition(): (new () => SpeechRec) | null {
  if (typeof window === "undefined") return null;
  const scope = window as Window & {
    SpeechRecognition?: new () => SpeechRec;
    webkitSpeechRecognition?: new () => SpeechRec;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

function MicIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3a3.5 3.5 0 0 0-3.5 3.5v5a3.5 3.5 0 1 0 7 0v-5A3.5 3.5 0 0 0 12 3Z"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ListeningWave({ active }: { active: boolean }) {
  return (
    <span
      className={cx("voice-wave", active && "is-active")}
      aria-hidden={!active}
      data-testid="voice-wave"
    >
      <span />
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}

export function VoiceTextarea({
  value,
  onChange,
  placeholder,
  testId,
  rows = 4,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  testId?: string;
  rows?: number;
  className?: string;
}) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [hint, setHint] = useState<string | null>(null);
  const recognition = useRef<SpeechRec | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    return () => {
      recognition.current?.stop();
    };
  }, []);

  function toggle() {
    const Ctor = getSpeechRecognition();
    if (!Ctor) {
      setSupported(false);
      setHint("Voice typing is not available in this browser. Try Chrome or Edge, or type instead.");
      return;
    }
    if (listening && recognition.current) {
      recognition.current.stop();
      setListening(false);
      setHint(null);
      return;
    }
    const rec = new Ctor();
    recognition.current = rec;
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (event) => {
      let finalChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) finalChunk += result[0].transcript;
      }
      if (!finalChunk.trim()) return;
      const current = valueRef.current.trim();
      const next = current ? `${current} ${finalChunk.trim()}` : finalChunk.trim();
      onChange(next);
    };
    rec.onerror = (event) => {
      setListening(false);
      if (event.error === "not-allowed") {
        setHint("Microphone permission is blocked. Allow the mic, or type instead.");
      } else if (event.error && event.error !== "aborted") {
        setHint("Could not hear that. Tap the mic and try again, or type instead.");
      }
    };
    rec.onend = () => setListening(false);
    try {
      rec.start();
      setListening(true);
      setHint("Listening… tap the mic again when you are done.");
    } catch {
      setSupported(false);
      setHint("Voice typing could not start. Type instead.");
    }
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <textarea
          data-testid={testId}
          className={cx(fieldClass, "pr-14", className)}
          rows={rows}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5">
          <ListeningWave active={listening} />
          <button
            type="button"
            data-testid="voice-mic"
            aria-label={listening ? "Stop listening" : "Dictate with microphone"}
            aria-pressed={listening}
            title={listening ? "Stop listening" : "Dictate"}
            className={cx(
              "pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-full border transition",
              listening
                ? "border-accent bg-accent text-white shadow-sm"
                : "border-line bg-white text-ink hover:border-blue hover:text-blue",
              !supported && !listening && "opacity-50",
            )}
            onClick={toggle}
            disabled={!supported && !listening}
          >
            <MicIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
