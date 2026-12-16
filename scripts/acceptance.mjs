import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const email = process.env.ADMIN_EMAIL ?? "admin@example.com";
const password = process.env.ADMIN_PASSWORD ?? "acceptance-password";
const shots = path.resolve("docs/screenshots");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(shots, name), fullPage: true });
}

async function saved(page) {
  const status = page.locator('[data-testid="save-status"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="save-status"]')?.getAttribute("data-state") === "saving", null, { timeout: 4000 }).catch(() => undefined);
  await page.waitForFunction(() => document.querySelector('[data-testid="save-status"]')?.getAttribute("data-state") === "saved", null, { timeout: 15000 });
  await status.waitFor();
}

async function fillSaved(page, selector, value) {
  await page.locator(selector).fill(value);
  await saved(page);
}

async function leave(page, locator) {
  const before = page.url();
  await locator.click();
  await page.waitForFunction((previous) => window.location.href !== previous, before);
}

async function reveal(page, testId) {
  const details = page.locator("details").filter({ has: page.getByTestId(testId) });
  if ((await details.getAttribute("open")) === null) await details.locator("summary").first().click();
}

async function saveCheck(page, key, label) {
  await reveal(page, `check-${key}`);
  const form = page.getByTestId(`check-${key}`).locator("xpath=ancestor::form");
  await form.locator("select").selectOption("passed");
  await leave(page, form.getByRole("button", { name: "Save check" }));
  await page.getByText(`${label} saved.`).waitFor();
}

const browser = await chromium.launch();
const admin = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await admin.newPage();
page.setDefaultTimeout(20000);

await mkdir(shots, { recursive: true });

const anonProbe = await browser.newContext();
const adminProbe = await anonProbe.request.get(`${base}/admin`, { maxRedirects: 0 });
assert([301, 302, 303, 307, 308].includes(adminProbe.status()), `Admin without a cookie should redirect, got ${adminProbe.status()}`);
assert(String(adminProbe.headers().location ?? "").includes("/admin/login"), "Admin redirect should land on the login page");

await page.goto(`${base}/admin/login`);
if (await page.getByTestId("setup-email").count()) {
  await page.getByTestId("setup-name").fill("Acceptance Admin");
  await page.getByTestId("setup-email").fill(email);
  await page.getByTestId("setup-password").fill(password);
  await page.getByTestId("setup-submit").click();
} else {
  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("login-password").fill(password);
  await page.getByTestId("login-submit").click();
}
await page.waitForURL(/\/admin(?:\?|$)/);
await page.getByText("Marlow & Pine").waitFor();
await shot(page, "01-admin-dashboard.png");

await page.getByTestId("new-client").click();
await page.waitForURL(/\/admin\/clients\/new/);
await shot(page, "02-new-client.png");
await page.getByTestId("company-name").fill("Northline Ceramics");
await page.getByTestId("website").fill("https://northline.example");
await page.getByTestId("main-contact-name").fill("Jonah Hale");
await page.getByTestId("main-contact-email").fill("jonah@northline.example");
await page.getByTestId("interact-owner").fill("Avery Lin");
await page.getByTestId("create-client").click();
await page.waitForURL(/\/admin\/clients\//);
await page.getByRole("heading", { name: "Northline Ceramics" }).waitFor();
await page.getByTestId("client-link").waitFor();
await shot(page, "03-client-admin-share.png");

const clientLink = await page.getByTestId("client-link").inputValue();
const share = page.getByTestId("share-links");
const previewLink = await share.getAttribute("data-preview-link");
const technicalLink = await share.getAttribute("data-technical-link");
assert(clientLink.includes("/c/"), clientLink);
assert(previewLink.includes("/p/"), previewLink);
assert(technicalLink.includes("/t/"), technicalLink);
assert(new Set([clientLink, previewLink, technicalLink]).size === 3, "The three links must be different");

const client = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
const clientPage = await client.newPage();
clientPage.setDefaultTimeout(20000);
await clientPage.goto(clientLink);
await clientPage.getByTestId("company-name").waitFor();
assert((await clientPage.getByTestId("company-name").innerText()).includes("Northline Ceramics"), "Client link should show the new company");
assert(!(await clientPage.content()).includes("Marlow & Pine"), "Client link leaked another company");
await clientPage.getByTestId("ack-welcome").check();
await saved(clientPage);
await clientPage.getByTestId("technical-same").check();
await saved(clientPage);
await clientPage.getByTestId("approver-same").check();
await saved(clientPage);
await clientPage.getByTestId("step-use-cases").click();
await clientPage.getByTestId("add-walkthrough").click();
await fillSaved(clientPage, '[data-testid="walkthrough-title-0"]', "Show the glaze library");
await fillSaved(clientPage, 'textarea[placeholder="Start on the product page. Open pricing. Confirm the plan."]', "Start on the glaze library. Open a glaze. Confirm it fits a dinner set.");
await clientPage.getByTestId("step-restrictions").click();
await fillSaved(clientPage, '[data-testid="restriction-screens"]', "Do not mention kiln temperatures.");
await clientPage.locator('[data-testid="restriction-topics"]').fill("password: hunter2");
await clientPage.waitForFunction(() => document.querySelector('[data-testid="save-status"]')?.getAttribute("data-state") === "retry");
assert((await clientPage.locator("text=does not collect passwords").count()) > 0, "Secret save should be blocked with a warning");
await fillSaved(clientPage, '[data-testid="restriction-topics"]', "None");
await fillSaved(clientPage, '[data-testid="restriction-actions"]', "None");
await fillSaved(clientPage, '[data-testid="restriction-data"]', "None");
await clientPage.getByTestId("step-agent").click();
await clientPage.getByRole("button", { name: "Guided" }).click();
await saved(clientPage);
await clientPage.getByTestId("step-leads").click();
await clientPage.getByTestId("booking-trigger-explicit_demo_intent").check();
await saved(clientPage);
await clientPage.getByTestId("step-knowledge").click();
await fillSaved(clientPage, '[data-testid="source-0-excerpt"]', "Northline fires stoneware in small batches.");
await clientPage.getByTestId("step-first-30").click();
await clientPage.getByTestId("baseline").click();
await saved(clientPage);
await clientPage.getByTestId("step-review").click();
await clientPage.getByTestId("submit-review").click();
await clientPage.getByText("Submitted.").waitFor();
await shot(clientPage, "04-client-intake.png");
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
const mobilePage = await mobile.newPage();
await mobilePage.goto(clientLink);
await mobilePage.getByTestId("company-name").waitFor();
await shot(mobilePage, "07-intake-mobile.png");
await mobile.close();

await clientPage.reload();
await clientPage.getByTestId("step-restrictions").click();
const restrictions = await clientPage.locator('[data-testid="restriction-screens"]').inputValue();
assert(restrictions.includes("kiln temperatures"), "Autosave did not persist the restriction");
assert(!(await clientPage.content()).includes("hunter2"), "A blocked secret was stored");

const preview = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
const previewPage = await preview.newPage();
previewPage.setDefaultTimeout(20000);
await previewPage.goto(previewLink);
await previewPage.getByTestId("preview-banner").waitFor();
const previewHtml = await previewPage.content();
assert(previewHtml.includes("Northline Ceramics"), "Preview should name the same company");
assert(previewHtml.includes("kiln temperatures"), "Preview should show the saved answer");
assert(!previewHtml.includes("Marlow & Pine"), "Preview leaked another client");
assert(!previewHtml.includes('href="/admin'), "Preview linked to the admin dashboard");
assert(!previewHtml.includes("hunter2"), "Preview showed a blocked secret");
await shot(previewPage, "05-admin-preview.png");

const previewToken = new URL(previewLink).pathname.split("/").pop();
const wrongWrite = await preview.request.post(`${base}/api/public/intake/${previewToken}`, {
  data: { version: 1 },
  headers: { "content-type": "application/json" },
});
assert(wrongWrite.status() === 404, `Preview token must not write intake, got ${wrongWrite.status()}`);
const dashboardFromPreview = await preview.request.get(`${base}/admin`, { maxRedirects: 0 });
assert([301, 302, 303, 307, 308].includes(dashboardFromPreview.status()), "Preview session reached the dashboard");

await page.goto(`${page.url().split("?")[0]}?tab=intake&part=rules`);
const correction = page.getByTestId("correct-restrictions.screens");
await correction.locator("summary").click();
await correction.locator("textarea").fill("Please confirm the kiln line is final.");
await correction.locator("button").click();
await page.getByText("Correction created").waitFor();

const clientAgain = await browser.newContext();
const taskPage = await clientAgain.newPage();
await taskPage.goto(clientLink);
await taskPage.getByText("Correction:").waitFor();
const taskText = await taskPage.locator("body").innerText();
assert(taskText.includes("Correction"), "Client view should show the correction");
assert(taskText.includes("Jonah Hale"), "Client view should name the task owner");
assert(/\d{2}\/\d{2}\/\d{2}/.test(taskText), "Client view should show a due date as dd/mm/yy");

const technical = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
const technicalPage = await technical.newPage();
technicalPage.setDefaultTimeout(20000);
await technicalPage.goto(technicalLink);
await technicalPage.getByTestId("company-name").waitFor();
assert((await technicalPage.getByTestId("company-name").innerText()).includes("Northline Ceramics"), "Technical link opened the wrong company");
await fillSaved(technicalPage, '[data-testid="tech-sandbox"]', "https://sandbox.northline.example");
await fillSaved(technicalPage, '[data-testid="tech-login"]', "SSO. Access is granted by Jonah Hale out of band.");
await fillSaved(technicalPage, '[data-testid="tech-access-owner"]', "Jonah Hale");
await fillSaved(technicalPage, '[data-testid="tech-reset"]', "Reset nightly");
await fillSaved(technicalPage, '[data-testid="tech-restore"]', "Reload the sample catalog");
await fillSaved(technicalPage, '[data-testid="tech-calendar"]', "https://cal.northline.example/demo");
await technicalPage.getByTestId("tech-no-crm").check();
await saved(technicalPage);
await technicalPage.getByTestId("tech-no-alerts").check();
await saved(technicalPage);
await shot(technicalPage, "06-technical-handoff.png");

await page.goto(`${page.url().split("?")[0]}?tab=tasks`);
const correctionCard = page.locator("article", { hasText: "Correction:" });
await page.locator("details").filter({ has: correctionCard }).locator("summary").click();
await correctionCard.getByRole("button", { name: "Edit" }).click();
await correctionCard.locator('select[name="status"]').selectOption("done");
await correctionCard.getByRole("button", { name: "Save task" }).click();
await page.getByText("Task updated").waitFor();

await page.goto(`${page.url().split("?")[0]}?tab=approvals`);
await saveCheck(page, "sandbox_access", "Sandbox access");
await saveCheck(page, "restricted_content", "Restricted content");
await reveal(page, "approve-scope");
await leave(page, page.getByTestId("approve-scope"));
await page.getByText("Scope approved. The approver").waitFor();
assert((await page.getByTestId("scope-status").innerText()).includes("Jonah Hale"), "Approved scope should record the approver");

await reveal(page, "ready-launch");
await leave(page, page.getByTestId("ready-launch"));
await page.getByText("Mark the launch approved for build").waitFor();
await reveal(page, "mark-build");
await leave(page, page.getByTestId("mark-build"));
await page.getByText("Marked approved for build").waitFor();
await reveal(page, "ready-launch");
await leave(page, page.getByTestId("ready-launch"));
await page.getByText("Verify installation before release.").first().waitFor();
await saveCheck(page, "installation", "Installation");
await saveCheck(page, "lead_delivery", "Lead delivery");
await reveal(page, "ready-launch");
await leave(page, page.getByTestId("ready-launch"));
await page.getByText("Marked ready to launch after the release checks.").waitFor();

await page.goto(`${base}/admin/clients/new`);
await page.getByTestId("company-name").fill("Harbor Glass");
await page.getByTestId("website").fill("https://harborglass.example");
await page.getByTestId("main-contact-name").fill("Noor Ellis");
await page.getByTestId("main-contact-email").fill("noor@harborglass.example");
await page.getByTestId("interact-owner").fill("Avery Lin");
await page.getByTestId("create-client").click();
await page.getByRole("heading", { name: "Harbor Glass" }).waitFor();
const harborClient = await page.getByTestId("client-link").inputValue();
const harborPreview = await page.getByTestId("preview-link").inputValue();
assert(harborClient !== clientLink, "Second client reused the intake link");
assert(harborPreview !== previewLink, "Second client reused the preview link");

const isolated = await browser.newContext();
const isolatedPage = await isolated.newPage();
await isolatedPage.goto(previewLink);
const isolatedHtml = await isolatedPage.content();
assert(isolatedHtml.includes("Northline Ceramics"), "Original preview lost its company");
assert(!isolatedHtml.includes("Harbor Glass"), "Northline preview shows Harbor Glass");
assert(!isolatedHtml.includes('href="/admin'), "Preview gained a dashboard link");
await isolatedPage.goto(harborPreview);
const harborHtml = await isolatedPage.content();
assert(harborHtml.includes("Harbor Glass"), "Harbor preview did not open Harbor Glass");
assert(!harborHtml.includes("kiln temperatures"), "Harbor preview shows Northline's answer");
await isolatedPage.goto(harborClient);
assert((await isolatedPage.getByTestId("company-name").innerText()).includes("Harbor Glass"), "Harbor client link is wrong");
assert(!(await isolatedPage.content()).includes("Northline"), "Harbor client link shows Northline");

await browser.close();
console.log("Acceptance passed");
console.log({ clientLink, previewLink, technicalLink, harborClient, harborPreview });
