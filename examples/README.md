# Samples

Two kinds of sample live here. Both are inputs or stored illustrations — neither is a record of live state.

## `cooperative-print.json`

The quotation used by `scripts/accept.ts` for a single real transaction. It carries a `tag` and a `specification`
with the exact five-key schema the contract accepts: title, currency, quotation, source locator and a roster of two to
four members.

Before a live run, replace the roster with the wallets you actually control. `scripts/accept.ts` assigns the signing
account to the first roster member and leaves the rest untouched, so the roster stays distinct; a repeated address is
rejected with `DUPLICATE_WALLET`.

The quotation itself must state, for every combination of participants the supplier serves, the total standalone cost
of serving exactly that combination. Anything left unstated becomes `UNKNOWN` and the book goes to `REVIEW`.

## `offline-fixtures.json`

Three stored examples the browser workspace inspects offline, each clearly labelled as an example:

| Example | State | What it demonstrates |
| --- | --- | --- |
| Ready allocation | `READY` | A three-member quotation that passes the subgroup benchmark; charges `[13334, 18333, 10333]` over denominator `6`, summing to `42000` minor units |
| Blocked surcharge | `BLOCKED` | A superadditive pair price that no nonnegative split can satisfy; `NO_STABLE_INTEGER` with two blocking witnesses |
| Review required | `REVIEW` | Two unresolved coalition prices; no allocation exists and no charge is shown |

Regenerate them from the contract arithmetic rather than editing them by hand:

```
python3 scripts/export_fixtures.py
```

## `demo-book.json`

The prepared book shown on the overview. It carries the sample quotation with the project's three default wallets, the
owner that would seal it, the tag its identifier uses, and a locally derived split preview.

| Field | Meaning |
| --- | --- |
| `owner` | `0xc782a9C1Ee1cFdc7D26AAa3c0649Cd6827fd6246` — the roster wallet that must seal it |
| `tag` | `spring-exhibition`, so the identifier is owner-qualified and directly openable |
| `specification` | the sample quotation with Organiser, Studio and Venue mapped to the three default wallets |
| `accepted` | every standalone figure read out of the quotation, in ascending mask order |
| `preview` | the split `contracts/fairshare.py` derives from that quotation; labelled as derived, not chain state |

Regenerate the accepted rows and the preview after any quotation edit:

```
python3 scripts/build_demo.py
```

The overview reads the live state of the same identifier separately. Until a roster wallet seals it, the card reports
*Not yet sealed on this deployment*; afterwards it reports the real state and routes every action to a live transaction.

## Rules

- The **Live ledger** view never reads these files. It only reads the address in `deployment.json`.
- The **Stored example** view never writes, and never presents itself as current state.
- No file in this directory is copied into `evidence/`. Evidence is written only by commands that talk to the network.
