# Conformance matrix

Version 0.2, draft. One row for each rule of the
[lifecycle specification](lifecycle.md): its level, and whether the reference
implementation checks it. A rule that nothing checks yet is still a rule; it is
listed so that the gap is visible.

| Rule | Level | Checked |
| --- | --- | --- |
| RUN-1 | core | checked |
| PHASE-1 | core | checked |
| PHASE-2 | core | checked |
| PHASE-3 | core | checked |
| PHASE-4 | core | checked |
| PHASE-5 | core | checked |
| PHASE-6 | core | checked |
| PHASE-7 | core | checked |
| PHASE-8 | review | checked |
| PHASE-9 | core | checked |
| PHASE-10 | core | checked |
| PHASE-11 | core | checked |
| OUTCOME-1 | core | checked |
| OUTCOME-2 | core | checked |
| FINAL-1 | core | checked |
| FINAL-2 | core | checked |
| FINAL-3 | review | checked |
| FINAL-4 | core | checked |
| FINAL-5 | evidence | checked |
| RUNTIME-1 | core | checked |
| RUNTIME-2 | core | checked |
| WAIVER-1 | core | checked |
| WAIVER-2 | core | checked |
| WAIVER-3 | core | checked |
| WAIVER-4 | core | checked |
| WAIVER-5 | core | checked |
| WAIVER-6 | core | checked |
| WAIVER-7 | review | checked |
| REVIEW-1 | review | checked |
| REVIEW-2 | review | checked |
| REVIEW-3 | review | checked |
| REVIEW-4 | review | checked |
| REVIEW-5 | review | checked |
| REVIEW-6 | review | checked |
| REVIEW-7 | review | checked |
| REVIEW-8 | review | checked |
| REVIEW-9 | review | checked |
| REVIEW-10 | review | checked |
| REVIEW-11 | review | checked |
| REVIEW-12 | review | checked |
| REVIEW-13 | review | checked |
| REVIEW-14 | review | checked |
| CRITERIA-1 | review | checked |
| CRITERIA-2 | review | checked |
| CRITERIA-3 | review | checked |
| CRITERIA-4 | review | checked |
| CRITERIA-5 | review | checked |
| CRITERIA-6 | review | checked |
| CRITERIA-7 | review | checked |
| RECEIPT-1 | core | checked |
| RECEIPT-2 | core | checked |
| RECEIPT-3 | core | checked |
| RECEIPT-4 | core | checked |
| RECEIPT-5 | core | checked |
| RECEIPT-6 | core | checked |
| RECEIPT-7 | core | checked |
| RECEIPT-8 | core | checked |
| EVENT-1 | core | checked |
| EVENT-2 | core | checked |
| EVENT-3 | core | checked |
| EVENT-4 | core | checked |
| EVENT-5 | core | checked |
| EVIDENCE-1 | evidence | checked |
| EVIDENCE-2 | evidence | checked |
| EVIDENCE-3 | evidence | checked |
| EVIDENCE-4 | evidence | checked |
| EVIDENCE-5 | evidence | checked |
| EVIDENCE-6 | evidence | checked |
| INTEGRITY-1 | core | checked |
| INTEGRITY-2 | core | checked |
| CONTEXT-1 | core | checked |

## What is not checked yet

Every rule names a check. Several rows name a test that covers part of a rule.
The ones worth knowing:

- **EVENT-4** is checked for the waived and skipped events and their phase
  names. Nothing asserts that every phase start and every failed phase is
  journaled.
- **REVIEW-3** is checked for a lowered target that an override allows. The
  refusal of a target below the tier's with no override is in the code, and
  this matrix names no test for it.
- **RUN-1** is checked for the directory, the journal and two runs getting
  different IDs, not for uniqueness in general.

## What the specification leaves out

- **Rules about capabilities.** [The capability manifest](capability.md)
  gives the format of the file that registers a capability, and what its
  reader refuses. It has no numbered rules, so this matrix has no rows for it:
  what a capability's run guarantees (its record, the checkout it may not
  change, the events it declares) is not written as rules yet.
- **Formats that are bound but not stable:** the clean ledger, the tier
  selection, the review's saved state and the terminal proof
  ([Receipts and records](receipt.md#not-on-this-page)).
