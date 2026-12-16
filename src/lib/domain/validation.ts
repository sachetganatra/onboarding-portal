import type { IntakeDocument, StepId, TechnicalDocument, Tracked } from "./schema";

/**
 * Validation rules for a launch. Pure functions: no database and no UI.
 * Scope approval uses `canApproveScope`. Submit for review uses `canSubmit`
 * and is allowed while other tasks are still open.
 */

export type IssueSeverity = "block" | "warn";

export type Issue = {
  code: string;
  severity: IssueSeverity;
  message: string;
  fieldKey?: string;
  step?: StepId;
  /** Task key. Deferred / not applicable clears this issue for scope approval. */
  deferrableBy?: string;
};

export type TaskSnapshot = {
  key: string;
  status: string;
  applicable: boolean;
  fieldKey: string;
};

export type CheckSnapshot = {
  key: string;
  status: string;
};

export type PortalSnapshot = {
  intake: IntakeDocument;
  technical: TechnicalDocument;
  tasks: TaskSnapshot[];
  checks: CheckSnapshot[];
};

type RequireOpts = {
  key: string;
  label: string;
  step: StepId;
  required: boolean;
  deferrableBy?: string;
  naOk: boolean;
};

function blank(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function walkthroughs(intake: IntakeDocument) {
  return intake.useCases.experiences.filter(
    (experience) => experience.type.status === "answer" && experience.type.value === "walkthrough",
  );
}

export function qaExperiences(intake: IntakeDocument) {
  return intake.useCases.experiences.filter(
    (experience) => experience.type.status === "answer" && experience.type.value === "qa",
  );
}

export function leadsOn(intake: IntakeDocument): boolean {
  return intake.leads.collectLeads.status === "answer" && intake.leads.collectLeads.value === true;
}

export function bookingOn(intake: IntakeDocument): boolean {
  return intake.leads.offerBooking.status === "answer" && intake.leads.offerBooking.value === true;
}

export function inheritedBookingTriggers(intake: IntakeDocument): Array<"end_cta"> {
  const hasBookingEnd = intake.recordings.items.some(
    (item) => item.cta.status === "answer" && item.cta.value === "booking",
  );
  return hasBookingEnd ? ["end_cta"] : [];
}

export function isTaskCleared(snapshot: PortalSnapshot, key: string | undefined): boolean {
  if (!key) return false;
  const task = snapshot.tasks.find((item) => item.key === key);
  if (!task) return false;
  if (!task.applicable) return true;
  return task.status === "deferred" || task.status === "not_applicable";
}

function push(issues: Issue[], issue: Issue) {
  issues.push(issue);
}

function requireTracked(issues: Issue[], field: Tracked<unknown>, opts: RequireOpts) {
  if (field.status === "pending") {
    if (!field.pendingOwner?.trim() || !field.pendingDue) {
      push(issues, {
        code: "pending_incomplete",
        severity: "block",
        message: `${opts.label} is pending and needs an owner and a date.`,
        fieldKey: opts.key,
        step: opts.step,
        deferrableBy: opts.deferrableBy,
      });
    } else if (opts.required) {
      push(issues, {
        code: "pending_required",
        severity: "block",
        message: `${opts.label} is still pending.`,
        fieldKey: opts.key,
        step: opts.step,
        deferrableBy: opts.deferrableBy,
      });
    }
    return;
  }
  if (field.status === "not_applicable") {
    if (!opts.naOk) {
      push(issues, {
        code: "na_not_allowed",
        severity: "block",
        message: `${opts.label} can be marked not applicable only when that feature is out of scope.`,
        fieldKey: opts.key,
        step: opts.step,
        deferrableBy: opts.deferrableBy,
      });
    }
    return;
  }
  if (opts.required && blank(field.value)) {
    push(issues, {
      code: "required",
      severity: "block",
      message: `${opts.label} needs an answer, or mark it pending with an owner and a date.`,
      fieldKey: opts.key,
      step: opts.step,
      deferrableBy: opts.deferrableBy,
    });
  }
}

function requireContact(
  issues: Issue[],
  field: Tracked<{ name: string; email: string; role: string }>,
  opts: RequireOpts,
) {
  if (field.status !== "answer") {
    requireTracked(issues, field, opts);
    return;
  }
  const name = field.value?.name?.trim() ?? "";
  const email = field.value?.email?.trim() ?? "";
  if (!name || !email) {
    push(issues, {
      code: "required",
      severity: "block",
      message: `${opts.label} needs a name and email, or mark it pending with an owner and a date.`,
      fieldKey: opts.key,
      step: opts.step,
      deferrableBy: opts.deferrableBy,
    });
    return;
  }
  if (!isEmail(email)) {
    push(issues, {
      code: "email",
      severity: "block",
      message: `${opts.label} needs a valid email.`,
      fieldKey: opts.key,
      step: opts.step,
      deferrableBy: opts.deferrableBy,
    });
  }
}

export function assess(snapshot: PortalSnapshot): Issue[] {
  const issues: Issue[] = [];
  const { intake, technical } = snapshot;
  const walks = walkthroughs(intake);
  const hasWalk = walks.length > 0;
  const hasQa = qaExperiences(intake).length > 0;
  const booking = bookingOn(intake);
  const leads = leadsOn(intake);

  requireTracked(issues, intake.welcome.acknowledged, {
    key: "welcome.acknowledged",
    label: "The tour acknowledgment",
    step: "welcome",
    required: true,
    naOk: false,
  });
  if (intake.welcome.acknowledged.status === "answer" && intake.welcome.acknowledged.value !== true) {
    push(issues, {
      code: "welcome",
      severity: "block",
      message: "Acknowledge how the guided tour behaves before submitting.",
      fieldKey: "welcome.acknowledged",
      step: "welcome",
    });
  }

  requireContact(issues, intake.contacts.main, {
    key: "contacts.main",
    label: "The main contact",
    step: "welcome",
    required: true,
    naOk: false,
  });
  if (!intake.contacts.technicalSameAsMain) {
    requireContact(issues, intake.contacts.technical, {
      key: "contacts.technical",
      label: "The technical contact",
      step: "welcome",
      required: true,
      naOk: false,
      deferrableBy: "technical",
    });
  }
  if (!intake.contacts.approverSameAsMain) {
    requireContact(issues, intake.contacts.approver, {
      key: "contacts.approver",
      label: "The final approver",
      step: "welcome",
      required: true,
      naOk: false,
      deferrableBy: "scope",
    });
  }

  if (intake.useCases.experiences.length === 0) {
    push(issues, {
      code: "use_cases",
      severity: "block",
      message: "Select at least one experience, or defer client choices.",
      fieldKey: "useCases",
      step: "use-cases",
      deferrableBy: "choices",
    });
  }
  for (const experience of intake.useCases.experiences) {
    requireTracked(issues, experience.title, {
      key: `useCases.${experience.id}.title`,
      label: "Each experience title",
      step: "use-cases",
      required: true,
      naOk: false,
      deferrableBy: "choices",
    });
    requireTracked(issues, experience.outcome, {
      key: `useCases.${experience.id}.outcome`,
      label: "Each experience outcome",
      step: "use-cases",
      required: true,
      naOk: false,
      deferrableBy: "choices",
    });
    requireTracked(issues, experience.type, {
      key: `useCases.${experience.id}.type`,
      label: "Each experience type",
      step: "use-cases",
      required: true,
      naOk: false,
      deferrableBy: "choices",
    });
  }

  if (hasWalk) {
    for (const item of intake.recordings.items) {
      const experience = walks.find((entry) => entry.id === item.experienceId);
      const title = experience?.title.value?.trim() || "A walkthrough";
      const hasLink = item.sourceKind.value !== "upload" && isHttpUrl(item.link.value ?? "");
      const hasUpload = item.sourceKind.value === "upload" && Boolean(item.uploadName.value?.trim() || item.assetKey);
      if (item.sourceKind.status === "pending" || item.link.status === "pending" || item.uploadName.status === "pending") {
        const pending = item.sourceKind.status === "pending" ? item.sourceKind : item.link.status === "pending" ? item.link : item.uploadName;
        requireTracked(issues, pending, {
          key: `recordings.${item.experienceId}.link`,
          label: `${title} recording`,
          step: "recordings",
          required: true,
          naOk: false,
          deferrableBy: "recordings",
        });
      } else if (item.link.status === "not_applicable" && item.uploadName.status === "not_applicable") {
        push(issues, {
          code: "na_not_allowed",
          severity: "block",
          message: `${title} still needs a recording while that walkthrough is in scope.`,
          fieldKey: `recordings.${item.experienceId}.link`,
          step: "recordings",
          deferrableBy: "recordings",
        });
      } else if (!hasLink && !hasUpload) {
        push(issues, {
          code: "recording_source",
          severity: "block",
          message: `${title} needs one playable link or an uploaded recording.`,
          fieldKey: `recordings.${item.experienceId}.link`,
          step: "recordings",
          deferrableBy: "recordings",
        });
      }
      requireTracked(issues, item.screens, {
        key: `recordings.${item.experienceId}.screens`,
        label: `${title} visitor-facing screens`,
        step: "recordings",
        required: true,
        naOk: false,
        deferrableBy: "recordings",
      });
      requireTracked(issues, item.clickPath, {
        key: `recordings.${item.experienceId}.clickPath`,
        label: `${title} click path`,
        step: "recordings",
        required: true,
        naOk: false,
        deferrableBy: "recordings",
      });
      requireTracked(issues, item.cta, {
        key: `recordings.${item.experienceId}.cta`,
        label: `${title} end CTA`,
        step: "recordings",
        required: true,
        naOk: false,
        deferrableBy: "recordings",
      });
      if (item.cta.status === "answer" && item.cta.value === "lead_form" && !leads) {
        push(issues, {
          code: "cta_leads",
          severity: "block",
          message: `${title} ends in a lead form, so lead collection has to be on.`,
          fieldKey: `recordings.${item.experienceId}.cta`,
          step: "recordings",
          deferrableBy: "recordings",
        });
      }
      if (item.cta.status === "answer" && item.cta.value === "booking" && !booking) {
        push(issues, {
          code: "cta_booking",
          severity: "block",
          message: `${title} ends in booking, so booking has to be turned on.`,
          fieldKey: `recordings.${item.experienceId}.cta`,
          step: "recordings",
          deferrableBy: "recordings",
        });
      }
      if (item.cta.status === "answer" && item.cta.value === "another_demo") {
        const target = item.ctaTargetExperienceId.value?.trim() ?? "";
        const targetIsWalk = walks.some((entry) => entry.id === target && entry.id !== item.experienceId);
        if (!targetIsWalk) {
          push(issues, {
            code: "cta_next_demo",
            severity: "block",
            message: `${title} uses a next-demo ending. Point it at another selected walkthrough.`,
            fieldKey: `recordings.${item.experienceId}.ctaTarget`,
            step: "recordings",
            deferrableBy: "recordings",
          });
        }
      }
      if (item.cta.status === "answer" && item.cta.value === "resource") {
        requireTracked(issues, item.ctaResourceUrl, {
          key: `recordings.${item.experienceId}.resource`,
          label: `${title} resource link`,
          step: "recordings",
          required: true,
          naOk: false,
          deferrableBy: "recordings",
        });
        if (item.ctaResourceUrl.status === "answer" && item.ctaResourceUrl.value && !isHttpUrl(item.ctaResourceUrl.value)) {
          push(issues, {
            code: "url",
            severity: "block",
            message: `${title} resource link needs to be an http(s) URL.`,
            fieldKey: `recordings.${item.experienceId}.resource`,
            step: "recordings",
            deferrableBy: "recordings",
          });
        }
      }
      const checklistDone = Object.values(item.checklist).every(Boolean);
      if (!checklistDone) {
        push(issues, {
          code: "checklist",
          severity: "warn",
          message: `${title} checklist is still open. It covers the start screen, each narrated click, intermediate screens, the final result, and the path to the next demo.`,
          fieldKey: `recordings.${item.experienceId}.link`,
          step: "recordings",
          deferrableBy: "recordings",
        });
      }
    }
  }

  for (const [key, label, field] of [
    ["restrictions.screens", "Screens to avoid", intake.restrictions.screens],
    ["restrictions.actions", "Actions to avoid", intake.restrictions.actions],
    ["restrictions.data", "Data to avoid", intake.restrictions.data],
    ["restrictions.topics", "Topics to avoid", intake.restrictions.topics],
  ] as const) {
    requireTracked(issues, field, {
      key,
      label,
      step: "restrictions",
      required: true,
      naOk: true,
      deferrableBy: "choices",
    });
  }
  requireTracked(issues, intake.restrictions.scope, {
    key: "restrictions.scope",
    label: "Where restrictions apply",
    step: "restrictions",
    required: true,
    naOk: false,
    deferrableBy: "choices",
  });
  if (
    intake.restrictions.scope.status === "answer" &&
    intake.restrictions.scope.value === "walkthrough"
  ) {
    const target = intake.restrictions.walkthroughId.value?.trim() ?? "";
    if (!walks.some((entry) => entry.id === target)) {
      push(issues, {
        code: "restriction_scope",
        severity: "block",
        message: "Name the walkthrough these restrictions apply to, or apply them to the whole agent.",
        fieldKey: "restrictions.walkthroughId",
        step: "restrictions",
        deferrableBy: "choices",
      });
    }
  }

  requireTracked(issues, intake.agent.welcomeCopy, {
    key: "agent.welcomeCopy",
    label: "The introduction message",
    step: "agent",
    required: true,
    naOk: false,
    deferrableBy: "choices",
  });
  requireTracked(issues, intake.agent.conversationStyle, {
    key: "agent.style",
    label: "Guided or open-ended conversation",
    step: "agent",
    required: true,
    naOk: false,
    deferrableBy: "choices",
  });
  requireTracked(issues, intake.agent.entry, {
    key: "agent.entry",
    label: "Gated or ungated entry",
    step: "agent",
    required: true,
    naOk: false,
    deferrableBy: "choices",
  });
  const gated = intake.agent.entry.status === "answer" && intake.agent.entry.value === "gated";
  if (gated) {
    if (!leads) {
      push(issues, {
        code: "gated_leads",
        severity: "block",
        message: "A gated experience needs a lead form.",
        fieldKey: "agent.entry",
        step: "agent",
        deferrableBy: "choices",
      });
    }
    requireTracked(issues, intake.agent.entryTrigger, {
      key: "agent.entryTrigger",
      label: "The gated entry trigger",
      step: "agent",
      required: true,
      naOk: false,
      deferrableBy: "choices",
    });
  }

  requireTracked(issues, intake.leads.collectLeads, {
    key: "leads.collect",
    label: "Whether to collect leads",
    step: "leads",
    required: true,
    naOk: false,
    deferrableBy: "choices",
  });
  if (leads) {
    const fields = intake.leads.requiredFields.value ?? [];
    if (intake.leads.requiredFields.status === "answer" && !fields.includes("work_email")) {
      push(issues, {
        code: "work_email",
        severity: "block",
        message: "Work email stays required when leads are collected. Name and company can stay optional.",
        fieldKey: "leads.fields",
        step: "leads",
        deferrableBy: "choices",
      });
    }
    requireTracked(issues, intake.leads.requiredFields, {
      key: "leads.fields",
      label: "Lead fields",
      step: "leads",
      required: true,
      naOk: false,
      deferrableBy: "choices",
    });
    requireTracked(issues, intake.leads.formTiming, {
      key: "leads.timing",
      label: "When the lead form appears",
      step: "leads",
      required: true,
      naOk: false,
      deferrableBy: "choices",
    });
  }
  requireTracked(issues, intake.leads.offerBooking, {
    key: "leads.booking",
    label: "Whether to offer booking",
    step: "leads",
    required: true,
    naOk: false,
    deferrableBy: "choices",
  });
  if (booking) {
    const explicit = intake.leads.bookingTriggers.status === "answer" ? intake.leads.bookingTriggers.value ?? [] : [];
    const inherited = inheritedBookingTriggers(intake);
    if (intake.leads.bookingTriggers.status === "pending") {
      requireTracked(issues, intake.leads.bookingTriggers, {
        key: "leads.triggers",
        label: "Booking triggers",
        step: "leads",
        required: true,
        naOk: false,
        deferrableBy: "choices",
      });
    } else if (explicit.length + inherited.length === 0) {
      push(issues, {
        code: "booking_trigger",
        severity: "block",
        message: "Booking needs at least one explicit trigger, or a walkthrough that ends in booking.",
        fieldKey: "leads.triggers",
        step: "leads",
        deferrableBy: "choices",
      });
    }
  }

  if (hasQa) {
    const approved = intake.knowledge.sources.some(
      (source) =>
        source.classification.status === "answer" &&
        source.classification.value === "visitor_answers" &&
        source.excerpt.status === "answer" &&
        Boolean(source.excerpt.value?.trim()),
    );
    if (!approved) {
      push(issues, {
        code: "qa_source",
        severity: "block",
        message: "A question-and-answer experience needs an approved visitor-answer source, with the wording the agent may say.",
        fieldKey: "knowledge",
        step: "knowledge",
        deferrableBy: "sources",
      });
    }
  }
  for (const source of intake.knowledge.sources) {
    const label = source.label.value?.trim() || "A knowledge source";
    requireTracked(issues, source.classification, {
      key: `knowledge.${source.id}.classification`,
      label: `${label} classification`,
      step: "knowledge",
      required: true,
      naOk: false,
      deferrableBy: "sources",
    });
    const needsExcerpt =
      source.classification.status === "answer" &&
      (source.classification.value === "visitor_answers" || source.classification.value === "approved_excerpt");
    if (needsExcerpt) {
      requireTracked(issues, source.excerpt, {
        key: `knowledge.${source.id}.excerpt`,
        label: `${label} visitor-safe excerpt`,
        step: "knowledge",
        required: true,
        naOk: false,
        deferrableBy: "sources",
      });
    }
    if (source.conflict) {
      push(issues, {
        code: "source_conflict",
        severity: "block",
        message: source.conflict.message || `${label} has a conflict to resolve.`,
        fieldKey: `knowledge.${source.id}.excerpt`,
        step: "knowledge",
        deferrableBy: "sources",
      });
    }
  }

  const baseline = intake.first30.establishBaseline.status === "answer" && intake.first30.establishBaseline.value === true;
  if (!baseline) {
    requireTracked(issues, intake.first30.primaryOutcome, {
      key: "first30.outcome",
      label: "The primary outcome",
      step: "first-30",
      required: true,
      naOk: false,
      deferrableBy: "choices",
    });
    requireTracked(issues, intake.first30.target, {
      key: "first30.target",
      label: "The target",
      step: "first-30",
      required: true,
      naOk: false,
      deferrableBy: "choices",
    });
  }
  if (intake.first30.metric.status === "answer" && intake.first30.metric.value === "captured_leads" && !leads) {
    push(issues, {
      code: "metric_leads",
      severity: "warn",
      message: "Captured leads can be attributed only when lead collection is on.",
      fieldKey: "first30.metric",
      step: "first-30",
    });
  }
  if (intake.first30.metric.status === "answer" && intake.first30.metric.value === "booked_meetings" && !booking) {
    push(issues, {
      code: "metric_booking",
      severity: "warn",
      message: "Booked meetings can be attributed only when booking is on.",
      fieldKey: "first30.metric",
      step: "first-30",
    });
  }

  requireTracked(issues, technical.productAccess.sandboxUrl, {
    key: "technical.sandboxUrl",
    label: "The sandbox URL",
    step: "review",
    required: true,
    naOk: false,
    deferrableBy: "technical",
  });
  if (
    technical.productAccess.sandboxUrl.status === "answer" &&
    technical.productAccess.sandboxUrl.value &&
    !isHttpUrl(technical.productAccess.sandboxUrl.value)
  ) {
    push(issues, {
      code: "url",
      severity: "block",
      message: "The sandbox URL needs to be an http(s) URL.",
      fieldKey: "technical.sandboxUrl",
      step: "review",
      deferrableBy: "technical",
    });
  }
  requireTracked(issues, technical.productAccess.loginMethod, {
    key: "technical.loginMethod",
    label: "The login method",
    step: "review",
    required: true,
    naOk: false,
    deferrableBy: "technical",
  });
  requireTracked(issues, technical.productAccess.accessOwner, {
    key: "technical.accessOwner",
    label: "The access owner",
    step: "review",
    required: true,
    naOk: false,
    deferrableBy: "technical",
  });
  const realData = technical.productAccess.realCustomerData.status === "answer" && technical.productAccess.realCustomerData.value === true;
  requireTracked(issues, technical.productAccess.visitorSafePath, {
    key: "technical.visitorSafePath",
    label: "The visitor-safe path",
    step: "review",
    required: realData,
    naOk: !realData,
    deferrableBy: "technical",
  });
  if (realData) {
    const sandbox = snapshot.checks.find((check) => check.key === "sandbox_access");
    if (!sandbox || (sandbox.status !== "passed" && sandbox.status !== "not_applicable")) {
      push(issues, {
        code: "visitor_safe_unverified",
        severity: "block",
        message: "Real customer data is present. The visitor-safe path has to be verified with the sandbox access check.",
        fieldKey: "technical.visitorSafePath",
        step: "review",
        deferrableBy: "technical",
      });
    }
  }
  requireTracked(issues, technical.productAccess.resetSchedule, {
    key: "technical.reset",
    label: "The reset schedule",
    step: "review",
    required: true,
    naOk: false,
    deferrableBy: "technical",
  });
  requireTracked(issues, technical.productAccess.restoreStartingState, {
    key: "technical.restore",
    label: "How to restore the recording's starting state",
    step: "review",
    required: hasWalk,
    naOk: !hasWalk,
    deferrableBy: "technical",
  });

  requireTracked(issues, technical.booking.calendarLink, {
    key: "technical.calendar",
    label: "The visitor calendar link",
    step: "review",
    required: booking,
    naOk: !booking,
    deferrableBy: "technical",
  });
  if (booking && technical.booking.calendarLink.status === "answer" && technical.booking.calendarLink.value && !isHttpUrl(technical.booking.calendarLink.value)) {
    push(issues, {
      code: "url",
      severity: "block",
      message: "The calendar link needs to be one visitor-accessible http(s) URL.",
      fieldKey: "technical.calendar",
      step: "review",
      deferrableBy: "technical",
    });
  }

  const noCrm = technical.crm.destination.status === "not_applicable";
  const noAlerts = technical.crm.alertChannel.status === "not_applicable";
  requireTracked(issues, technical.crm.destination, {
    key: "technical.crm",
    label: "The CRM destination",
    step: "review",
    required: true,
    naOk: true,
    deferrableBy: "technical",
  });
  requireTracked(issues, technical.crm.fieldMapping, {
    key: "technical.mapping",
    label: "The CRM field mapping",
    step: "review",
    required: !noCrm,
    naOk: noCrm,
    deferrableBy: "technical",
  });
  requireTracked(issues, technical.crm.alertChannel, {
    key: "technical.alerts",
    label: "The alert channel",
    step: "review",
    required: true,
    naOk: true,
    deferrableBy: "technical",
  });
  requireTracked(issues, technical.crm.connectionOwner, {
    key: "technical.connectionOwner",
    label: "The connection owner",
    step: "review",
    required: !noCrm || !noAlerts,
    naOk: noCrm && noAlerts,
    deferrableBy: "technical",
  });

  if (
    technical.installation.stagingUrl.status === "answer" &&
    technical.installation.stagingUrl.value &&
    !isHttpUrl(technical.installation.stagingUrl.value)
  ) {
    push(issues, {
      code: "url",
      severity: "block",
      message: "The staging URL needs to be an http(s) URL.",
      fieldKey: "technical.staging",
      step: "review",
      deferrableBy: "technical",
    });
  }

  const sandboxProvided = Boolean(technical.productAccess.sandboxUrl.value?.trim());
  const sandboxCheck = snapshot.checks.find((check) => check.key === "sandbox_access");
  if (sandboxProvided && sandboxCheck && sandboxCheck.status !== "passed" && sandboxCheck.status !== "not_applicable") {
    push(issues, {
      code: "link_unverified",
      severity: "warn",
      message: "The sandbox link is provided. Access is not verified yet. That check is manual.",
      fieldKey: "technical.sandboxUrl",
      step: "review",
    });
  }

  for (const task of snapshot.tasks) {
    if (!task.key.startsWith("correction:")) continue;
    if (task.status === "open" || task.status === "in_progress" || task.status === "blocked") {
      push(issues, {
        code: "open_correction",
        severity: "block",
        message: "A correction is still open.",
        fieldKey: task.fieldKey || undefined,
        step: "review",
        deferrableBy: task.key,
      });
    }
  }

  return issues;
}

export function scopeBlockers(snapshot: PortalSnapshot): Issue[] {
  return assess(snapshot).filter((issue) => issue.severity === "block" && !isTaskCleared(snapshot, issue.deferrableBy));
}

function checkBlocks(snapshot: PortalSnapshot, keys: string[], messageFor: (key: string) => string): Issue[] {
  const issues: Issue[] = [];
  for (const key of keys) {
    const status = snapshot.checks.find((check) => check.key === key)?.status ?? "unverified";
    if (status === "passed" || status === "not_applicable") continue;
    issues.push({
      code: `check_${key}`,
      severity: "block",
      message: messageFor(key),
      fieldKey: key,
    });
  }
  return issues;
}

export function applicableReviewerChecks(snapshot: PortalSnapshot): string[] {
  const keys: string[] = [];
  const recordingsCleared = isTaskCleared(snapshot, "recordings") || walkthroughs(snapshot.intake).length === 0;
  if (!recordingsCleared) {
    keys.push("recording_playback", "reproducible_clicks");
  }
  if (!isTaskCleared(snapshot, "technical")) keys.push("sandbox_access");
  if (!isTaskCleared(snapshot, "choices")) keys.push("restricted_content");
  return keys;
}

export function applicableReleaseChecks(snapshot: PortalSnapshot): string[] {
  const keys: string[] = [];
  if (!isTaskCleared(snapshot, "installation")) keys.push("installation");
  if (walkthroughs(snapshot.intake).length > 0 && !isTaskCleared(snapshot, "recordings")) keys.push("demo");
  if (bookingOn(snapshot.intake)) keys.push("booking");
  if (leadsOn(snapshot.intake)) keys.push("lead_delivery");
  return keys;
}

const CHECK_MESSAGES: Record<string, string> = {
  recording_playback: "Verify recording playback. This is a manual check.",
  reproducible_clicks: "Verify the click path can be repeated. This is a manual check.",
  sandbox_access: "Verify sandbox access. A provided link is not the same as verified access.",
  restricted_content: "Verify restricted screens, actions, data, and topics stay out of the agent.",
  installation: "Verify installation before release.",
  demo: "Verify the demo on staging before release.",
  booking: "Verify the visitor calendar link before release.",
  lead_delivery: "Verify lead delivery before release.",
};

export function canSubmit(snapshot: PortalSnapshot): { ok: boolean; blockers: Issue[]; outstanding: Issue[] } {
  const outstanding = scopeBlockers(snapshot);
  const blockers = outstanding.filter((issue) => issue.fieldKey === "welcome.acknowledged");
  return { ok: blockers.length === 0, blockers, outstanding };
}

export function canApproveScope(snapshot: PortalSnapshot): { ok: boolean; blockers: Issue[] } {
  const blockers = [
    ...scopeBlockers(snapshot),
    ...checkBlocks(snapshot, applicableReviewerChecks(snapshot), (key) => CHECK_MESSAGES[key] ?? key),
  ];
  return { ok: blockers.length === 0, blockers };
}

export function releaseBlockers(snapshot: PortalSnapshot): Issue[] {
  return checkBlocks(snapshot, applicableReleaseChecks(snapshot), (key) => CHECK_MESSAGES[key] ?? key);
}

export function clientOutstanding(snapshot: PortalSnapshot): Issue[] {
  return scopeBlockers(snapshot);
}

const CLIENT_PROGRESS_KEYS = ["choices", "sources", "recordings", "technical"] as const;
export type ClientProgressKey = (typeof CLIENT_PROGRESS_KEYS)[number];

/** Derive choices/sources/recordings/technical task status from what the client has filled. */
export function suggestedClientTaskStatus(
  snapshot: PortalSnapshot,
  key: ClientProgressKey,
): "open" | "in_progress" | "done" | "not_applicable" {
  const task = snapshot.tasks.find((item) => item.key === key);
  if (task && !task.applicable) return "not_applicable";
  if (key === "recordings" && walkthroughs(snapshot.intake).length === 0) return "not_applicable";
  const blocked = assess(snapshot).some((issue) => issue.severity === "block" && issue.deferrableBy === key);
  if (!blocked) return "done";
  if (task?.status === "in_progress" || task?.status === "done") return "in_progress";
  return sectionStarted(snapshot, key) ? "in_progress" : "open";
}

function sectionStarted(snapshot: PortalSnapshot, key: ClientProgressKey): boolean {
  const intake = snapshot.intake;
  const technical = snapshot.technical;
  if (key === "choices") {
    return (
      intake.useCases.experiences.some((item) => Boolean(item.title.value?.trim() || item.outcome.value?.trim())) ||
      Boolean(intake.restrictions.screens.value?.trim()) ||
      Boolean(intake.agent.avatarSampleId.value?.trim()) ||
      Boolean(intake.first30.primaryOutcome.value?.trim())
    );
  }
  if (key === "sources") {
    return intake.knowledge.sources.some(
      (source) =>
        (source.classification.value === "visitor_answers" && Boolean(source.excerpt.value?.trim())) ||
        (source.classification.value === "approved_excerpt" && Boolean(source.excerpt.value?.trim())),
    );
  }
  if (key === "recordings") {
    return intake.recordings.items.some(
      (item) => Boolean(item.link.value?.trim()) || Boolean(item.uploadName.value?.trim()) || Boolean(item.clickPath.value?.trim()),
    );
  }
  return Boolean(
    technical.productAccess.sandboxUrl.value?.trim() ||
      technical.productAccess.loginMethod.value?.trim() ||
      technical.installation.pageRules.value?.trim(),
  );
}

export function syncClientProgressTasks<T extends { key: string; status: string; applicable: boolean }>(
  snapshot: PortalSnapshot,
  tasks: T[],
): T[] {
  return tasks.map((task) => {
    if (!(CLIENT_PROGRESS_KEYS as readonly string[]).includes(task.key)) return task;
    if (task.status === "deferred") return task;
    const next = suggestedClientTaskStatus(snapshot, task.key as ClientProgressKey);
    if (next === "not_applicable") {
      return { ...task, applicable: false, status: "not_applicable" };
    }
    return { ...task, applicable: true, status: next };
  });
}
