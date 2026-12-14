export function PlacementPreviews({ titles }: { titles: string[] }) {
  const items = titles.length ? titles : ["Your first experience"];
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <PreviewFrame label="Inside an agent pop-up">
        <div className="ml-auto w-4/5 rounded-2xl rounded-br-sm border border-line bg-paper p-3">
          <p className="text-xs text-muted">I can help with:</p>
          <ul className="mt-2 space-y-1">
            {items.map((title) => (
              <li key={title} className="rounded-full bg-card px-3 py-1 text-sm">{title}</li>
            ))}
          </ul>
        </div>
      </PreviewFrame>
      <PreviewFrame label="Above the welcome message">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1">
            {items.map((title) => (
              <span key={title} className="rounded-full border border-line px-2 py-1 text-xs">{title}</span>
            ))}
          </div>
          <p className="rounded-2xl rounded-bl-sm border border-line bg-card px-3 py-2 text-sm">Hello. Ask a question, or start with one of these.</p>
        </div>
      </PreviewFrame>
    </div>
  );
}

export function StylePreviews({ style, entry }: { style: "guided" | "open" | null; entry: "gated" | "ungated" | null }) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <PreviewFrame label={style === "open" ? "Open-ended, selected" : "Guided"}>
        <p className="text-sm leading-6 text-muted">
          {style === "open"
            ? "The visitor can ask anything. The agent answers from approved sources and does not return to a scripted tour."
            : "The agent offers the ranked experiences and walks one path until a question ends it."}
        </p>
      </PreviewFrame>
      <PreviewFrame label={entry === "gated" ? "Gated, selected" : "Ungated"}>
        <p className="text-sm leading-6 text-muted">
          {entry === "gated"
            ? "A lead form appears before the conversation. Gated entry needs that form and an entry trigger."
            : "The visitor starts without a form. A lead form can still appear later, at the timing you choose."}
        </p>
      </PreviewFrame>
    </div>
  );
}

function PreviewFrame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-paper p-3">
      <p className="mb-2 text-[11px] uppercase tracking-[0.14em] text-muted">{label}</p>
      {children}
    </div>
  );
}

export function AvatarSample({ id, selected }: { id: string; selected: boolean }) {
  const styles: Record<string, string> = {
    "sample-a": "bg-[radial-gradient(circle_at_30%_30%,#F6F1EA,#C4511A_42%,#241F1A)]",
    "sample-b": "bg-[linear-gradient(160deg,#E7D3C4,#241F1A)]",
    "sample-c": "bg-[conic-gradient(from_120deg,#F6F1EA,#C4511A,#241F1A,#F6F1EA)]",
  };
  return (
    <span className={`relative grid h-16 w-16 place-items-center rounded-full ${styles[id] ?? styles["sample-a"]} ${selected ? "ring-2 ring-accent ring-offset-2 ring-offset-card" : ""}`}>
      <span className="absolute -bottom-1 rounded-full bg-ink px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-paper">Sample</span>
    </span>
  );
}
