# Product

FairShare turns a shared-service quotation for two to four participants into a cost allocation each member can inspect and sign. It is designed for shared print runs, exhibitors and workshop organizers who need to know whether any subgroup would pay less by ordering on its own.

## The question it answers

A group orders together because ordering together is supposed to be cheaper. FairShare prices every subgroup against the same quotation, computes an exact Shapley split of the total, and then checks each subgroup's share against what that subgroup would have paid alone. If any subgroup would be better off leaving the group, the split is not presented as agreed.

## From quotation to agreement

1. A participating organizer seals the quotation and wallet roster. A named member requests assessment.
2. The leader and validators independently interpret the standalone price for every nonempty subgroup. Validators compare prices and independently audit source excerpts, subgroup scope and arithmetic.
3. The contract calculates exact Shapley shares and checks the exact and rounded allocations against every subgroup's standalone price. If the benchmark fails, the contract searches for a nonnegative minor-unit split that preserves the total and satisfies every subgroup limit. If none exists the quote is blocked. Incomplete quotes go to review.
4. In `READY`, each named wallet approves the digest of the same exact split. All signatures are required for `COMMITTED`. A member can cancel before commitment.

## The workspace

The browser workspace lets you compare the benchmark against the selected split, inspect an individual subgroup, and open the stored examples. Example controls work offline and are labelled as such. Live books use latest-final state and never substitute offline data.

## States a user can reach

| State | Meaning for the user |
| --- | --- |
| `SEALED` | The quotation and roster are fixed; nothing has been priced yet |
| `REVIEW` | A price term was missing or ambiguous; the quote needs a corrected quotation |
| `BLOCKED` | No nonnegative split keeps every subgroup at or below its standalone price |
| `READY` | An exact split exists and can be signed by each named wallet |
| `COMMITTED` | Every named wallet approved the same split |
| `CANCELLED` | A member withdrew before commitment; history is preserved |

## What is deliberately out of scope

Supplier authenticity, price enforceability, procurement, invoicing and payment. The protocol records agreement about how a quoted total should be divided; it does not move money or vouch for the supplier.
