import { todayIso } from "@/lib/dates";
import { TASK_TITLES, scheduleWarnings } from "@/lib/domain";
import type { FullClient } from "@/lib/client-service";
import { Chevron } from "../ui";
import { TaskEditor, type TaskEditModel } from "./task-editor";

const WHO: Record<string, string> = {
  client: "someone at the client company",
  technical: "the client's technical contact",
  approver: "the person who signs off",
  interact: "someone at Interact AI",
};

const HOW: Record<string, string> = {
  choices: "The main contact does this on the form you sent. If the date passes and Their answers is still empty, send the same link again. Do not fill in their product choices for them.",
  sources: "The main contact marks every source. After they submit, open Their answers. If a source has no type, ask them to correct it.",
  recordings: "Only when they asked for a walkthrough. One recording each, and what the visitor does at the end. If this launch is questions only, set it to Not needed.",
  technical: "The technical contact adds sandbox access, the booking link if booking is on, and installation. No passwords or API keys.",
  validation: "Read Their answers. Check the recording, the clicks, and the sandbox login. Ask for a correction if something is wrong.",
  scope: "The approver signs that Their answers are what we will build. Do this on Approve and launch, then mark this Done.",
  build: "Build the agent from the approved answers. Do not start before the scope is approved.",
  staging: "Put the built agent on a staging link the client can try.",
  installation: "The installer puts the agent on the pages they named. Mark this Done only when it is on the site.",
  qa: "Use the site as a visitor. Try each flow, the lead form, and booking. If something fails, set it to Stuck and write what failed.",
  launch_approval: "The approver says it can go on the live site. Only after QA is Done.",
  go_live: "Turn it on for real visitors, then mark the launch live on Approve and launch.",
  first_review: "Thirty days after go-live, compare what happened with the outcome they wrote.",
};

const GROUPS: Array<{ title: string; blurb: string; keys: string[] }> = [
  { title: "Waiting on the client", blurb: "Choices, sources, recordings, and technical setup. They fill these in. You only change a name, a date, or the status.", keys: ["choices", "sources", "recordings", "technical"] },
  { title: "Check and sign-off", blurb: "Read what they sent, then the approver signs the scope.", keys: ["validation", "scope"] },
  { title: "Build", blurb: "Build the agent and put it where the client can try it.", keys: ["build", "staging"] },
  { title: "Install and launch", blurb: "Put it on their site, test it, get the last approval, and go live.", keys: ["installation", "qa", "launch_approval", "go_live", "first_review"] },
];

function unfinished(task: { applicable: boolean; status: string }) {
  return task.applicable && ["open", "in_progress", "blocked"].includes(task.status);
}

export function TaskBoard({ client, canEdit = true }: { client: FullClient; canEdit?: boolean }) {
  const tasks = client.tasks;
  const warnings = scheduleWarnings(tasks.map((task) => ({ key: task.key, dueDate: task.dueDate, applicable: task.applicable, status: task.status })));
  const corrections = tasks.filter((task) => task.key.startsWith("correction:"));
  const used = new Set<string>(["choices", "sources", "recordings", "technical", "validation", "scope", "build", "staging", "installation", "qa", "launch_approval", "go_live", "first_review"]);
  const groups = [
    ...(corrections.length > 0 ? [{ title: "Corrections", blurb: "They need to fix these answers. Mark one Done only after the new answer is saved.", keys: corrections.map((task) => task.key) }] : []),
    ...GROUPS,
  ];
  const loose = tasks.filter((task) => !task.key.startsWith("correction:") && !used.has(task.key));

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-muted">Four steps. The arrow opens a step and closes it. The names and dates stay as they are until you press Edit on that line.</p>
      {warnings.map((warning) => <p key={warning} className="rounded-xl bg-warnSoft px-3 py-2 text-sm">{warning}</p>)}
      {groups.map((group) => {
        const rows = group.keys.map((key) => tasks.find((task) => task.key === key)).filter((task): task is (typeof tasks)[number] => Boolean(task));
        if (rows.length === 0) return null;
        return <TaskGroup key={group.title} title={group.title} blurb={group.blurb} tasks={rows} clientId={client.id} changes={client.dateChanges} canEdit={canEdit} />;
      })}
      {loose.length > 0 ? <TaskGroup title="Other" blurb="Anything that does not sit in the four steps." tasks={loose} clientId={client.id} changes={client.dateChanges} canEdit={canEdit} /> : null}
    </div>
  );
}

function TaskGroup({
  title,
  blurb,
  tasks,
  clientId,
  changes,
  canEdit = true,
}: {
  title: string;
  blurb: string;
  tasks: FullClient["tasks"];
  clientId: string;
  changes: FullClient["dateChanges"];
  canEdit?: boolean;
}) {
  return (
    <details className="rounded-2xl border border-line bg-white shadow-card">
      <summary className="flex cursor-pointer items-center gap-3 px-4 py-3 sm:px-5">
        <Chevron />
        <span>
          <span className="block font-medium">{title}</span>
          <span className="mt-0.5 block text-sm text-muted">{blurb}</span>
        </span>
      </summary>
      <div className="divide-y divide-line border-t border-line">
        {tasks.map((task) => {
          const who = WHO[task.ownerSide] ?? "the named person";
          const depends = task.dependsOnKey.split(",").map((key) => TASK_TITLES[key] ?? key).filter(Boolean).join(", ");
          const instruction = task.key.startsWith("correction:")
            ? `Ask the client to fix “${task.fieldLabel || "this answer"}”. Their link opens that question.`
            : `${HOW[task.key] ?? task.detail} ${task.ownerName} does this. That is ${who}.`;
          const model: TaskEditModel = {
            clientId,
            taskKey: task.key,
            title: task.title,
            instruction,
            ownerName: task.ownerName,
            status: task.status,
            applicable: task.applicable,
            dueDate: task.dueDate,
            originalDueDate: task.originalDueDate,
            overdue: unfinished(task) && task.dueDate < todayIso(),
            depends,
            history: changes.filter((change) => change.taskId === task.id).map((change) => ({
              id: change.id,
              fromDate: change.fromDate,
              toDate: change.toDate,
              reason: change.reason,
            })),
          };
          return <TaskEditor key={task.id} task={model} canEdit={canEdit} />;
        })}
      </div>
    </details>
  );
}
