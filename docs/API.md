# Public API

The complete TypeScript domain definitions are [sdk/types.ts](../sdk/types.ts). The concrete integration implementation is [sdk/client.ts](../sdk/client.ts). There is no REST server. Every contract view returns a JSON **string**, parsed by the SDK; a missing book returns an empty string, mapped to `null`.

## Contract methods

| Method | Arguments in order | Authorization / precondition | Return / effect |
| --- | --- | --- | --- |
| `protocol` | none | public view | version, limits, chain and interpretation rules |
| `get_book` | `book_id:string` | public view | entire book JSON or empty string |
| `list_books` | `owner:string` | public view | JSON array of created book IDs, maximum 24 |
| `seal` | `tag:string,payload:string` | creator belongs to supplied roster | owner-qualified ID; immutable SEALED book |
| `assess` | `book_id:string,expected_revision:int` | named member; SEALED | full book JSON; REVIEW, BLOCKED or READY |
| `approve` | `book_id:string,expected_revision:int,allocation_hash:string` | named member; READY; not already approved | full JSON; READY or COMMITTED |
| `cancel` | `book_id:string,expected_revision:int` | named member; nonterminal | full JSON; CANCELLED |

## Resolving the contract address

`deployment.json` is the only place a deployed address is written. [sdk/config.ts](../sdk/config.ts) reads it and exposes:

```ts
loadDeployment(): DeploymentManifest
contractAddress(): Address        // throws NOT_DEPLOYED when unset
isDeployed(): boolean
network(): { name; chainId; rpc; sdk }
```

Resolution order is the `FAIRSHARE_CONTRACT_ADDRESS` environment variable first, then `deployment.json`. The browser workspace applies the same order with `VITE_FAIRSHARE_CONTRACT_ADDRESS`. No script, component or test hardcodes an address, so retargeting the whole project is a one-field edit.

## SDK interface

```ts
readClient(): Client
connectWallet(provider): Promise<{ client: Client; signer: Address }>
assertNetwork(client): Promise<void>
assertZeroCost(client): Promise<void>
studioFees(client): Promise<{ distribution; feeValue } | undefined>
verifySource(client, contract, sourceSha256): Promise<string>
normalizeSource(text): string
sameSource(a, b): boolean           // the single documented CRLF normalisation
readBook(client, contract, id): Promise<Book | null>
listBooks(client, contract, owner): Promise<string[]>
protocolInfo(client, contract): Promise<Record<string, unknown>>
new FairShareApi(client, contract, sourceSha256, signer)
api.getBook(id): Promise<Book | null>
api.listBooks(owner): Promise<string[]>
api.protocol(): Promise<Record<string, unknown>>
api.submit(intent, onPhase?): Promise<PendingWrite>
api.resume(pending, onPhase?, timeoutMs?, intervalMs?): Promise<VerifiedWrite>
```

`WriteIntent` is the tagged union in [sdk/types.ts](../sdk/types.ts). `seal` accepts a `Specification`; the SDK serializes it as a string positional argument. Other methods carry the owner-qualified book ID, the exact current revision and, for approval, the stored allocation hash. All writes attach zero application value, carry a capped Stable testnet fee distribution and use `leaderOnly:false`. Live configuration must provide a verified deployed address and the release source SHA256; a `NOT_DEPLOYED` manifest or a null address disables writes.

`submit` performs source, network, zero-gas-price and **mandatory fee** checks, then requests the intended write with a GEN fee attached. `studioFees` never returns nothing: a missing, zero or oversized schedule raises `REJECTED` instead of broadcasting without a fee.

`checkReceipt` requires a `FINALIZED` receipt whose execution result is `FINISHED_WITH_RETURN`, whose agreement is `MAJORITY_AGREE`, and which was produced by full consensus (`leader_only` false and `execution_mode` normal). `checkIntentBinding` then binds the receipt to the intent. Studio receipts do not always carry a `txDataDecoded` envelope, so the method name is recovered from `data.calldata` — the decoded form when present, otherwise the length-prefixed ASCII bytes. When no method name can be recovered at all the check stays silent, because the state readback in `resume` remains the guarantee: a successful transaction must never be reported as a mismatch merely because the envelope shape changed. Persist its returned `PendingWrite` immediately. `resume` only polls the existing hash and reads state; it never sends another transaction. Timeout or a readback problem retains the pending record. The application must also persist a `SUBMITTING` marker before calling `submit`, so a browser crash before receiving a hash requires manual reconciliation instead of a blind retry.

## Business data

`Book.input.members[i]` defines bit `1<<i`. `accepted.rows[mask-1]` is the accepted total price for that coalition. `proof.costs[0]` is zero. `proof.numerators[i] / proof.denominator` is the exact share in minor units; `proof.charges[i]` is the actual signed instruction in integer minor units. Divide a charge by 100 only for currency display, never for protocol arithmetic.

`proof` is a discriminated union: `REVIEW` has unresolved masks; nonmonotone `BLOCKED` has decreases; calculated `READY`/`BLOCKED` has shares and blockers. Do not assume every `BLOCKED` record contains charges. Pre-assessment and pre-assessment cancellation have no findings or proof. The allocation hash may exist on `REVIEW`/`BLOCKED` but cannot be approved.

## Error mapping

| Source | Codes | User action |
| --- | --- | --- |
| Input | TAG, INPUT_SCHEMA, TEXT_BOUND, JSON_BOUND, DUPLICATE_JSON_KEY, CURRENCY, ADDRESS, MEMBER_COUNT, DUPLICATE_NAME, DUPLICATE_WALLET | correct the draft before sealing |
| Identity | OWNER_MUST_BE_MEMBER, MEMBER_ONLY | connect the named wallet |
| Conflict | ID_CONFLICT, STALE_REVISION, ALREADY_APPROVED | read fresh state; inspect changes; require a deliberate new signature |
| State | NOT_SEALED, NOT_READY, TERMINAL, OWNER_LIMIT | use the current state or create a new corrected book |
| Semantic execution | model, JSON, schema or audit rejection; consensus failure | preserve the transaction hash; inspect execution; retry only after reconciling the original attempt |
| SDK | WRONG_NETWORK, SOURCE_MISMATCH, NOT_DEPLOYED, SIGNER_CHANGED | correct wallet or configuration; no signing until resolved |
| SDK | WAIT_TIMEOUT, BAD_RESPONSE, UNVERIFIED_RECEIPT, READBACK_MISMATCH | retain the pending intent and hash; resume or inspect; no automatic resubmission |
| SDK | REJECTED (fee schedule missing, zero or above cap; non-zero gas price) | no transaction was built; fix the network configuration and retry |
| Wallet | rejection code 4001 | show cancellation; retain the draft; no success toast |

Unknown errors keep their diagnostic message in an expandable technical area. Never infer a successful operation solely from a wallet notification, a returned hash, an `ACCEPTED` status or receipt finality without execution success.
