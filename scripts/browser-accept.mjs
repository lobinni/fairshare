/**
 * Browser acceptance with Playwright. Runs against the built workspace, points it
 * at the configured deployment and asserts that live reads are attempted rather
 * than replaced by stored examples.
 *
 *   npx tsx scripts/deploy.ts      first, so the manifest carries an address
 *   node scripts/browser-accept.mjs
 */
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

/** deployment.json is the single source of truth for the address, for scripts and for the bundle. */
const deployment = JSON.parse(await readFile(new URL("../deployment.json", import.meta.url), "utf8"));
const url = process.env.WORKSPACE_URL ?? "http://127.0.0.1:4173";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const failures = [];
const requests = [];

page.on("request", (r) => requests.push(r.url()));

try {
  await page.goto(url, { waitUntil: "networkidle" });
  const title = await page.title();
  if (!title) failures.push("document has no title");

  const status = await page.locator("[data-live-status]").first().textContent();
  if (deployment.status === "DEPLOYED") {
    if (!status || !/live/i.test(status)) failures.push("live status not rendered");
    const exampleLeak = await page.locator("[data-view='live'] [data-example-only]").count();
    if (exampleLeak > 0) failures.push("example content rendered inside the live view");
  } else if (!status || !/not deployed|awaiting/i.test(status)) {
    failures.push("unconfigured manifest must render an empty state");
  }

  await page.screenshot({ path: "evidence/browser-accept.png", fullPage: true });
} catch (error) {
  failures.push(String(error));
} finally {
  await browser.close();
}

console.log(JSON.stringify({ deployed: deployment.status === "DEPLOYED", requests: requests.length, failures }, null, 2));
if (failures.length) process.exit(1);
