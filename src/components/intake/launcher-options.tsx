import { LAUNCHER_OPTIONS, type LauncherStyle } from "@/lib/domain";
import { cx } from "@/lib/cx";

export function LauncherOptions({ value, onChange }: { value: LauncherStyle; onChange: (value: LauncherStyle) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {LAUNCHER_OPTIONS.map((option) => {
        const selected = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.id)}
            className={cx("rounded-xl border p-2 text-left", selected ? "border-accent bg-accentSoft" : "border-line bg-white")}
          >
            <LauncherSketch id={option.id} />
            <span className="mt-2 block text-sm font-medium">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative h-24 overflow-hidden rounded-lg border border-line bg-[#F4F7FB]">
      <div className="h-3 border-b border-line bg-white" />
      <div className="m-2 h-1.5 w-14 rounded bg-[#D5DEE8]" />
      <div className="mx-2 h-1.5 w-20 rounded bg-[#E4EAF1]" />
      {children}
    </div>
  );
}

function LauncherSketch({ id }: { id: LauncherStyle }) {
  if (id === "small_floating") {
    return (
      <Frame>
        <span className="absolute bottom-2 right-2 h-8 w-14 rounded-lg bg-blue" />
      </Frame>
    );
  }
  if (id === "big_floating") {
    return (
      <Frame>
        <span className="absolute bottom-2 right-2 h-14 w-20 rounded-lg bg-blue" />
      </Frame>
    );
  }
  if (id === "fab") {
    return (
      <Frame>
        <span className="absolute bottom-2 right-2 h-7 w-7 rounded-full bg-accent" />
      </Frame>
    );
  }
  if (id === "inline_banner") {
    return (
      <Frame>
        <span className="absolute left-2 right-2 top-4 h-4 rounded bg-accent" />
      </Frame>
    );
  }
  if (id === "sidebar") {
    return (
      <Frame>
        <span className="absolute bottom-0 right-0 top-3 w-8 bg-blue" />
      </Frame>
    );
  }
  if (id === "minimised") {
    return (
      <Frame>
        <span className="absolute bottom-2 right-2 h-3 w-10 rounded-full bg-ink" />
      </Frame>
    );
  }
  if (id === "exit_intent") {
    return (
      <Frame>
        <span className="absolute inset-3 rounded-md bg-white shadow">
          <span className="mx-auto mt-3 block h-2 w-10 rounded bg-accent" />
        </span>
      </Frame>
    );
  }
  return (
    <Frame>
      <span className="absolute left-6 right-6 top-7 space-y-1 rounded bg-white p-1">
        <span className="block h-1.5 rounded bg-[#D5DEE8]" />
        <span className="mt-1 block h-1.5 rounded bg-[#D5DEE8]" />
        <span className="mt-1 block h-2 w-8 rounded bg-accent" />
      </span>
    </Frame>
  );
}
