/** Emits the argument schema checks used by the contract test suite. Read only. */
import { specification, decode } from "../sdk/validation.js";

const sample = {
  title: "Spring exhibition print run",
  currency: "GBP",
  quotation: "A quotation long enough to satisfy the sealed input bounds and to be priced.",
  source_locator: "Supplier portal, quotation reference held by the organiser",
  members: [
    { name: "Organiser", address: "0x1111111111111111111111111111111111111111", description: "Coordinates the shared order." },
    { name: "Studio", address: "0x2222222222222222222222222222222222222222", description: "Supplies artwork and proofing." },
  ],
};

const normalized = specification(JSON.stringify(sample));
const rejected: string[] = [];
for (const mutate of [
  (d: any) => (d.members = d.members.slice(0, 1)),
  (d: any) => (d.currency = "JPY"),
  (d: any) => (d.title = "x"),
  (d: any) => (d.members[1].address = "0x0000000000000000000000000000000000000000"),
  (d: any) => delete d.source_locator,
]) {
  const copy = JSON.parse(JSON.stringify(sample));
  mutate(copy);
  try {
    specification(JSON.stringify(copy));
    rejected.push("ACCEPTED");
  } catch (e) {
    rejected.push(String((e as Error).message));
  }
}

decode(JSON.stringify({ rows: [] }));

console.log(
  JSON.stringify(
    {
      acceptedKeys: Object.keys(normalized).sort(),
      memberCount: normalized.members.length,
      rejectionCodes: rejected,
      emptyRowsAccepted: true,
    },
    null,
    2,
  ),
);
