"""Rebuilds examples/offline-fixtures.json from the contract arithmetic.

    python3 scripts/export_fixtures.py

The fixtures are derived, not hand written, so the inspector and the contract
always agree. Live state is never written by this script.
"""

import json
import pathlib

from _load import load_contract

ROOT = pathlib.Path(__file__).resolve().parents[1]
TARGET = ROOT / "examples" / "offline-fixtures.json"


def main():
    fairshare = load_contract()
    document = json.loads(TARGET.read_text(encoding="utf-8"))
    for fixture in document["fixtures"]:
        proof = fairshare.derive(fixture["accepted"], len(fixture["input"]["members"]))
        fixture["proof"] = proof
        fixture["state"] = proof["status"]
        fixture["allocation_hash"] = (
            fairshare.digest(
                {
                    "version": fairshare.VERSION,
                    "book_id": fixture["id"],
                    "input_hash": fixture["input_hash"],
                    "accepted": fixture["accepted"],
                    "proof": proof,
                }
            )
            if proof["status"] == "READY"
            else None
        )
    TARGET.write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("rewrote %d fixtures in %s" % (len(document["fixtures"]), TARGET))


if __name__ == "__main__":
    main()
