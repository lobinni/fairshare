/**
 * Render tests. They run the real React tree in Node and assert on the markup,
 * so a broken component or a wrong roster fails the suite without a browser.
 *
 *   npx tsx --test tests/ssr.test.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { WalletProvider } from "../src/lib/wallet.js";
import { Marketing } from "../src/App.js";
import { LiveCatalog } from "../src/components/live/LiveCatalog.js";
import { NewBook } from "../src/components/live/NewBook.js";
import { LiveTransaction } from "../src/components/live/LiveTransaction.js";
import { demoBookLabel } from "../src/lib/demo.js";
import { preparedDraft, finalizeDraft } from "../src/lib/storage.js";
import { PreparedBook } from "../src/components/PreparedBook.js";
import { Workspace } from "../src/components/Workspace.js";
import { DEMO, demoBookId, demoMembers, isDemoMember } from "../src/lib/demo.js";

const render = (node: React.ReactNode) =>
  renderToStaticMarkup(createElement(WalletProvider, null, createElement(MemoryRouter, null, node)));

/** Renders inside a router with explicit entries, for pages that read search params. */
const renderAt = (entries: string[], node: React.ReactNode) =>
  renderToStaticMarkup(
    createElement(WalletProvider, null, createElement(MemoryRouter, { initialEntries: entries }, node)),
  );

/** Visible text only: attributes (tooltips, hrefs) are stripped first. */
function visibleText(html: string): string {
  return html
    .replace(/\s[a-z-]+="[^"]*"/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}

const DEFAULT_ROSTER = [
  "0xc782a9C1Ee1cFdc7D26AAa3c0649Cd6827fd6246",
  "0x0794F5b0Bd86B5631DC839d06E8121d6256e3abE",
  "0x62830DB71D59e23Adfc470FD196Ce7252B57652f",
];

test("the prepared roster is exactly the three default wallets", () => {
  assert.deepEqual(
    demoMembers().map((m) => m.address),
    DEFAULT_ROSTER,
  );
  assert.equal(DEMO.owner, DEFAULT_ROSTER[0]);
  assert.equal(demoBookId(), `${DEFAULT_ROSTER[0].toLowerCase()}:spring-exhibition`);
});

test("roster membership is decided by the lowercase address", () => {
  assert.equal(isDemoMember(DEFAULT_ROSTER[1]), true);
  assert.equal(isDemoMember(DEFAULT_ROSTER[1].toUpperCase().replace("0X", "0x")), true);
  assert.equal(isDemoMember("0x" + "0".repeat(40)), false);
  assert.equal(isDemoMember(null), false);
});

test("the prepared preview is complete and balances", () => {
  const preview = DEMO.preview;
  assert.equal(preview.status, "READY");
  assert.equal(preview.method, "SHAPLEY");
  assert.equal(preview.denominator, 6);
  assert.ok(preview.charges?.length === 3);
  assert.equal(preview.charges?.reduce((a, b) => a + b, 0), preview.costs?.[preview.costs.length - 1]);
  assert.equal(preview.numerators?.reduce((a, b) => a + b, 0), 42000 * 6);
  assert.equal(DEMO.accepted.rows.length, 7);
  assert.equal(new Set(DEMO.accepted.rows.map((r) => r.mask)).size, 7);
});

test("every prepared price is grounded in the prepared quotation", () => {
  for (const row of DEMO.accepted.rows) {
    assert.equal(row.status, "KNOWN");
    assert.ok(row.quote.length >= 8, `quote too short for mask ${row.mask}`);
    assert.ok(
      DEMO.specification.quotation.includes(row.quote),
      `mask ${row.mask} quote is not a literal excerpt`,
    );
  }
});

test("the overview renders the prepared book, its roster and its identifier", () => {
  const html = render(createElement(PreparedBook));
  assert.match(html, /Prepared book/);
  assert.match(html, /Spring exhibition shared print run/);
  assert.match(html, /spring-exhibition/);
  assert.match(html, /Not yet sealed on this deployment/);
  for (const name of ["Organiser", "Studio", "Venue"]) {
    assert.ok(html.includes(name), `missing roster member ${name}`);
  }
  // Addresses appear as tooltips only; the visible text shows them shortened.
  const text = visibleText(html);
  const lower = text.toLowerCase();
  for (const address of DEFAULT_ROSTER) {
    assert.ok(!lower.includes(address.toLowerCase()), "a full wallet address must be visible as text");
    const head = address.slice(0, 8);
    const tail = address.slice(-6);
    assert.ok(text.includes(`${head}…${tail}`), "the shortened address should be visible");
  }
  // All seven coalitions are previewed; the header row has no bar.
  assert.equal((html.match(/class="lrow-bar"/g) ?? []).length, 7);
  assert.match(html, /Within limit/);
  // It offers a live route, not an offline action.
  assert.match(html, /#\//);
});

test("the whole overview composes without a browser", () => {
  const html = render(createElement(Marketing));
  assert.match(html, /Every subgroup pays/);
  assert.match(html, /Prepared book/);
  assert.match(html, /Spring exhibition shared print run/);
  assert.match(html, /Task|Coalition ledger|Stored example/);
  assert.match(html, /Would this subgroup pay/);
  assert.match(html, /Four steps from source/);
  assert.match(html, /Stable Studionet/);
  assert.ok(!html.includes("undefined"), "no undefined should leak into the markup");
});

test("the stored example workspace still renders its ledger", () => {
  const html = render(createElement(Workspace));
  assert.match(html, /Stored example/);
  assert.match(html, /Coalition ledger/);
  assert.match(html, /Ready allocation/);
  assert.match(html, /Blocked surcharge/);
  assert.match(html, /Review required/);
  assert.ok(!html.includes(DEFAULT_ROSTER[0]), "the example must not carry the live roster");
});

test("the live catalogue lists the prepared book before any lookup", () => {
  const html = render(createElement(LiveCatalog));
  assert.match(html, /Prepared book/);
  assert.match(html, /Spring exhibition shared print run/);
  assert.match(html, /Not sealed yet/);
  assert.ok(html.includes(demoBookLabel()), "the shortened identifier should be shown");
  assert.match(html, /Open by identifier/);
  assert.match(html, /List by organiser/);
  // Three roster chips, each offering its full address as a tooltip only.
  const text = visibleText(html).toLowerCase();
  for (const address of DEFAULT_ROSTER) {
    assert.ok(!text.includes(address.toLowerCase()), "a full wallet address must be visible as text");
  }
  for (const name of ["Organiser", "Studio", "Venue"]) {
    assert.ok(html.includes(name), `missing roster chip ${name}`);
  }
  // It must offer a way to reach the seal form.
  assert.match(html, /Open the prepared form/);
});

test("the prepared draft seeds the tag, the quotation and all three wallets", () => {
  const draft = preparedDraft();
  assert.equal(draft.tag, "spring-exhibition");
  assert.deepEqual(
    draft.specification.members.map((m) => m.address),
    DEFAULT_ROSTER,
  );
  assert.deepEqual(
    draft.specification.members.map((m) => m.name),
    ["Organiser", "Studio", "Venue"],
  );
  assert.ok(draft.specification.quotation.includes("Serving all three together"));
  const final = finalizeDraft(draft);
  assert.equal(final.ok, true, final.ok ? "" : final.error);
});

test("the new-book page offers the prepared and blank starting points", () => {
  const html = renderAt(["/live/new"], createElement(NewBook));
  assert.match(html, /Prepared book/);
  assert.match(html, /Blank form/);
  assert.match(html, /Sample quotation · three default wallets/);
  // Sealing is gated behind source verification, so the form is not rendered yet.
  assert.match(html, /Verify the release source before sealing/);
  const text = visibleText(html).toLowerCase();
  for (const address of DEFAULT_ROSTER) {
    assert.ok(!text.includes(address.toLowerCase()), "a full wallet address must be visible as text");
  }
});

test("the new-book form can be opened blank on request", () => {
  const html = renderAt(["/live/new?blank=1"], createElement(NewBook));
  assert.match(html, /Blank form/);
  assert.ok(!html.includes("spring-exhibition"), "a blank form must not carry the prepared tag");
});

test("the transaction page renders for an unknown hash without crashing", () => {
  const html = renderAt(["/live/transactions/0x" + "ab".repeat(32)], createElement(LiveTransaction));
  assert.match(html, /Nothing recorded for that hash/);
  assert.match(html, /check the explorer rather than resubmitting/i);
  assert.match(html, /Back to the live catalogue/);
});

test("the prepared book is already live, so the overview offers the live route", () => {
  const html = render(createElement(PreparedBook));
  // The action is always a route into the live half, never a fake offline one.
  assert.match(html, /#\/live/);
  assert.ok(!html.includes("href=\"#workspace\""), "raw section anchors must not be used");
});
