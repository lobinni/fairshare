import test from "node:test";
import assert from "node:assert/strict";
import { specification, decode, coalitionMembers, maskLabel, allMasks } from "../sdk/validation.js";
import { bookIdForIntent, argsFor, checkIntentBinding, checkReceipt, studioFees } from "../sdk/client.js";
import type { Member } from "../sdk/types.js";

const members: Member[] = [
  { name: "Organiser", address: "0x1111111111111111111111111111111111111111", description: "Places the order." },
  { name: "Studio", address: "0x2222222222222222222222222222222222222222", description: "Prepares artwork." },
  { name: "Venue", address: "0x3333333333333333333333333333333333333333", description: "Takes delivery." },
];

function payload(mutate?: (draft: Record<string, unknown>) => void): string {
  const draft = {
    title: "Spring exhibition shared print run",
    currency: "GBP",
    quotation: "Serving the organiser alone costs 140.00 for the shared run.",
    source_locator: "Supplier portal",
    members: members.map((m) => ({ ...m })),
  };
  mutate?.(draft);
  return JSON.stringify(draft);
}

test("a well formed specification is accepted and addresses are normalised", () => {
  const parsed = specification(payload());
  assert.equal(parsed.currency, "GBP");
  assert.equal(parsed.members.length, 3);
  assert.equal(parsed.members[0].address, "0x" + "1".repeat(40));
});

test("an unknown top level key is rejected with INPUT_SCHEMA", () => {
  assert.throws(() => specification(payload((d) => (d.extra = 1))), /INPUT_SCHEMA/);
});

test("a roster of four members is accepted", () => {
  const parsed = specification(
    payload((d) => {
      d.members = [
        ...(d.members as Member[]),
        { name: "D", address: "0x" + "4".repeat(40), description: "Fourth participant." },
      ];
    }),
  );
  assert.equal(parsed.members.length, 4);
});

test("more than four members is rejected with MEMBER_COUNT", () => {
  assert.throws(
    () =>
      specification(
        payload((d) => {
          d.members = [
            ...(d.members as Member[]),
            { name: "D", address: "0x" + "4".repeat(40), description: "Fourth participant." },
            { name: "E", address: "0x" + "5".repeat(40), description: "Fifth participant." },
          ];
        }),
      ),
    /MEMBER_COUNT/,
  );
});

test("duplicate member names are rejected case insensitively", () => {
  assert.throws(
    () =>
      specification(
        payload((d) => {
          const list = d.members as Member[];
          d.members = [list[0], { ...list[1], name: "organiser" }, list[2]];
        }),
      ),
    /DUPLICATE_NAME/,
  );
});

test("a zero address is rejected", () => {
  assert.throws(
    () =>
      specification(
        payload((d) => {
          const list = d.members as Member[];
          d.members = [{ ...list[0], address: "0x" + "0".repeat(40) }, list[1], list[2]];
        }),
      ),
    /ADDRESS/,
  );
});

test("duplicate keys in a contract payload are rejected", () => {
  assert.throws(() => decode('{"rows":[],"rows":[]}'), /DUPLICATE_JSON_KEY/);
});

test("coalition helpers enumerate every nonempty subset in mask order", () => {
  assert.deepEqual(allMasks(3), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(maskLabel(members, 5), "Organiser + Venue");
  assert.deepEqual(
    coalitionMembers(members, 6).map((m) => m.name),
    ["Studio", "Venue"],
  );
  assert.deepEqual(coalitionMembers(members, 8), []);
});

test("a seal reads back through the owner-qualified identifier it mints", () => {
  const signer = "0x" + "1".repeat(40);
  const seal = { method: "seal" as const, tag: "spring-run", specification: JSON.parse(payload()) as never };
  assert.equal(bookIdForIntent(seal, signer), `${signer}:spring-run`);
  assert.equal(bookIdForIntent({ method: "assess", bookId: "abc:run", revision: 1 }, signer), "abc:run");
  assert.equal(bookIdForIntent({ method: "approve", bookId: "abc:run", revision: 2, allocationHash: "0x00" }, signer), "abc:run");
});

test("seal serialises a tag and a specification, approve serialises three positions", () => {
  const spec = JSON.parse(payload()) as never;
  assert.deepEqual(argsFor({ method: "seal", tag: "spring-run", specification: spec }), ["spring-run", JSON.stringify(spec)]);
  assert.deepEqual(argsFor({ method: "cancel", bookId: "abc:run", revision: 4 }), ["abc:run", 4]);
  assert.deepEqual(
    argsFor({ method: "approve", bookId: "abc:run", revision: 4, allocationHash: "0xdead" }),
    ["abc:run", 4, "0xdead"],
  );
});

/* ---- live receipt shapes, taken from the two finalized Studio transactions ---- */

const HASH = ("0x" + "ab".repeat(32)) as `0x${string}`;

/** The FairShareError code, which travels as `code` rather than inside the message. */
const codeOf = (run: () => unknown): string => {
  try {
    run();
  } catch (e) {
    return String((e as { code?: string }).code ?? (e as Error).message);
  }
  return "";
};
const rejectCode = async (run: () => Promise<unknown>): Promise<string> => {
  try {
    await run();
  } catch (e) {
    return String((e as { code?: string }).code ?? (e as Error).message);
  }
  return "";
};
const bytesOf = (text: string) => [22, 0, text.length + 3, ...[...text].map((c) => c.charCodeAt(0)), 4, 97, 114, 103, 115];

const receiptFor = (method: string) => ({
  hash: HASH,
  status: 7,
  statusName: "FINALIZED",
  txExecutionResultName: "FINISHED_WITH_RETURN",
  result_name: "MAJORITY_AGREE",
  leader_only: false,
  execution_mode: "NORMAL",
  data: { calldata: { base64: "", raw: bytesOf(method) }, fee_value: "78852000002588", user_value: "0" },
});

test("a finalized seal receipt binds to a seal intent without txDataDecoded", () => {
  const intent = { method: "seal" as const, tag: "spring-run", specification: JSON.parse(payload()) as never };
  assert.doesNotThrow(() => checkIntentBinding(receiptFor("seal"), intent));
  assert.doesNotThrow(() => checkReceipt(receiptFor("seal"), HASH));
});

test("a receipt for another method is rejected", () => {
  const intent = { method: "assess" as const, bookId: "0xabc:run", revision: 1 };
  assert.equal(codeOf(() => checkIntentBinding(receiptFor("cancel"), intent)), "READBACK_MISMATCH");
  assert.equal(codeOf(() => checkIntentBinding(receiptFor("assess"), intent)), "");
});

test("an envelope with no decodable method does not fail the binding check", () => {
  const intent = { method: "seal" as const, tag: "spring-run", specification: JSON.parse(payload()) as never };
  const opaque = { ...receiptFor("seal"), data: { calldata: {} } };
  assert.doesNotThrow(() => checkIntentBinding(opaque, intent));
});

test("a receipt that did not reach majority agreement is rejected", () => {
  assert.equal(codeOf(() => checkReceipt({ ...receiptFor("seal"), result_name: "MAJORITY_DISAGREE" }, HASH)), "CONSENSUS_FAILED");
  assert.equal(codeOf(() => checkReceipt({ ...receiptFor("seal"), txExecutionResultName: "REVERTED" }, HASH)), "TX_FAILED");
  assert.equal(codeOf(() => checkReceipt({ ...receiptFor("seal"), leader_only: true }, HASH)), "UNVERIFIED_RECEIPT");
  assert.equal(codeOf(() => checkReceipt({ ...receiptFor("seal"), execution_mode: "LEADER_ONLY" }, HASH)), "UNVERIFIED_RECEIPT");
  assert.equal(codeOf(() => checkReceipt(receiptFor("seal"), HASH)), "");
});

const feeClient = (config: unknown) =>
  ({
    getChainId: async () => 61999,
    request: async ({ method }: { method: string }) => (method === "eth_gasPrice" ? "0x0" : config),
  }) as never;

const SCHEDULE = {
  enabled: true,
  defaultFees: {
    feeValue: "78852000002588",
    distribution: { leaderTimeunitsAllocation: "100", validatorTimeunitsAllocation: "200" },
  },
};

test("every write is given a GEN fee schedule", async () => {
  const fees = await studioFees(feeClient(SCHEDULE));
  assert.ok(fees, "a schedule must always be returned");
  assert.equal(fees!.feeValue, 78852000002588n);
  assert.ok(fees!.feeValue > 0n, "the fee must be a positive GEN amount");
});

test("a missing or zero fee schedule is a refusal, never a fee-less broadcast", async () => {
  assert.equal(await rejectCode(() => studioFees(feeClient({ enabled: false }))), "REJECTED");
  assert.equal(
    await rejectCode(() => studioFees(feeClient({ enabled: true, defaultFees: { feeValue: "0", distribution: {} } }))),
    "REJECTED",
  );
  assert.equal(
    await rejectCode(() =>
      studioFees(feeClient({ enabled: true, defaultFees: { feeValue: "100000000000000000000", distribution: {} } })),
    ),
    "REJECTED",
  );
});

test("a non-zero gas price stops a write before it is built", async () => {
  const client = { getChainId: async () => 61999, request: async ({ method }: { method: string }) => (method === "eth_gasPrice" ? "0x1" : SCHEDULE) } as never;
  assert.equal(await rejectCode(() => studioFees(client)), "REJECTED");
});
