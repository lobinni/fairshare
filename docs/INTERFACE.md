# Interface contract

This document fixes the shape of everything that crosses a boundary: contract arguments, contract returns, SDK types and the browser view model. Any change here requires a matching change in `contracts/fairshare.py`, `sdk/types.ts` and `sdk/validation.ts`.

## Positional arguments

| Method | Position 0 | Position 1 | Position 2 |
| --- | --- | --- | --- |
| `seal` | `tag: string` | `payload: string` (canonical JSON specification) | — |
| `assess` | `book_id: string` | `expected_revision: integer` | — |
| `approve` | `book_id: string` | `expected_revision: integer` | `allocation_hash: string` |
| `cancel` | `book_id: string` | `expected_revision: integer` | — |

Views take no state arguments beyond `book_id` and `owner`.

## Book envelope

```jsonc
{
  "id": "<owner>:<tag>",
  "owner": "<lowercase address>",
  "input": { "title": "", "currency": "", "quotation": "", "source_locator": "", "members": [] },
  "input_hash": "<sha256 hex>",
  "state": "SEALED | REVIEW | BLOCKED | READY | COMMITTED | CANCELLED",
  "revision": 0,
  "approvals": ["<lowercase address>"],
  "accepted": { "rows": [ { "mask": 1, "status": "KNOWN", "cost": 0, "quote": "" } ] },
  "proof": { "status": "READY" },
  "allocation_hash": "<sha256 hex>",
  "cancelled_by": "<lowercase address>"
}
```

`accepted`, `proof` and `allocation_hash` appear only after `assess`. `cancelled_by` appears only after `cancel`. The empty string returned by `get_book` for an unknown ID maps to `null`; it is never parsed.

## Cost rows

Rows are ordered by ascending mask with no gaps and no duplicates. `KNOWN` requires an integer cost in `[0, 1000000000]` and a quote of 8–2000 characters that is a literal contiguous substring of the sealed quotation. `UNKNOWN` requires a null cost and an empty quote. The empty coalition is not a row and is fixed to zero in `proof.costs[0]`.

## Proof variants

| `status` | Extra keys | Read rule |
| --- | --- | --- |
| `REVIEW` | `unresolved: number[]` | no allocation exists; do not read charges |
| `BLOCKED` (nonmonotone) | `nonmonotone: {subset, superset, decrease}[]` | the table itself is unsupported; do not read charges |
| `READY` or `BLOCKED` (calculated) | `costs, method, baseline_charges, selected_charges, denominator, numerators, charges, rounding_order, blockers` | `selected_charges` is null exactly when `method` is `NO_STABLE_INTEGER` |

`method` is `SHAPLEY`, `STABLE_INTEGER` or `NO_STABLE_INTEGER`. `rounding_order` is a permutation of roster indices. `blockers` is empty for `SHAPLEY`.

## View model used by the browser

The workspace derives everything it shows from a `Book`:

| Derived value | Source |
| --- | --- |
| coalition label | `input.members` bits of the row mask |
| standalone cost | `accepted.rows[mask-1].cost` |
| exact share | `proof.numerators[i] / proof.denominator` |
| signed charge | `proof.charges[i]` or `proof.selected_charges[i]` |
| benchmark verdict | row absence from `proof.blockers` |
| approval progress | `approvals.length` over `input.members.length` |
| next action | `state` plus the connected wallet's membership |

Minor units are displayed by dividing by `100` once, at the edge. Protocol arithmetic never sees a float.

## Revision discipline

Every write carries the revision the reader last observed. A mismatch returns `STALE_REVISION` rather than overwriting a concurrent change. The UI therefore re-reads after any failure before offering the action again.

## Wallet surface

The workspace requests accounts, switches to the configured chain, adds it when the wallet reports an unknown chain, and refuses to sign when the connected account is not a roster member or when the wallet has moved to another network. A user rejection (code 4001) is surfaced as a cancellation, never as a success.
