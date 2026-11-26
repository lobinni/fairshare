# Evidence

Files in this directory are transcripts written by commands that talk to the network. They record what happened; they are never a source of truth for current state.

| Path | Written by | Contents |
| --- | --- | --- |
| `network.json` | maintained by hand | network parameters for the release |
| `source-verification.json` | `scripts/verify.ts` | read-only proof that the deployed bytes match the manifest digest and the local release source |
| `contract-tests.txt` | `python3 -m unittest discover -s tests -v` | full contract test transcript |
| `sdk-tests.txt` | `npx tsx --test tests/sdk.test.ts` | full SDK test transcript |
| `frontend-tests.txt` | `npx tsx --test tests/frontend.test.ts` | full frontend test transcript |
| `render-tests.txt` | `npx tsx --test tests/ssr.test.ts` | full render test transcript |
| `live.json` | `scripts/live.ts` | ordered live acceptance record, updated after each phase |
| `receipts/<operation>.json` | `scripts/live.ts` | normalized receipt for each finalized operation |

The browser writes nothing into this directory. Its operation journal lives in that browser's local storage and records its own phases and hashes.

`live.json` is updated before and after each broadcast so an interrupted run resumes the original transaction hash instead of sending a second one. Delete it only when you intend to start a fresh acceptance sequence against a new deployment.

Nothing here is generated offline, and no offline figure is copied into it.
