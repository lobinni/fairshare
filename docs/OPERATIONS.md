# Operator guide

Everything below targets the live contract. No step reads a stored result and no step substitutes an offline book for chain state.

## 1. Prerequisites

- Node.js 22 or newer for the TypeScript scripts.
- Python 3.12 or newer for the contract test suite.
- A funded Stable Studionet account for deployment only.
- The SDK dependency installed once: `npm install genlayer-js@2.0.0-rc.3`.

## 2. Configure

Copy `.env.example` to a local environment file and fill in `STUDIO_PRIVATE_KEY`. Keep `ENABLE_DEPLOY` empty unless you intend to redeploy.

The repository already carries a live record:

| Field | Value |
| --- | --- |
| `status` | `DEPLOYED` |
| `address` | `0x6587663A7F5e2fBe74e0AFF34E8B1Cfb33CF8711` |
| `chainId` | `61999` |
| `sourceSha256` | `ac787b1e42f62a5d86de6db352ad314a5c53f555c8fe323d64e97685886e211d` |

A fresh clone therefore starts configured. If you deliberately empty the address and set `status` to `NOT_DEPLOYED`, the workspace shows an empty state instead of inventing data.

## 2a. Recording a contract deployed outside this repository

```
npx tsx scripts/record.ts
```

Read only. It fetches the deployed source, hashes it, compares the digest with `contracts/fairshare.py`, and rewrites `address`, `explorer`, `sourceSha256` and `updatedAt` in `deployment.json`. If the digests differ it refuses to write, because every later verification would fail.

`deployTransaction` stays null when the deployment was not broadcast by `scripts/deploy.ts`; that is an honest blank, not a missing value.

## 3. Deploy

```
ENABLE_DEPLOY=STABLE_STUDIONET_61999 npx tsx scripts/deploy.ts
```

The script refuses to run without the guard variable, hashes `contracts/fairshare.py`, resumes a pending broadcast instead of re-deploying, waits for a `FINALIZED` receipt, verifies that the deployed source matches the local digest, and then writes the address into `deployment.json` and `artifacts/deployment.json`.

If the process stops mid-flight, `artifacts/deployment-pending.json` records the outstanding hash. Reconcile the wallet before retrying; the script will never broadcast a second deployment for the same source.

## 4. Verify without signing

```
npx tsx scripts/verify.ts
npx tsx scripts/milestone.ts
```

To inspect a specific transaction after the fact — status, agreement, fees, leader result — pass its hash to the read-only inspector:

```
npx tsx scripts/tx.ts <transaction-hash> [<transaction-hash> ...]
```

It prints the normalized receipt and never signs or sends anything. Studio receipts carry the method name inside `data.calldata` rather than a `txDataDecoded` envelope, which is exactly what the inspector reports.

## 4a. Fees are mandatory

Every write into the contract carries a GEN fee. `studioFees` refuses to build a transaction when the published schedule is missing, zero or above the cap, so a fee-less broadcast is impossible by construction. A refusal surfaces as `REJECTED` before anything is signed.

The receipt for a correctly priced write shows a positive `fee_value` with a matching `fees_distribution`, a zero gas price, `leader_only: false` and `execution_mode: NORMAL`.

`verify.ts` re-hashes the local source, reads the deployed code back and compares digests, then reads the on-chain protocol record. `milestone.ts` additionally lists every book owned by the local signer and reports the state distribution. Neither script signs or sends a transaction.

## 5. Exercise the live contract

```
ENABLE_WRITE=STABLE_STUDIONET_61999 npx tsx scripts/live.ts
```

This runs the full sequence against the address in `deployment.json`: seal a quotation supplied for the run, assess it, and collect approvals from every named wallet until the book reaches `COMMITTED`. Each operation persists its pending hash to `evidence/live.json` before polling, so an interruption resumes the original hash rather than re-sending. Receipts are written to `evidence/receipts/`.

For a single real transaction instead of the full sequence:

```
ENABLE_WRITE=STABLE_STUDIONET_61999 npx tsx scripts/accept.ts
```

`accept.ts` reads the quotation from `examples/cooperative-print.json`, replaces the roster addresses with the signing account, seals it and waits for finalization.

## 6. Point the workspace at the deployment

The browser workspace resolves the address through the same manifest. After a successful deployment nothing else is needed. To aim a local run at a different deployment, set `VITE_FAIRSHARE_CONTRACT_ADDRESS`; to aim the scripts at a different deployment, set `FAIRSHARE_CONTRACT_ADDRESS`. Editing `deployment.json` alone retargets everything at once.

## 7. Tests

```
python3 -m unittest discover -s tests -v
npx tsx --test tests/sdk.test.ts
```

`tests/test_contract.py` exercises validation and allocation arithmetic directly and skips only the consensus entry points when `py-genlayer` is absent. `tests/sdk.test.ts` covers the shared draft validation and coalition helpers.

## 7a. Manual testing

For a walkthrough a person performs by hand — explorer checks, read-only commands, the browser workspace, then real writes and the negative paths — follow [templates/manual-test-script.md](../templates/manual-test-script.md). Record pass or fail per row, and leave a cell blank rather than guessing. The companion [templates/live-test-plan.md](../templates/live-test-plan.md) lists the same ground as a checklist with the evidence to keep.

## 8. Regenerating samples

```
python3 scripts/export_fixtures.py
python3 scripts/build_demo.py
```

The first recomputes `examples/offline-fixtures.json` from `derive()` so the stored inspector and the contract cannot drift apart. The second recomputes `accepted` and `preview` in `examples/demo-book.json` from the prepared quotation. Neither writes live state; both load the contract through `scripts/_load.py`, which supplies only the import surface the pure layers need when the GenLayer runtime is absent.

## Failure handling

| Situation | Action |
| --- | --- |
| Deployment broadcast outcome unknown | reconcile the wallet, inspect `artifacts/deployment-pending.json`, resume that hash |
| Receipt not `FINALIZED` | keep the pending record; poll again; never re-broadcast automatically |
| Source digest mismatch | the deployment belongs to another release; redeploy or restore the recorded source |
| `STALE_REVISION` on approve | re-read the book; the allocation or roster changed; require a fresh signature |
| `NO_STABLE_INTEGER` | the quote is blocked; correct the quotation and seal a new book |
| Wallet rejects with code 4001 | show the cancellation, keep the draft, do not show a success state |
