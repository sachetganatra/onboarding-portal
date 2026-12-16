import { z } from "zod";

/**
 * Shared intake and technical-handoff schema.
 * A future chat agent can import these types and parsers without the UI.
 */

export const fieldStatusSchema = z.enum(["answer", "pending", "not_applicable"]);
export type FieldStatus = z.infer<typeof fieldStatusSchema>;

export function trackedSchema<T extends z.ZodTypeAny>(valueSchema: T) {
  return z.object({
    status: fieldStatusSchema,
    value: valueSchema.nullable(),
    pendingOwner: z.string().max(200).nullable(),
    pendingDue: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null()]),
  });
}

export type Tracked<T> = {
  status: FieldStatus;
  value: T | null;
  pendingOwner: string | null;
  pendingDue: string | null;
};

export function answered<T>(value: T): Tracked<T> {
  return { status: "answer", value, pendingOwner: null, pendingDue: null };
}

export function textField(value = ""): Tracked<string> {
  return answered(value);
}

export function pendingField<T>(owner: string, due: string): Tracked<T> {
  return { status: "pending", value: null, pendingOwner: owner, pendingDue: due };
}

export function notApplicable<T>(): Tracked<T> {
  return { status: "not_applicable", value: null, pendingOwner: null, pendingDue: null };
}

export const STEPS = [
  { id: "welcome", label: "Your launch" },
  { id: "first-30", label: "Goals and traffic" },
  { id: "agent", label: "Agent" },
  { id: "use-cases", label: "Product flows" },
  { id: "restrictions", label: "Restrictions" },
  { id: "leads", label: "Leads" },
  { id: "knowledge", label: "Knowledge" },
  { id: "technical", label: "Technical setup" },
  { id: "review", label: "Review" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];

export const contactSchema = z.object({
  name: z.string().max(200),
  email: z.string().max(200),
  role: z.string().max(200),
});
export type ContactDetails = z.infer<typeof contactSchema>;

export const experienceTypeSchema = z.enum(["qa", "walkthrough"]);
export type ExperienceType = z.infer<typeof experienceTypeSchema>;

export const presentationSchema = z.enum(["form", "message"]);
export type Presentation = z.infer<typeof presentationSchema>;

export const experienceSchema = z.object({
  id: z.string().min(1).max(80),
  title: trackedSchema(z.string().max(200)),
  outcome: trackedSchema(z.string().max(600)),
  type: trackedSchema(experienceTypeSchema),
  /** How the walkthrough opens for the visitor (chat message vs short form). */
  presentation: presentationSchema.optional(),
  rank: z.number().int().min(1).max(50),
  custom: z.boolean(),
});
export type Experience = z.infer<typeof experienceSchema>;

export const ctaSchema = z.enum(["recap", "another_demo", "lead_form", "booking", "resource"]);
export type CtaType = z.infer<typeof ctaSchema>;
export const CTA_OPTIONS = ["recap", "another_demo", "lead_form", "booking", "resource"] as const satisfies readonly CtaType[];

export const recordingSchema = z.object({
  experienceId: z.string().min(1).max(80),
  sourceKind: trackedSchema(z.enum(["link", "upload"])),
  link: trackedSchema(z.string().max(2000)),
  uploadName: trackedSchema(z.string().max(300)),
  assetKey: z.string().max(120).nullable(),
  screens: trackedSchema(z.string().max(4000)),
  clickPath: trackedSchema(z.string().max(4000)),
  cta: trackedSchema(ctaSchema),
  ctaTargetExperienceId: trackedSchema(z.string().max(80)),
  ctaResourceUrl: trackedSchema(z.string().max(2000)),
  checklist: z.object({
    startingScreen: z.boolean(),
    narratedClicks: z.boolean(),
    intermediateScreens: z.boolean(),
    finalResult: z.boolean(),
    nextDemoPath: z.boolean(),
  }),
});
export type RecordingItem = z.infer<typeof recordingSchema>;

export const sourceClassSchema = z.enum(["visitor_answers", "approved_excerpt", "internal_reference"]);
export type SourceClass = z.infer<typeof sourceClassSchema>;

export const knowledgeSourceSchema = z.object({
  id: z.string().min(1).max(80),
  label: trackedSchema(z.string().max(200)),
  url: trackedSchema(z.string().max(2000)),
  kind: z.enum(["link", "upload"]),
  uploadName: z.string().max(300).nullable(),
  assetKey: z.string().max(120).nullable(),
  classification: trackedSchema(sourceClassSchema),
  excerpt: trackedSchema(z.string().max(4000)),
  conflict: z
    .object({
      message: z.string().max(2000),
      againstSourceId: z.string().max(80).nullable(),
    })
    .nullable(),
});
export type KnowledgeSource = z.infer<typeof knowledgeSourceSchema>;

export const launcherSchema = z.enum([
  "small_floating",
  "big_floating",
  "fab",
  "inline_banner",
  "sidebar",
  "minimised",
  "exit_intent",
  "form",
]);
export type LauncherStyle = z.infer<typeof launcherSchema>;

export const channelSchema = z.enum(["chat", "voice", "video"]);
export type Channel = z.infer<typeof channelSchema>;
export const leadFieldSchema = z.enum(["work_email", "name", "company", "phone", "role"]);
export type LeadField = z.infer<typeof leadFieldSchema>;
export const bookingTriggerSchema = z.enum([
  "explicit_demo_intent",
  "pricing_question",
  "after_completed_tour",
]);
export type BookingTrigger = z.infer<typeof bookingTriggerSchema>;
export const metricSchema = z.enum(["completed_tours", "captured_leads", "booked_meetings"]);
export type OutcomeMetric = z.infer<typeof metricSchema>;

export const intakeSchema = z.object({
  version: z.literal(1),
  welcome: z.object({
    acknowledged: trackedSchema(z.boolean()),
  }),
  contacts: z.object({
    main: trackedSchema(contactSchema),
    technicalSameAsMain: z.boolean(),
    technical: trackedSchema(contactSchema),
    approverSameAsMain: z.boolean(),
    approver: trackedSchema(contactSchema),
  }),
  useCases: z.object({
    presentation: presentationSchema.optional(),
    /** Free-text list of CTA button labels or actions for this launch. */
    ctaButtons: trackedSchema(z.string().max(2000)).optional(),
    /** @deprecated Prefer ctaButtons free text. Kept for older drafts. */
    enabledCtas: z.array(ctaSchema).max(5).optional(),
    experiences: z.array(experienceSchema).max(12),
  }),
  recordings: z.object({
    items: z.array(recordingSchema).max(12),
  }),
  restrictions: z.object({
    screens: trackedSchema(z.string().max(2000)),
    actions: trackedSchema(z.string().max(2000)),
    data: trackedSchema(z.string().max(2000)),
    topics: trackedSchema(z.string().max(2000)),
    scope: trackedSchema(z.enum(["agent", "walkthrough"])),
    walkthroughId: trackedSchema(z.string().max(80)),
  }),
  agent: z.object({
    channels: trackedSchema(z.array(channelSchema).max(3)),
    avatarSampleId: trackedSchema(z.string().max(80)),
    voiceSampleId: trackedSchema(z.string().max(80)),
    welcomeCopy: trackedSchema(z.string().max(800)),
    conversationStyle: trackedSchema(z.enum(["guided", "open"])),
    entry: trackedSchema(z.enum(["gated", "ungated"])),
    entryTrigger: trackedSchema(z.string().max(400)),
    launcher: launcherSchema.optional(),
    showBubble: z.boolean().optional(),
    bubbleMessage: trackedSchema(z.string().max(400)).optional(),
  }),
  leads: z.object({
    collectLeads: trackedSchema(z.boolean()),
    requiredFields: trackedSchema(z.array(leadFieldSchema).max(8)),
    formTiming: trackedSchema(z.string().max(600)),
    offerBooking: trackedSchema(z.boolean()),
    bookingTriggers: trackedSchema(z.array(bookingTriggerSchema).max(3)),
    bookingNotes: trackedSchema(z.string().max(2000)).optional(),
  }),
  knowledge: z.object({
    /**
     * Links to sales call recordings or transcripts (one URL per line).
     * Used to train the agent on how the team explains the product.
     */
    salesCallLinks: trackedSchema(z.string().max(8000)).optional(),
    sources: z.array(knowledgeSourceSchema).max(30),
  }),
  first30: z.object({
    establishBaseline: trackedSchema(z.boolean()),
    primaryOutcome: trackedSchema(z.string().max(600)),
    target: trackedSchema(z.string().max(300)),
    metric: trackedSchema(metricSchema),
    existingTraffic: trackedSchema(z.string().max(300)),
    existingConversion: trackedSchema(z.string().max(300)),
    briefName: trackedSchema(z.string().max(300)).optional(),
    briefKey: z.string().max(120).nullable().optional(),
  }),
});

export type IntakeDocument = z.infer<typeof intakeSchema>;

export const technicalSchema = z.object({
  version: z.literal(1),
  productAccess: z.object({
    sandboxUrl: trackedSchema(z.string().max(2000)),
    loginMethod: trackedSchema(z.string().max(600)),
    accessOwner: trackedSchema(z.string().max(200)),
    realCustomerData: trackedSchema(z.boolean()),
    visitorSafePath: trackedSchema(z.string().max(2000)),
    resetSchedule: trackedSchema(z.string().max(1000)),
    restoreStartingState: trackedSchema(z.string().max(2000)),
  }),
  booking: z.object({
    calendarLink: trackedSchema(z.string().max(2000)),
  }),
  crm: z.object({
    destination: trackedSchema(z.string().max(500)),
    fieldMapping: trackedSchema(z.string().max(2000)),
    alertChannel: trackedSchema(z.string().max(500)),
    connectionOwner: trackedSchema(z.string().max(200)),
  }),
  installation: z.object({
    pageRules: trackedSchema(z.string().max(2000)),
    stagingUrl: trackedSchema(z.string().max(2000)),
    method: trackedSchema(z.enum(["gtm", "direct"])),
    installer: trackedSchema(z.string().max(200)),
  }),
});

export type TechnicalDocument = z.infer<typeof technicalSchema>;

export function parseIntake(value: unknown): IntakeDocument {
  return intakeSchema.parse(value);
}

export function parseTechnical(value: unknown): TechnicalDocument {
  return technicalSchema.parse(value);
}
