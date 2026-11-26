/**
 * The prepared book shown on the overview.
 *
 * Its roster and quotation come from the sample in examples/ with the project's
 * three default wallets, and its split preview is derived locally by
 * contracts/fairshare.py. None of it is chain state: the live state of the same
 * identifier is read separately, and every action on this book is a real
 * transaction.
 */
import bundle from "../../examples/demo-book.json";
import type { Address, Specification } from "../../sdk/types.js";

type DemoMember = Specification["members"][number];

export interface DemoPreview {
  provenance: string;
  note: string;
  status: string;
  method: string | null;
  denominator: number | null;
  numerators: number[] | null;
  charges: number[] | null;
  costs: number[] | null;
  blockers: { mask: number }[] | null;
  rounding_order: number[] | null;
}

export interface DemoBook {
  note: string;
  owner: string;
  tag: string;
  specification: Specification;
  accepted: { rows: { mask: number; status: "KNOWN" | "UNKNOWN"; cost: number | null; quote: string }[] };
  preview: DemoPreview;
}

export const DEMO = bundle as unknown as DemoBook;

export function demoBookId(): string {
  return `${DEMO.owner.toLowerCase()}:${DEMO.tag}`;
}

/**
 * The identifier as it is displayed on the overview: the owner is shortened so
 * no full wallet address is rendered as text. The lookup form and the live book
 * page still accept and show the complete identifier.
 */
export function demoBookLabel(): string {
  const owner = DEMO.owner.toLowerCase();
  return `${owner.slice(0, 8)}…${owner.slice(-6)}:${DEMO.tag}`;
}

export function demoMembers(): DemoMember[] {
  return DEMO.specification.members;
}

/** True when the connected wallet is one of the three default members. */
export function isDemoMember(signer: string | null): boolean {
  if (!signer) return false;
  const target = signer.toLowerCase();
  return demoMembers().some((m) => m.address.toLowerCase() === target);
}

export function isDemoOwner(signer: string | null): boolean {
  return !!signer && signer.toLowerCase() === DEMO.owner.toLowerCase();
}

export function demoRosterWallets(): Address[] {
  return DEMO.specification.members.map((m) => m.address as Address);
}
