import { specification as validateSpecification } from "../../sdk/validation.js";
import { DEMO } from "./demo.js";
/** Draft persistence. A draft survives navigation and reload; it never signs. */
import type { Specification } from "../../sdk/types.js";

const DRAFT_KEY = "fairshare.draft.v1";

export interface StoredDraft {
  savedAt: string;
  draft: SealDraft;
}

export interface DraftMember {
  name: string;
  address: string;
  description: string;
}

/** A draft keeps plain strings so an unfinished wallet address can be typed. */
export interface SealDraft {
  tag: string;
  specification: Omit<Specification, "members"> & { members: DraftMember[] };
}

/** The prepared book expressed as a draft: sample quotation plus the default roster. */
export function preparedDraft(): SealDraft {
  return {
    tag: DEMO.tag,
    specification: {
      title: DEMO.specification.title,
      currency: DEMO.specification.currency,
      quotation: DEMO.specification.quotation,
      source_locator: DEMO.specification.source_locator,
      members: DEMO.specification.members.map((m) => ({ name: m.name, address: m.address, description: m.description })),
    },
  };
}

export function emptyDraft(): SealDraft {
  return {
    tag: "",
    specification: {
      title: "",
      currency: "GBP",
      quotation: "",
      source_locator: "",
      members: [
        { name: "", address: "", description: "" },
        { name: "", address: "", description: "" },
      ],
    },
  };
}

export function saveDraft(draft: SealDraft, storage: Pick<Storage, "setItem"> | null = typeof window === "undefined" ? null : window.localStorage): StoredDraft {
  const payload: StoredDraft = { savedAt: new Date().toISOString(), draft };
  storage?.setItem(DRAFT_KEY, JSON.stringify(payload));
  return payload;
}

export function loadDraft(storage: Pick<Storage, "getItem"> | null = typeof window === "undefined" ? null : window.localStorage): StoredDraft | null {
  const raw = storage?.getItem(DRAFT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredDraft;
    if (!parsed?.draft?.specification?.members) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDraft(storage: Pick<Storage, "removeItem"> | null = typeof window === "undefined" ? null : window.localStorage): void {
  storage?.removeItem(DRAFT_KEY);
}

/** Prefills the roster from a connected wallet so the signer is a member by construction. */
export function withSigner(draft: SealDraft, signer: string | null): SealDraft {
  if (!signer) return draft;
  const members = [...draft.specification.members];
  while (members.length < 2) members.push({ name: "", address: "", description: "" });
  members[0] = { ...members[0], address: signer };
  return { ...draft, specification: { ...draft.specification, members } };
}

/** Turns a draft into the canonical payload the contract expects, or reports the code. */
export function finalizeDraft(draft: SealDraft): { ok: true; tag: string; specification: Specification } | { ok: false; error: string } {
  const payload = {
    tag: draft.tag.trim(),
    specification: {
      ...draft.specification,
      members: draft.specification.members.map((m) => ({
        name: m.name.trim(),
        address: m.address.trim().toLowerCase(),
        description: m.description.trim(),
      })),
    },
  };
  try {
    // Validation lives in the shared layer, so a draft is rejected locally with
    // exactly the codes the contract would produce.
    validateSpecification(JSON.stringify(payload.specification));
    if (!/^[a-z0-9-]{3,32}$/.test(payload.tag)) {
      return { ok: false, error: "TAG: use 3 to 32 lowercase letters, digits or hyphens." };
    }
    return { ok: true, tag: payload.tag, specification: payload.specification as Specification };
  } catch (e) {
    return { ok: false, error: String((e as Error).message ?? e) };
  }
}
