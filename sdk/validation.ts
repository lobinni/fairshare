/** Draft validation shared by the browser workspace, the tests and the SDK.
 *  Mirrors contracts/fairshare.py so a draft is rejected locally with the same codes. */
import type { Specification, Currency, Member } from "./types.js";

export function need(ok: boolean, code: string): asserts ok {
  if (!ok) throw new Error(code);
}

/**
 * Strict JSON reader with per-object duplicate key detection.
 *
 * `JSON.parse` cannot detect duplicates: an object literal such as
 * `{"rows":[],"rows":[]}` collapses to a single property before any reviver
 * runs, and a reviver that tracks keys globally reports false positives across
 * sibling objects. This small recursive-descent reader keeps a key set per
 * object, so it matches the contract's `object_pairs_hook` behaviour exactly.
 */
function parseStrict(text: string): unknown {
  let i = 0;
  const end = text.length;

  const ws = (): void => {
    while (i < end) {
      const c = text.charCodeAt(i);
      if (c === 32 || c === 9 || c === 10 || c === 13) i++;
      else break;
    }
  };

  const bad = (code: string): never => {
    throw new Error(code);
  };

  const readString = (): string => {
    if (text[i] !== '"') return bad("JSON_BOUND");
    i++;
    let out = "";
    while (i < end) {
      const c = text[i];
      if (c === '"') {
        i++;
        return out;
      }
      if (c === "\\") {
        i++;
        const esc = text[i++];
        switch (esc) {
          case '"':
            out += '"';
            break;
          case "\\":
            out += "\\";
            break;
          case "/":
            out += "/";
            break;
          case "b":
            out += "\b";
            break;
          case "f":
            out += "\f";
            break;
          case "n":
            out += "\n";
            break;
          case "r":
            out += "\r";
            break;
          case "t":
            out += "\t";
            break;
          case "u": {
            const hex = text.slice(i, i + 4);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) return bad("JSON_BOUND");
            out += String.fromCharCode(parseInt(hex, 16));
            i += 4;
            break;
          }
          default:
            return bad("JSON_BOUND");
        }
        continue;
      }
      if (c.charCodeAt(0) < 32) return bad("CONTROL_CHARACTER");
      out += c;
      i++;
    }
    return bad("JSON_BOUND");
  };

  const readNumber = (): number => {
    const start = i;
    if (text[i] === "-") i++;
    while (i < end && text[i] >= "0" && text[i] <= "9") i++;
    if (text[i] === ".") {
      i++;
      while (i < end && text[i] >= "0" && text[i] <= "9") i++;
    }
    if (text[i] === "e" || text[i] === "E") {
      i++;
      if (text[i] === "+" || text[i] === "-") i++;
      while (i < end && text[i] >= "0" && text[i] <= "9") i++;
    }
    const slice = text.slice(start, i);
    const value = Number(slice);
    if (slice === "" || slice === "-" || !Number.isFinite(value)) return bad("JSON_BOUND");
    return value;
  };

  const readValue = (): unknown => {
    ws();
    if (i >= end) return bad("JSON_BOUND");
    const c = text[i];

    if (c === "{") {
      i++;
      const out: Record<string, unknown> = {};
      const keys = new Set<string>();
      ws();
      if (text[i] === "}") {
        i++;
        return out;
      }
      for (;;) {
        ws();
        const key = readString();
        if (keys.has(key)) return bad("DUPLICATE_JSON_KEY");
        keys.add(key);
        ws();
        if (text[i] !== ":") return bad("JSON_BOUND");
        i++;
        out[key] = readValue();
        ws();
        if (text[i] === ",") {
          i++;
          continue;
        }
        if (text[i] === "}") {
          i++;
          return out;
        }
        return bad("JSON_BOUND");
      }
    }

    if (c === "[") {
      i++;
      const out: unknown[] = [];
      ws();
      if (text[i] === "]") {
        i++;
        return out;
      }
      for (;;) {
        out.push(readValue());
        ws();
        if (text[i] === ",") {
          i++;
          continue;
        }
        if (text[i] === "]") {
          i++;
          return out;
        }
        return bad("JSON_BOUND");
      }
    }

    if (c === '"') return readString();
    if (text.startsWith("true", i)) {
      i += 4;
      return true;
    }
    if (text.startsWith("false", i)) {
      i += 5;
      return false;
    }
    if (text.startsWith("null", i)) {
      i += 4;
      return null;
    }
    if (c === "-" || (c >= "0" && c <= "9")) return readNumber();
    return bad("JSON_BOUND");
  };

  const parsed = readValue();
  ws();
  if (i !== end) return bad("JSON_BOUND");
  return parsed;
}

export function decode(raw: unknown): unknown {
  need(typeof raw === "string" && raw.length <= 150000, "JSON_BOUND");
  return parseStrict(raw);
}

export function text(value: unknown, lo: number, hi: number): asserts value is string {
  need(typeof value === "string" && value.length >= lo && value.length <= hi && value === value.trim(), "TEXT_BOUND");
  need([...value].every((c) => c.codePointAt(0)! >= 32 || c === "\n" || c === "\t"), "CONTROL_CHARACTER");
}

export function address(value: unknown): asserts value is string {
  need(
    typeof value === "string" &&
      value.length === 42 &&
      value.startsWith("0x") &&
      /^[0-9a-fA-F]{40}$/.test(value.slice(2)) &&
      BigInt("0x" + value.slice(2)) !== 0n,
    "ADDRESS",
  );
}

export function specification(raw: unknown): Specification {
  const data = decode(raw) as Record<string, unknown>;
  need(
    typeof data === "object" &&
      data !== null &&
      Object.keys(data).sort().join(",") === "currency,members,quotation,source_locator,title",
    "INPUT_SCHEMA",
  );
  text(data.title, 3, 120);
  need((["GBP", "USD", "EUR"] as Currency[]).includes(data.currency as Currency), "CURRENCY");
  text(data.quotation, 20, 6000);
  text(data.source_locator, 0, 300);
  const members = data.members as Member[];
  need(Array.isArray(members) && members.length >= 2 && members.length <= 4, "MEMBER_COUNT");
  for (const member of members) {
    need(
      typeof member === "object" &&
        member !== null &&
        Object.keys(member).sort().join(",") === "address,description,name",
      "MEMBER_SCHEMA",
    );
    text(member.name, 1, 50);
    text(member.description, 3, 240);
    address(member.address);
    member.address = member.address.toLowerCase() as Member["address"];
  }
  need(new Set(members.map((m) => m.name.toLowerCase())).size === members.length, "DUPLICATE_NAME");
  need(new Set(members.map((m) => m.address)).size === members.length, "DUPLICATE_WALLET");
  return data as unknown as Specification;
}

/** Coalition mask helpers shared by the inspector and the benchmark view. */
export function coalitionMembers(members: Member[], mask: number): Member[] {
  return members.filter((_, i) => (mask >> i) & 1);
}

export function maskLabel(members: Member[], mask: number): string {
  return coalitionMembers(members, mask)
    .map((m) => m.name)
    .join(" + ");
}

export function allMasks(memberCount: number): number[] {
  return Array.from({ length: (1 << memberCount) - 1 }, (_, i) => i + 1);
}
