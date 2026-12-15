"use client";

import { useState } from "react";
import { formatShortDate } from "@/lib/dates";
import { saveTaskAction } from "@/app/admin/actions";
import { buttonClass, fieldClass, StatusPill } from "../ui";

const STATUS_OPTIONS = [
  { value: "open", label: "Not started" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" },
  { value: "blocked", label: "Stuck" },
  { value: "deferred", label: "Put off on purpose" },
  { value: "not_applicable", label: "Not needed for this launch" },
];

export type TaskEditModel = {
  clientId: string;
  taskKey: string;
  title: string;
  instruction: string;
  ownerName: string;
  status: string;
  applicable: boolean;
  dueDate: string;
  originalDueDate: string;
  overdue: boolean;
  depends: string;
  history: Array<{ id: string; fromDate: string; toDate: string; reason: string }>;
};

export function TaskEditor({ task, canEdit = true }: { task: TaskEditModel; canEdit?: boolean }) {
  const [editing, setEditing] = useState(false);
  const status = !task.applicable ? "not_applicable" : task.status;

  if (!editing || !canEdit) {
    return (
      <article className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:px-5">
        <div className="min-w-0">
          <h3 className="font-medium">{task.title}</h3>
          <p className="mt-0.5 text-sm text-muted">{task.ownerName}{task.depends ? ` · After ${task.depends}` : ""}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <StatusPill status={status} />
          <span className={task.overdue ? "font-medium text-bad" : "text-muted"}>{formatShortDate(task.dueDate)}{task.overdue ? " late" : ""}</span>
        </div>
        {canEdit ? <button type="button" className={buttonClass("ghost")} onClick={() => setEditing(true)}>Edit</button> : <span className="text-xs text-muted">View only</span>}
      </article>
    );
  }

  return (
    <article className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="font-medium">{task.title}</h3>
        <button type="button" className={buttonClass("ghost")} onClick={() => setEditing(false)}>Done</button>
      </div>
      <p className="mt-2 text-sm leading-6 text-muted">{task.instruction}</p>
      {task.history.length > 0 ? (
        <ul className="mt-2 space-y-1 text-sm text-muted">
          {task.history.map((change) => (
            <li key={change.id}>{formatShortDate(change.fromDate)} moved to {formatShortDate(change.toDate)}. {change.reason}</li>
          ))}
        </ul>
      ) : null}
      <form action={saveTaskAction} className="mt-4 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="clientId" value={task.clientId} />
        <input type="hidden" name="key" value={task.taskKey} />
        <label className="text-sm">
          <span className="font-medium">Who is responsible</span>
          <input name="ownerName" defaultValue={task.ownerName} className={`${fieldClass} mt-1.5`} />
        </label>
        <label className="text-sm">
          <span className="font-medium">Where it stands</span>
          <select name="status" defaultValue={task.status} className={`${fieldClass} mt-1.5`}>
            {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="font-medium">Date it must be done</span>
          <input type="date" name="dueDate" defaultValue={task.dueDate} className={`${fieldClass} mt-1.5`} />
          {task.originalDueDate !== task.dueDate ? <span className="mt-1 block text-xs text-muted">First date {formatShortDate(task.originalDueDate)}</span> : null}
        </label>
        <label className="text-sm">
          <span className="font-medium">Reason, if you change the date</span>
          <input name="reason" className={`${fieldClass} mt-1.5`} placeholder="Required only when the date changes" />
        </label>
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="shiftDownstream" value="yes" defaultChecked className="mt-1" />
          <span>Move later dates by the same number of working days.</span>
        </label>
        <div>
          <button className={buttonClass()}>Save task</button>
        </div>
      </form>
    </article>
  );
}
