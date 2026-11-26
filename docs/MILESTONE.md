# Milestone

## Position

`fairshare-1` is the first release of the FairShare protocol on Stable Studionet. It delivers the complete quotation-to-commitment path: seal, assess, approve, cancel, plus the read views and the shared validation layer.

## Delivered

| Area | Status | Evidence |
| --- | --- | --- |
| Contract source with full state machine | delivered | `contracts/fairshare.py` |
| Exact Shapley arithmetic and integer rounding | delivered | `tests/test_contract.py` |
| Coalition benchmark and stable-integer fallback | delivered | `tests/test_contract.py` |
| Consensus boundary with independent audit prompt | delivered | `contracts/fairshare.py` |
| SDK types, validation and integration client | delivered | `sdk/types.ts`, `sdk/validation.ts`, `sdk/client.ts` |
| Deployment with single address resolution | delivered | `scripts/deploy.ts`, `deployment.json` |
| Read-only live verification | delivered | `scripts/verify.ts`, `scripts/milestone.ts` |
| Live acceptance sequence | delivered | `scripts/live.ts` |
| Stored examples derived from contract arithmetic | delivered | `examples/offline-fixtures.json` |
| Browser workspace | delivered | repository `src/` workspace |

## Deployment record

`deployment.json` is the release record. It carries the protocol identifier, network, chain ID, RPC endpoint, SDK version, contract source path, verified address, explorer link, source digest, deployment transaction and timestamp. While the address field is null the status is `NOT_DEPLOYED` and every writer refuses to run.

Current release record:

| Field | Value |
| --- | --- |
| Protocol | `fairshare-1` |
| Network | Stable Studionet, chain 61999 |
| Address | `0x6587663A7F5e2fBe74e0AFF34E8B1Cfb33CF8711` |
| Source SHA-256 | `ac787b1e42f62a5d86de6db352ad314a5c53f555c8fe323d64e97685886e211d` |
| Deployment transaction | not recorded; the contract was broadcast outside this repository |
| Recorded at | 2026-11-26T13:32:12Z |

Two writers touch the file: `scripts/deploy.ts` for a deployment this repository performs, and `scripts/record.ts` for a contract deployed elsewhere. Both rewrite it wholesale from the chain, so a diff of that file is a complete account of address changes.

## Live verification gates

A release is considered verified on a live network when all of the following hold, each produced by a read-only command against the configured address:

1. The deployed source digest equals `sourceSha256` recorded in `deployment.json`.
2. The on-chain `protocol` view reports version `fairshare-1`, `max_members` 4 and `currency_decimals` 2.
3. A book sealed through `scripts/live.ts` reaches `COMMITTED` with approvals from every named wallet.
4. A rejected call such as approving twice or approving a non-ready book finalizes with its documented error code.
5. `scripts/milestone.ts` reports the expected state distribution for the local signer.

## Known limits

- The protocol covers up to four members and complete monotone price tables.
- The stable-integer fallback selects the first feasible vector in roster order and can be sensitive to that order.
- Independent interpretation can still share a correlated model error across leader and validators.
- Supplier authenticity, price enforceability, procurement and payment remain outside the protocol.

## Next

- Wider roster support once the solver is generalised beyond four coordinates.
- Operator tooling for rotating a quotation without resealing the roster.
- Additional browser inspection views for blocker witnesses.
