import { addCalendarDays, todayIso } from "./dates";
import { prisma } from "./db";
import { answered, textField, type IntakeDocument } from "./domain";
import { createLaunch, readIntake, saveIntakeDocument } from "./client-service";

export async function createSampleClient() {
  const existing = await prisma.client.findFirst({ where: { companyName: "Marlow & Pine" } });
  if (existing) return existing.id;
  const start = todayIso();
  const client = await createLaunch({
    companyName: "Marlow & Pine",
    website: "https://marlowandpine.example",
    mainContactName: "Elena Voss",
    mainContactEmail: "elena@marlowandpine.example",
    mainContactRole: "Head of ecommerce",
    technicalContactName: "Mina Cho",
    technicalContactEmail: "mina@marlowandpine.example",
    approverName: "Chris Adel",
    approverEmail: "chris@marlowandpine.example",
    interactOwner: "Avery Lin",
    intakeStartDate: start,
    provisionalGoLive: addCalendarDays(start, 28),
  });

  const intake = readIntake(client);
  fillSample(intake);
  await saveIntakeDocument(client.id, intake);
  await prisma.task.update({
    where: { clientId_key: { clientId: client.id, key: "choices" } },
    data: { status: "in_progress" },
  });
  return client.id;
}

function fillSample(intake: IntakeDocument) {
  intake.welcome.acknowledged = answered(true);
  intake.contacts.technical.value = { name: "Mina Cho", email: "mina@marlowandpine.example", role: "Engineering" };
  intake.contacts.approver.value = { name: "Chris Adel", email: "chris@marlowandpine.example", role: "Managing director" };
  intake.useCases.experiences = [
    {
      id: "exp_find",
      title: textField("Find the right product"),
      outcome: textField("The visitor leaves with one recommended jacket and the reason it fits."),
      type: answered("qa"),
      rank: 1,
      custom: false,
    },
    {
      id: "exp_order",
      title: textField("See how ordering works"),
      outcome: textField("The visitor watches the path from a product page to confirmation."),
      type: answered("walkthrough"),
      rank: 2,
      custom: false,
    },
  ];
  intake.restrictions.screens = textField("Wholesale portal, draft lookbooks");
  intake.restrictions.actions = textField("Do not apply discount codes or change an order");
  intake.restrictions.data = textField("No customer orders, addresses, or payment details");
  intake.restrictions.topics = textField("Supplier contracts and unreleased materials");
  intake.restrictions.scope = answered("agent");
  intake.agent.channels = answered(["chat", "voice"]);
  intake.agent.avatarSampleId = textField("sample-a");
  intake.agent.voiceSampleId = textField("voice-a");
  intake.agent.welcomeCopy = textField("Hello, I can help you find a Marlow & Pine piece. Ask a question, or start with how ordering works.");
  intake.agent.conversationStyle = answered("guided");
  intake.agent.entry = answered("ungated");
  intake.leads.collectLeads = answered(true);
  intake.leads.requiredFields = answered(["work_email"]);
  intake.leads.formTiming = textField("When a visitor asks about pricing, or before a booking.");
  intake.leads.offerBooking = answered(true);
  intake.leads.bookingTriggers = answered(["after_completed_tour"]);
  const home = intake.knowledge.sources.find((source) => source.id === "src_home");
  if (home) {
    home.classification = answered("visitor_answers");
    home.excerpt = textField("Marlow & Pine makes weatherproof outerwear. The agent may describe materials that are already on the public product page.");
    home.conflict = {
      message: "The homepage describes worldwide shipping. The wholesale note says EU stockists only. Which version may the agent say to visitors?",
      againstSourceId: "src_help",
    };
  }
  const help = intake.knowledge.sources.find((source) => source.id === "src_help");
  if (help) {
    help.label = textField("Wholesale note");
    help.classification = answered("internal_reference");
    help.excerpt = textField("");
  }
  intake.first30.establishBaseline = answered(false);
  intake.first30.primaryOutcome = textField("Learn which guided tours visitors finish.");
  intake.first30.target = textField("A baseline for completed tours, with no public target yet.");
  intake.first30.metric = answered("completed_tours");
}
