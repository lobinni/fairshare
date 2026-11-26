# Protocol fairshare-1

## Immutable input and identity

`seal(tag,payload)` validates an exact JSON schema and creates `<lowercase-owner-address>:<tag>`. Tags use 3–32 lowercase letters, digits or hyphens. The creator must be one of 2–4 distinct nonzero member wallets. Member names are case-insensitively unique. Names, descriptions, quotation and currency cannot change. Replaying the identical normalized input is idempotent; changing input at the same ID fails. Each owner may create at most 24 books.

Quotation length is 20–6000 characters. Title is 3–120, member name 1–50, description 3–240 and optional source locator 0–300. Currency is GBP, USD or EUR; one unit in the table is 0.01 currency units. The locator is stored as a declaration, never fetched or treated as authenticated. Public JSON parsing rejects duplicate keys and oversized input. All state is stored as deterministic canonical JSON in typed TreeMaps.

## State machine

```mermaid
stateDiagram-v2
    [*] --> SEALED: seal
    SEALED --> REVIEW: accepted unknown cost
    SEALED --> BLOCKED: accepted unsafe cost game
    SEALED --> READY: accepted safe split
    READY --> READY: distinct approval
    READY --> COMMITTED: final member approves
    SEALED --> CANCELLED: member cancels
    REVIEW --> CANCELLED: member cancels
    BLOCKED --> CANCELLED: member cancels
    READY --> CANCELLED: member cancels
```

Every non-seal write requires the current exact revision. Seal starts at 0, assessment sets 1, each approval or cancellation increments it. Assessed books cannot be reassessed. `COMMITTED` and `CANCELLED` are terminal. Cancellation preserves findings and previous approvals as history; they do not mean the cancelled plan is active.

## Consensus

`gl.vm.run_nondet_unsafe(observe, validator)` is the native GenLayer nondeterministic boundary. Optimistic Democracy, leader rotation, votes, appeal handling and finality are network responsibilities, not locally fabricated votes.

For `n` members the leader returns `2^n-1` rows, ascending masks 1 through `2^n-1`. Bit `i` names member `i`. Every row has `KNOWN` plus a bounded nonnegative integer cost and exact quote excerpt, or `UNKNOWN` with null cost and empty quote. The empty coalition is fixed to zero by protocol. A known cost is the complete standalone cost of precisely that subset, not its assigned share of a larger purchase.

The validator rejects non-return results and malformed proposed rows. It independently calls the model over the same original input, without exposing the proposal to that extraction. All masks, labels and costs must match. Quotes can vary but must be literal source excerpts. A second validator model audit checks every proposed quotation anchor, complete price, coalition scope and exact arithmetic against the source. Only the literal JSON boolean `true` with no extra keys passes.

Model exceptions, bad JSON, audit failure and semantic disagreement do not become `UNKNOWN`. They abort before application state mutation. `UNKNOWN` represents accepted missing or ambiguous pricing terms. The accepted leader's excerpts are stored; validator prose and transcripts are not manufactured as evidence. Correlated errors remain possible.

## Exact allocation

Let `C(S)` be the accepted total for coalition `S`. If a row is unknown, the book is `REVIEW` and has no allocation. Before splitting, every one-member superset edge is checked for a price decrease. Any decrease blocks this supported nonnegative-charge model. The product intentionally excludes nonmonotone discount schedules rather than creating negative charges.

For each member `i`, store the integer numerator

`a_i = Σ [ |S|! (n-|S|-1)! (C(S ∪ {i}) - C(S)) ]`, over every `S` not containing `i`.

The denominator is `n!`; the exact Shapley share is `a_i / n!` minor units. Efficiency is checked: `Σ a_i = n! · C(N)`. No floating-point arithmetic is used.

Floor every exact share, then allocate remaining minor units to descending fractional remainders. Ties choose lower roster indices. Integer charges are nonnegative and sum exactly to `C(N)`. With `n ≤ 4` and `C ≤ 10^9`, all serialized arithmetic stays well below JavaScript's exact-integer limit.

For every proper nonempty coalition `S`, compare both `Σ a_i` with `n! · C(S)` and rounded `Σ charge_i` with `C(S)`. Either strict excess is a blocking witness. Store the coalition mask, standalone cost, exact sum numerator, rounded charge and positive excesses. A clear benchmark becomes the selected split (`SHAPLEY`). If either representation has a blocker, the solver checks whether some integer allocation satisfies:

- every charge is nonnegative and all charges sum to the grand-coalition cost;
- every proper nonempty coalition pays at most its standalone cost.

The solver pads the roster to four coordinates with zero charges, eliminates the fourth coordinate using the total, and translates complementary sets into lower bounds. With the first charge fixed, the remaining constraints reduce to integer lower and upper bounds that are intersected pairwise. If the interval is empty the quote is `NO_STABLE_INTEGER` and the book is `BLOCKED`; otherwise the first feasible vector in roster order is selected (`STABLE_INTEGER`). The fallback can be sensitive to roster order, which is recorded in the book.

## Approval

`approve` re-derives the stored proof from the accepted rows and refuses a mismatch, so a book can only be signed against the exact split it was assessed with. `allocation_hash` covers version, book ID, input hash, accepted rows and proof. Every named wallet must approve the same hash for `COMMITTED`. Approvals are recorded in roster order of arrival and are not revocable; a member who wants out cancels before commitment.

## Scope

Only public quotation data belongs on-chain. Independent extraction and auditing can still share a common interpretation error. The contract supports complete monotone price tables and nonnegative minor-unit charges for up to four members. Supplier authenticity, pricing enforceability, procurement and payment are outside the protocol.
