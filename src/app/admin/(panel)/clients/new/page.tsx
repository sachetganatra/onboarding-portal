import { redirect } from "next/navigation";
import { addCalendarDays, todayIso } from "@/lib/dates";
import { canEditLaunches } from "@/lib/admin-users";
import { currentAdminSession, sessionPath } from "@/lib/session-path";
import { buttonClass, fieldClass, Notice } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function NewClientPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  const session = await currentAdminSession();
  if (!session || !canEditLaunches(session)) redirect("/admin");
  const start = todayIso();
  const goLive = addCalendarDays(start, 28);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <p className="text-sm text-muted"><a href={sessionPath("/admin", session.token)} className="underline">Launches</a></p>
      <h1 className="font-serif text-4xl">New client</h1>
      <p className="text-sm leading-6 text-muted">Creating a client saves the launch, proposes task dates, and opens this company’s admin page with its own links.</p>
      <form action="/api/admin/clients" method="post" className="space-y-5 rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
        {params.error ? <Notice tone="bad">{params.error}</Notice> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">Company name<input name="companyName" required data-testid="company-name" className={`${fieldClass} mt-1.5`} /></label>
          <label className="text-sm font-medium sm:col-span-2">Website<input name="website" required placeholder="https://" data-testid="website" className={`${fieldClass} mt-1.5`} /></label>
          <label className="text-sm font-medium">Main contact name<input name="mainContactName" required data-testid="main-contact-name" className={`${fieldClass} mt-1.5`} /></label>
          <label className="text-sm font-medium">Main contact email<input name="mainContactEmail" type="email" required data-testid="main-contact-email" className={`${fieldClass} mt-1.5`} /></label>
          <label className="text-sm font-medium">Main contact role<input name="mainContactRole" className={`${fieldClass} mt-1.5`} /></label>
          <label className="text-sm font-medium">Interact AI owner<input name="interactOwner" required data-testid="interact-owner" className={`${fieldClass} mt-1.5`} /></label>
          <label className="text-sm font-medium">Intake start<input type="date" name="intakeStartDate" required defaultValue={start} data-testid="intake-start" className={`${fieldClass} mt-1.5`} /></label>
          <label className="text-sm font-medium">Provisional go-live<input type="date" name="provisionalGoLive" required defaultValue={goLive} data-testid="go-live" className={`${fieldClass} mt-1.5`} /></label>
        </div>
        <fieldset className="rounded-2xl border border-dashed border-line p-4">
          <legend className="px-1 text-sm font-medium">Optional — the client can add these later</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">Technical contact name<input name="technicalContactName" className={`${fieldClass} mt-1.5`} /></label>
            <label className="text-sm">Technical contact email<input name="technicalContactEmail" type="email" className={`${fieldClass} mt-1.5`} /></label>
            <label className="text-sm">Approver name<input name="approverName" data-testid="approver-name" className={`${fieldClass} mt-1.5`} /></label>
            <label className="text-sm">Approver email<input name="approverEmail" type="email" className={`${fieldClass} mt-1.5`} /></label>
          </div>
        </fieldset>
        <button data-testid="create-client" className={buttonClass()}>Create client</button>
      </form>
    </div>
  );
}
