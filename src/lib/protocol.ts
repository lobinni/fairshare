/**
 * Single resolution point for network facts, stored examples and formatting.
 * The contract address is read from the deployment manifest, never hardcoded.
 */
import { useEffect, useRef, useState } from "react";
import fixtureBundle from "../../examples/offline-fixtures.json";
import { RELEASE as DEPLOYMENT, releaseAddress } from "./release.js";

/** Where the configured contract can be inspected. Rendered as a link, never as a raw address. */
export { EXPLORER } from "./release.js";

/**
 * The manifest is imported once, in release.ts, and re-exported here under its
 * historical name so every component reads the same record.
 */
export { DEPLOYMENT };

export function contractAddress(): string | null {
  const override = releaseAddress();
  if (override) return override;
  if (DEPLOYMENT.status === "DEPLOYED" && DEPLOYMENT.address) return DEPLOYMENT.address;
  return null;
}

export function isLive(): boolean {
  return contractAddress() !== null;
}

/**
 * View-model types. They are deliberately looser than the contract envelope:
 * a live book in SEALED state has no accepted rows and no proof, and the UI
 * must render that state instead of assuming it.
 */
export type UiProof = {
  status: string;
  unresolved?: number[];
  nonmonotone?: { subset: number; superset: number; decrease: number }[];
  costs?: number[];
  method?: string;
  baseline_charges?: number[];
  selected_charges?: number[] | null;
  denominator?: number;
  numerators?: number[];
  charges?: number[];
  rounding_order?: number[];
  blockers?: {
    mask: number;
    standalone_cost: number;
    share_numerator?: number;
    rounded_charge?: number;
    exact_excess_numerator?: number;
    rounded_excess?: number;
  }[];
};

export type UiBook = {
  id: string;
  label?: string;
  owner: string;
  state: string;
  revision: number;
  approvals: string[];
  input: Specification;
  accepted?: { rows: CostRow[] };
  proof?: UiProof;
  allocation_hash?: string | null;
  cancelled_by?: string;
};

import type { CostRow, Member, Specification } from "../../sdk/types.js";

export type {
  Address,
  TxHash,
  WriteIntent,
} from "../../sdk/types.js";

/** A stored example carries a display label that a live book does not have. */
export type ExampleBook = UiBook & { label?: string };

export const EXAMPLES = (fixtureBundle as { fixtures: ExampleBook[] }).fixtures;

export const AVATARS = [
  new URL("../assets/avatar-1.jpg", import.meta.url).href,
  new URL("../assets/avatar-2.jpg", import.meta.url).href,
  new URL("../assets/avatar-3.jpg", import.meta.url).href,
  new URL("../assets/avatar-4.jpg", import.meta.url).href,
];

export const PRINT_FLOOR = new URL("../assets/print-floor.jpg", import.meta.url).href;

export function avatarFor(index: number): string {
  return AVATARS[index % AVATARS.length];
}

const SYMBOLS: Record<string, string> = { GBP: "£", USD: "$", EUR: "€" };

export function money(minor: number, currency: UiBook["input"]["currency"] = "GBP"): string {
  const sign = minor < 0 ? "−" : "";
  const value = Math.abs(minor) / 100;
  return `${sign}${SYMBOLS[currency] ?? ""}${value.toLocaleString("en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function maskOf(members: UiBook["input"]["members"], mask: number): Member[] {
  return members.filter((_, i) => (mask >> i) & 1);
}

export function maskLabel(members: UiBook["input"]["members"], mask: number): string {
  return maskOf(members, mask)
    .map((m) => m.name)
    .join(" + ");
}

export function rowFor(book: UiBook, mask: number): CostRow | undefined {
  return book.accepted?.rows.find((r) => r.mask === mask);
}

export function chargeFor(book: UiBook, index: number): number | null {
  const charges = book.proof?.selected_charges ?? book.proof?.charges;
  if (!charges) return null;
  return charges[index] ?? null;
}

export function exactShare(book: UiBook, index: number): number | null {
  const numerators = book.proof?.numerators;
  const denominator = book.proof?.denominator;
  if (!numerators || !denominator) return null;
  return numerators[index] / denominator;
}

export function isBlocking(book: UiBook, mask: number): boolean {
  return (book.proof?.blockers ?? []).some((b) => b.mask === mask);
}

export function stateChipClass(state: string): string {
  if (state === "READY" || state === "COMMITTED") return "t-chip";
  if (state === "BLOCKED") return "t-chip t-chip--danger";
  if (state === "REVIEW") return "t-chip t-chip--warn";
  if (state === "CANCELLED") return "t-chip t-chip--flat";
  return "t-chip t-chip--flat";
}

export function stateNote(state: string): string {
  switch (state) {
    case "SEALED":
      return "Quotation and roster fixed. Nothing priced yet.";
    case "REVIEW":
      return "A price term was missing or ambiguous. The quotation needs correcting.";
    case "BLOCKED":
      return "No nonnegative split keeps every subgroup at or below its standalone price.";
    case "READY":
      return "An exact split exists. Each named wallet can sign the same digest.";
    case "COMMITTED":
      return "Every named wallet approved the same split.";
    case "CANCELLED":
      return "A member withdrew before commitment. History is preserved.";
    default:
      return "";
  }
}

/**
 * Reveals `.reveal` elements with a short stagger.
 *
 * Pass the route as the key: sections are remounted on every navigation, so a
 * one-shot observer would leave freshly mounted sections stuck at opacity 0.
 * Anything already inside the viewport is revealed synchronously, so content is
 * never invisible even if the observer never fires.
 */
export function useRevealAll(key?: string): void {
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));
    if (nodes.length === 0) return;

    const inViewport = (el: HTMLElement): boolean => {
      const rect = el.getBoundingClientRect();
      return rect.top < window.innerHeight && rect.bottom > 0;
    };

    const instant = nodes.filter((n) => inViewport(n));
    instant.forEach((n) => n.classList.add("is-in"));
    const pending = nodes.filter((n) => !n.classList.contains("is-in"));
    if (pending.length === 0) return;

    if (!("IntersectionObserver" in window)) {
      pending.forEach((n) => n.classList.add("is-in"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          const delay = Number(el.dataset.stagger ?? 0);
          window.setTimeout(() => el.classList.add("is-in"), delay);
          observer.unobserve(el);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    pending.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [key]);
}

const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts a tabular figure up so the ledger registers instead of snapping. */
export function useCountUp(target: number, active = true, duration = 900): number {
  const [value, setValue] = useState(active ? target : 0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion()) {
      setValue(target);
      fromRef.current = target;
      return;
    }
    const from = fromRef.current;
    if (from === target) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
      else fromRef.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active, duration]);

  return value;
}
