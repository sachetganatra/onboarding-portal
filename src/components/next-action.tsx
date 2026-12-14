import { formatShortDate, todayIso } from "@/lib/dates";
import { statusLabel } from "@/lib/domain";
import type { TaskDraft } from "@/lib/domain";

export function NextAction({ task }: { task: Pick<TaskDraft, "title" | "ownerName" | "dueDate" | "detail" | "status"> | null }) {
  const overdue = Boolean(task && task.dueDate < todayIso() && task.status !== "done");
  return (
    <section data-testid="next-action" className="rounded-2xl border border-line bg-card p-4 shadow-card sm:p-5">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent">Next action</p>
      {task ? (
        <>
          <h2 className="mt-1 font-serif text-2xl leading-tight">{task.title}</h2>
          <p className="mt-2 text-sm">
            Owner <strong>{task.ownerName}</strong>
            <span className="text-muted"> · </span>
            Due <strong className={overdue ? "text-bad" : undefined}>{formatShortDate(task.dueDate)}</strong>
            <span className="text-muted"> · {statusLabel(task.status)}</span>
          </p>
          {task.detail ? <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{task.detail}</p> : null}
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">Nothing is waiting. The timeline still lists every owner and date.</p>
      )}
    </section>
  );
}

export function TaskList({ tasks }: { tasks: TaskDraft[] }) {
  const open = tasks.filter((task) => task.applicable && ["open", "in_progress", "blocked"].includes(task.status));
  return (
    <ul data-testid="task-list" className="min-w-0 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
      {open.length === 0 ? <li className="px-4 py-3 text-sm text-muted">No open tasks.</li> : null}
      {open.map((task) => (
        <li key={task.key} className="grid min-w-0 gap-1 px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-4">
          <span className="break-words font-medium">{task.title}</span>
          <span>{task.ownerName}</span>
          <span className={task.dueDate < todayIso() ? "text-bad" : "text-muted"}>{formatShortDate(task.dueDate)}</span>
        </li>
      ))}
    </ul>
  );
}
