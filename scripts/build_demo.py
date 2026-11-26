"""Regenerates the local split preview in examples/demo-book.json from the contract.

    python3 scripts/build_demo.py

The preview is derived, not hand written, so it cannot drift from the quotation it
describes. It is not chain state: the live book produced by assessment is what a
reader should trust once it exists.
"""

import json
import pathlib

from _load import load_contract

ROOT = pathlib.Path(__file__).resolve().parents[1]
TARGET = ROOT / "examples" / "demo-book.json"


def rows_from_quotation(quotation: str):
    """Reads every standalone figure the sample quotation states."""
    import re

    labels = [
        "the organiser alone",
        "the studio alone",
        "the venue alone",
        "the organiser and the studio together",
        "the organiser and the venue together",
        "the studio and the venue together",
        "all three together",
    ]
    masks = [1, 2, 4, 3, 5, 6, 7]
    rows = []
    for label, mask in zip(labels, masks):
        match = re.search(r"Serving " + re.escape(label) + r":\s*([0-9]+\.[0-9]{2})", quotation)
        if not match:
            raise SystemExit("missing price for: " + label)
        rows.append(
            {
                "mask": mask,
                "status": "KNOWN",
                "cost": int(round(float(match.group(1)) * 100)),
                "quote": "Serving " + label + ": " + match.group(1) + ".",
            }
        )
    return rows


def main():
    fairshare = load_contract()
    document = json.loads(TARGET.read_text(encoding="utf-8"))
    rows = rows_from_quotation(document["specification"]["quotation"])
    rows.sort(key=lambda r: r["mask"])
    accepted = {"rows": rows}
    proof = fairshare.derive(accepted, len(document["specification"]["members"]))

    document["accepted"] = accepted
    document["preview"] = {
        "provenance": "DERIVED_FROM_SAMPLE_QUOTATION",
        "note": "Computed by contracts/fairshare.py from the quotation above. Not chain state.",
        "status": proof["status"],
        "method": proof.get("method"),
        "denominator": proof.get("denominator"),
        "numerators": proof.get("numerators"),
        "charges": proof.get("charges"),
        "costs": proof.get("costs"),
        "blockers": proof.get("blockers"),
        "rounding_order": proof.get("rounding_order"),
    }
    TARGET.write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        "preview %s · charges %s · total %s"
        % (proof["status"], proof.get("charges"), proof.get("costs", [None])[-1])
    )


if __name__ == "__main__":
    main()
