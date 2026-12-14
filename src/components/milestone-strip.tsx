import { cx } from "@/lib/cx";
import { milestoneStates, type TaskDraft } from "@/lib/domain";

export function MilestoneStrip({ tasks }: { tasks: TaskDraft[] }) {
  const states = milestoneStates(tasks);
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {states.map((item, index) => (
        <li key={item.id} className={cx("rounded-xl border px-3 py-2", item.state === "current" ? "border-accent bg-accentSoft" : "border-line bg-card")}>
          <span className="block text-[11px] uppercase tracking-wide text-muted">{index + 1}</span>
          <span className="block text-sm font-medium">{item.label}</span>
          <span className="block text-xs text-muted">{item.state === "done" ? "Done" : item.state === "current" ? "Now" : "Later"}</span>
        </li>
      ))}
    </ol>
  );
}
