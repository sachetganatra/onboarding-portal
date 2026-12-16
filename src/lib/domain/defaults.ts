import {
  answered,
  notApplicable,
  textField,
  type ContactDetails,
  type Experience,
  type IntakeDocument,
  type KnowledgeSource,
  type RecordingItem,
  type TechnicalDocument,
} from "./schema";

export const SUGGESTED_EXPERIENCES: Array<{ title: string; outcome: string; type: "qa" | "walkthrough" }> = [
  {
    title: "Find the right product",
    outcome: "The visitor leaves with one recommended product and the reason it fits.",
    type: "qa",
  },
  {
    title: "See how ordering works",
    outcome: "The visitor watches the path from the product page to confirmation.",
    type: "walkthrough",
  },
  {
    title: "Compare options",
    outcome: "The visitor can tell two options apart on the points that matter.",
    type: "qa",
  },
  {
    title: "Book a consultation",
    outcome: "A visitor with a clear intent reaches the booking step.",
    type: "walkthrough",
  },
];

export { AVATAR_SAMPLES, VOICE_SAMPLES } from "../media-catalog";

export const LAUNCHER_OPTIONS = [
  { id: "small_floating", label: "Small floating" },
  { id: "big_floating", label: "Big floating" },
  { id: "fab", label: "FAB" },
  { id: "inline_banner", label: "Inline banner" },
  { id: "sidebar", label: "Sidebar" },
  { id: "minimised", label: "Minimised" },
  { id: "exit_intent", label: "Exit intent" },
  { id: "form", label: "Form" },
] as const;

export const BUBBLE_EXAMPLE = "Need a quick look at how this works?";

export const DEFAULT_WELCOME =
  "Hello, I can help you find what you need. Ask a question, or pick a place to start.";

export const CTA_LABELS: Record<string, string> = {
  recap: "Recap",
  another_demo: "Another demo",
  lead_form: "Lead form",
  booking: "Booking",
  resource: "Resource link",
};

export const CTA_HELP: Record<string, string> = {
  recap: "Summarize what the visitor just saw and leave them with a clear next step in chat.",
  another_demo: "Offer a button to start a different walkthrough when this one ends.",
  lead_form: "Show your lead capture form so they can leave contact details.",
  booking: "Offer a meeting booking when they finish (needs booking turned on under Leads).",
  resource: "Send them to a page or file, such as a pricing sheet or help article.",
};

export const DEFAULT_ENABLED_CTAS = ["recap", "lead_form", "booking"] as const;

export const SOURCE_CLASS_LABELS: Record<string, string> = {
  visitor_answers: "Visitor answers",
  approved_excerpt: "Approved excerpt only",
  internal_reference: "Internal reference",
};

export const TRIGGER_LABELS: Record<string, string> = {
  explicit_demo_intent: "Explicit demo intent",
  pricing_question: "A pricing question",
  after_completed_tour: "After a completed tour",
};

export const EMPTY_CONTACT: ContactDetails = { name: "", email: "", role: "" };

export function emptyRecording(experienceId: string): RecordingItem {
  return {
    experienceId,
    sourceKind: answered("link"),
    link: textField(),
    uploadName: textField(),
    assetKey: null,
    screens: textField(),
    clickPath: textField(),
    cta: answered("recap"),
    ctaTargetExperienceId: textField(),
    ctaResourceUrl: textField(),
    checklist: {
      startingScreen: false,
      narratedClicks: false,
      intermediateScreens: false,
      finalResult: false,
      nextDemoPath: false,
    },
  };
}

export function sampleSources(website: string): KnowledgeSource[] {
  const base = website.replace(/\/$/, "");
  const make = (id: string, label: string, url: string): KnowledgeSource => ({
    id,
    label: textField(label),
    url: textField(url),
    kind: "link",
    uploadName: null,
    assetKey: null,
    classification: answered("internal_reference"),
    excerpt: textField(),
    conflict: null,
  });
  return [
    make("src_home", "Homepage", base || "https://example.com"),
    make("src_faq", "FAQ", `${base}/faq`),
    make("src_help", "Help", `${base}/help`),
  ];
}

export function emptyIntake(input?: {
  website?: string;
  main?: ContactDetails;
  technical?: ContactDetails | null;
  technicalSameAsMain?: boolean;
  approver?: ContactDetails | null;
  approverSameAsMain?: boolean;
  sources?: KnowledgeSource[];
}): IntakeDocument {
  const main = input?.main ?? EMPTY_CONTACT;
  const technical = input?.technicalSameAsMain ? main : input?.technical ?? EMPTY_CONTACT;
  const approver = input?.approverSameAsMain ? main : input?.approver ?? EMPTY_CONTACT;
  return {
    version: 1,
    welcome: { acknowledged: answered(false) },
    contacts: {
      main: answered(main),
      technicalSameAsMain: Boolean(input?.technicalSameAsMain),
      technical: answered(technical),
      approverSameAsMain: Boolean(input?.approverSameAsMain),
      approver: answered(approver),
    },
    useCases: {
      presentation: "message",
      enabledCtas: [...DEFAULT_ENABLED_CTAS],
      experiences: [],
    },
    recordings: { items: [] },
    restrictions: {
      screens: textField(),
      actions: textField(),
      data: textField(),
      topics: textField(),
      scope: answered("agent"),
      walkthroughId: textField(),
    },
    agent: {
      channels: answered(["chat"]),
      avatarSampleId: textField(),
      voiceSampleId: textField(),
      welcomeCopy: textField(DEFAULT_WELCOME),
      conversationStyle: answered("guided"),
      entry: answered("gated"),
      entryTrigger: textField("Before the conversation starts."),
      launcher: "small_floating",
      showBubble: true,
      bubbleMessage: textField(BUBBLE_EXAMPLE),
    },
    leads: {
      collectLeads: answered(true),
      requiredFields: answered(["work_email"]),
      formTiming: textField("When a visitor asks about pricing, or before a booking."),
      offerBooking: answered(true),
      bookingTriggers: answered([]),
      bookingNotes: textField(),
    },
    knowledge: {
      sources: input?.sources ?? sampleSources(input?.website ?? "https://example.com"),
    },
    first30: {
      establishBaseline: answered(false),
      primaryOutcome: textField(),
      target: textField(),
      metric: { status: "answer", value: null, pendingOwner: null, pendingDue: null },
      existingTraffic: textField(),
      existingConversion: textField(),
    },
  };
}

export function emptyTechnical(): TechnicalDocument {
  return {
    version: 1,
    productAccess: {
      sandboxUrl: textField(),
      loginMethod: textField(),
      accessOwner: textField(),
      realCustomerData: answered(false),
      visitorSafePath: notApplicable(),
      resetSchedule: textField(),
      restoreStartingState: textField(),
    },
    booking: { calendarLink: notApplicable() },
    crm: {
      destination: textField(),
      fieldMapping: textField(),
      alertChannel: textField(),
      connectionOwner: textField(),
    },
    installation: {
      pageRules: textField(),
      stagingUrl: textField(),
      method: { status: "answer", value: null, pendingOwner: null, pendingDue: null },
      installer: textField(),
    },
  };
}

export function experienceFromSuggestion(
  suggestion: (typeof SUGGESTED_EXPERIENCES)[number],
  id: string,
  rank: number,
): Experience {
  return {
    id,
    title: textField(suggestion.title),
    outcome: textField(suggestion.outcome),
    type: answered(suggestion.type),
    presentation: suggestion.type === "walkthrough" ? "message" : "form",
    rank,
    custom: false,
  };
}

export function blankExperience(id: string, rank: number): Experience {
  return {
    id,
    title: textField(),
    outcome: textField(),
    type: answered("qa"),
    presentation: "message",
    rank,
    custom: true,
  };
}

function copyContact(field: IntakeDocument["contacts"]["main"], source: ContactDetails) {
  return { ...field, status: "answer" as const, value: source, pendingOwner: null, pendingDue: null };
}

/** Keep recording rows aligned with walkthroughs, and copy "same as main" contacts. */
export function normalizeIntake(input: IntakeDocument): IntakeDocument {
  const presentation =
    input.useCases.presentation ??
    input.useCases.experiences.find((item) => item.type.value === "walkthrough")?.presentation ??
    input.useCases.experiences.find((item) => item.type.value !== "walkthrough")?.presentation ??
    "message";
  const enabledCtas = (input.useCases.enabledCtas?.length ? input.useCases.enabledCtas : [...DEFAULT_ENABLED_CTAS]).filter(
    (value, index, list) => list.indexOf(value) === index,
  );
  const experiences = [...input.useCases.experiences]
    .sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id))
    .map((experience, index) => ({
      ...experience,
      rank: index + 1,
      presentation: experience.type.value === "walkthrough" ? presentation : experience.presentation ?? presentation,
    }));

  const walkIds = experiences
    .filter((experience) => experience.type.status === "answer" && experience.type.value === "walkthrough")
    .map((experience) => experience.id);
  const existing = new Map(input.recordings.items.map((item) => [item.experienceId, item]));
  const fallbackCta = enabledCtas[0] ?? "recap";
  const items = walkIds.map((id) => {
    const row = existing.get(id) ?? emptyRecording(id);
    if (row.cta.status === "answer" && row.cta.value && !enabledCtas.includes(row.cta.value)) {
      return { ...row, cta: answered(fallbackCta) };
    }
    if (row.cta.status !== "answer" || !row.cta.value) {
      return { ...row, cta: answered(fallbackCta) };
    }
    return row;
  });

  let contacts = input.contacts;
  if (contacts.technicalSameAsMain && contacts.main.status === "answer" && contacts.main.value) {
    contacts = { ...contacts, technical: copyContact(contacts.technical, contacts.main.value) };
  }
  if (contacts.approverSameAsMain && contacts.main.status === "answer" && contacts.main.value) {
    contacts = { ...contacts, approver: copyContact(contacts.approver, contacts.main.value) };
  }

  return {
    ...input,
    contacts,
    useCases: { presentation, enabledCtas, experiences },
    first30: {
      ...input.first30,
      target: input.first30.target.value?.trim() ? input.first30.target : input.first30.primaryOutcome,
    },
    recordings: { items },
    leads: {
      ...input.leads,
      bookingNotes: input.leads.bookingNotes ?? textField(),
    },
  };
}
