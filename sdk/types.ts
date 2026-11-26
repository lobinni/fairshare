/** Shared domain types for the FairShare protocol (fairshare-1). */

export type Address = `0x${string}`;
export type TxHash = `0x${string}`;

export type Currency = "GBP" | "USD" | "EUR";

export type BookState = "SEALED" | "REVIEW" | "BLOCKED" | "READY" | "COMMITTED" | "CANCELLED";

export type RowStatus = "KNOWN" | "UNKNOWN";

export interface Member {
  name: string;
  address: Address;
  description: string;
}

export interface Specification {
  title: string;
  currency: Currency;
  quotation: string;
  source_locator: string;
  members: Member[];
}

export interface CostRow {
  mask: number;
  status: RowStatus;
  cost: number | null;
  quote: string;
}

export interface Accepted {
  rows: CostRow[];
}

export interface Blocker {
  mask: number;
  standalone_cost: number;
  share_numerator: number;
  rounded_charge: number;
  exact_excess_numerator: number;
  rounded_excess: number;
}

export interface NonMonotone {
  subset: number;
  superset: number;
  decrease: number;
}

export type Proof =
  | { status: "REVIEW"; unresolved: number[] }
  | { status: "BLOCKED"; nonmonotone: NonMonotone[] }
  | {
      status: "READY" | "BLOCKED";
      costs: number[];
      method: "SHAPLEY" | "STABLE_INTEGER" | "NO_STABLE_INTEGER";
      baseline_charges: number[];
      selected_charges: number[] | null;
      denominator: number;
      numerators: number[];
      charges: number[];
      rounding_order: number[];
      blockers: Blocker[];
    };

export interface Book {
  id: string;
  owner: Address;
  input: Specification;
  input_hash: string;
  state: BookState;
  revision: number;
  approvals: Address[];
  accepted?: Accepted;
  proof?: Proof;
  allocation_hash?: string;
  cancelled_by?: Address;
}

export type WriteIntent =
  | { method: "seal"; tag: string; specification: Specification }
  | { method: "assess"; bookId: string; revision: number }
  | { method: "approve"; bookId: string; revision: number; allocationHash: string }
  | { method: "cancel"; bookId: string; revision: number };

export type ErrorCode =
  | "NOT_DEPLOYED"
  | "WRONG_NETWORK"
  | "SOURCE_MISMATCH"
  | "NOT_DEPLOYED"
  | "REJECTED"
  | "BAD_RESPONSE"
  | "UNVERIFIED_RECEIPT"
  | "READBACK_MISMATCH"
  | "WAIT_TIMEOUT"
  | "TX_FAILED"
  | "CONSENSUS_FAILED"
  | "STALE_REVISION"
  | "SIGNER_CHANGED";

export class FairShareError extends Error {
  readonly code: ErrorCode;
  readonly hash?: TxHash;

  constructor(code: ErrorCode, message: string, hash?: TxHash) {
    super(message);
    this.name = "FairShareError";
    this.code = code;
    this.hash = hash;
  }
}

export interface PendingWrite {
  intent: WriteIntent;
  hash: TxHash;
  submittedAt: number;
}

export interface VerifiedWrite {
  intent: WriteIntent;
  hash: TxHash;
  state: BookState;
  revision: number;
}

export type DeploymentStatus = "NOT_DEPLOYED" | "PENDING" | "DEPLOYED";

export interface DeploymentManifest {
  protocol: string;
  status: DeploymentStatus;
  network: string;
  chainId: number;
  rpc: string;
  sdk: string;
  contract: string;
  address: Address | null;
  explorer?: string;
  sourceSha256: string | null;
  lineEndings?: "CRLF" | "LF";
  deployTransaction: TxHash | null;
  updatedAt: string | null;
  notes?: string;
}
