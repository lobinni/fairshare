/**
 * Frontend tests. They run in Node against the same modules the browser uses.
 *
 *   npx tsx --test tests/frontend.test.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { emptyDraft, finalizeDraft, withSigner, type SealDraft } from "../src/lib/storage.js";
import { hasOutstanding, intentBook, parseInvitation, type LiveEntry } from "../src/lib/liveJournal.js";
import { isDeployedRelease, releaseAddress, shortAddress } from "../src/lib/release.js";
import { allMasks } from "../sdk/validation.js";
import { RELEASE } from "../src/lib/release.js";

const base = (): SealDraft => ({
  tag: "spring-run",
  specification: {
    title: "Spring exhibition shared print run",
    currency: "GBP",
    quotation: "Serving the organiser alone costs 140.00 for the shared print run this season.",
    source_locator: "Supplier portal",
    members: [
      { name: "Organiser", address: "0x" + "1".repeat(40), description: "Places the order." },
      { name: "Studio", address: "0x" + "2".repeat(40), description: "Prepares artwork." },
    ],
  },
});

test("an empty draft does not finalise", () => {
  const result = finalizeDraft(emptyDraft());
  assert.equal(result.ok, false);
});

test("a complete draft finalises and normalises addresses", () => {
  const result = finalizeDraft(base());
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.tag, "spring-run");
  assert.equal(result.specification.members[0].address, "0x" + "1".repeat(40));
});

test("a draft with a duplicate wallet is rejected with the contract code", () => {
  const draft = base();
  draft.specification.members[1].address = draft.specification.members[0].address;
  const result = finalizeDraft(draft);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.error, /DUPLICATE_WALLET/);
});

test("a draft with a bad tag is rejected with TAG", () => {
  const draft = base();
  draft.tag = "Bad Tag";
  const result = finalizeDraft(draft);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.error, /TAG/);
});

test("the connected signer becomes the first roster member", () => {
  const signer = "0x" + "9".repeat(40);
  const patched = withSigner(base(), signer);
  assert.equal(patched.specification.members[0].address, signer);
  assert.equal(patched.specification.members.length, 2);
});

test("intentBook produces an owner-qualified identifier for a seal", () => {
  const signer = "0x" + "A".repeat(40);
  assert.equal(intentBook({ method: "seal", tag: "run", specification: base().specification }, signer), `${signer.toLowerCase()}:run`);
  assert.equal(intentBook({ method: "assess", bookId: "abc:run", revision: 0 }, "0x0"), "abc:run");
});

test("an unresolved operation blocks a second submission for the same book", () => {
  const entries: LiveEntry[] = [
    {
      id: "one",
      contract: "0x" + "1".repeat(40),
      signer: "0x" + "2".repeat(40),
      intent: { method: "assess", bookId: "abc:run", revision: 0 },
      phase: "SUBMITTED",
      createdAt: new Date().toISOString(),
    },
  ];
  assert.equal(hasOutstanding(entries, "abc:run", "0x" + "1".repeat(40)), true);
  assert.equal(hasOutstanding(entries, "other:run", "0x" + "1".repeat(40)), false);
  const closed: LiveEntry[] = [{ ...entries[0], phase: "REJECTED" }];
  assert.equal(hasOutstanding(closed, "abc:run", "0x" + "1".repeat(40)), false);
});

test("an invitation accepts the qualified form and a pasted link", () => {
  const owner = "0x" + "3".repeat(40);
  assert.deepEqual(parseInvitation(`${owner}:shared-run`), { ok: true, owner: owner.toLowerCase(), tag: "shared-run" });
  const fromLink = parseInvitation(`https://example.test/#/live/${owner}/shared-run`);
  assert.equal(fromLink.ok, true);
  assert.equal(parseInvitation("not-an-address:run").ok, false);
  assert.equal(parseInvitation(`${owner}:Bad Tag`).ok, false);
});

test("the release record is deployed and the address resolves", () => {
  assert.equal(isDeployedRelease(), true);
  assert.match(releaseAddress() ?? "", /^0x[0-9a-fA-F]{40}$/);
  assert.equal(RELEASE.protocol, "fairshare-1");
  assert.equal(RELEASE.chainId, 61999);
});

test("addresses are shortened for display only", () => {
  const value = "0x" + "a".repeat(40);
  assert.equal(shortAddress(value), "0xaaaaaa…aaaaaa");
  assert.equal(shortAddress("short"), "short");
});

test("every nonempty coalition is enumerable for the largest roster", () => {
  assert.equal(allMasks(4).length, 15);
  assert.deepEqual(allMasks(2), [1, 2, 3]);
});
