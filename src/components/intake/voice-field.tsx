"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { buttonClass, fieldClass } from "../ui";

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
        setHint("Could not hear that. Tap Speak and try again, or type instead.");
      }
    };
    rec.onend = () => setListening(false);
    try {
      rec.start();
      setListening(true);
      setHint("Listening… speak clearly, then tap Stop when you are done.");
    } catch {
      setSupported(false);
      setHint("Voice typing could not start. Type instead.");
    }
  }

  return (
    <div className="space-y-2">
      <textarea
        data-testid={testId}
        className={cx(fieldClass, className)}
        rows={rows}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass(listening ? "primary" : "ghost")} onClick={toggle} disabled={!supported && !listening}>
          {listening ? "Stop speaking" : "Speak instead"}
        </button>
        {hint ? <p className="text-xs text-muted">{hint}</p> : <p className="text-xs text-muted">Optional: dictate into this box with your microphone.</p>}
      </div>
    </div>
  );
}
