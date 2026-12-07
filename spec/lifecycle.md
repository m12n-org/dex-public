# The Dex Lifecycle Specification

Version 0.2, draft. Adds opt-in final-outcome enforcement (FINAL-1 to FINAL-5)
and its attributed human waiver (EVIDENCE-3).

This page says what a Dex lifecycle guarantees, as rules a runtime either keeps
or does not. It is written from the reference implementation: every rule here
describes what Dex does today, and the [conformance matrix](conformance.md)
names the test that holds Dex to it, or says that nothing checks it yet. The
record formats the rules mention are in [Receipts and records](receipt.md).

## Status and scope

- **A draft.** Version 0.1 is the first writing-down of rules that lived in
  code, prompts and reference pages. A rule changes only with a new version
  and a note of what changed.
- **Rules, not instructions.** How an agent is told to work (the prompts, the
  audits, the review checklist) is not part of this. A rule is here only when
  Dex enforces it in code or records it in a file another program can read.
- **Not covered:** the model router, the orchestrator, maintenance, the
  standalone loops and DexCode's own contracts. A capability (a repair, a
  refinement or a QA pass started by name) is a run of its own and not a phase
  of a lifecycle: [The capability manifest](capability.md) gives the format of
  the file that registers one, and no rule here is about its runs. Where a
  section leaves something out, it says so.

## Conventions

The words `MUST`, `MUST NOT`, `SHOULD`, `SHOULD NOT` and `MAY` are used as RFC
2119 defines them.

Each rule has a stable identifier, in bold at its start, and a conformance
level in brackets. An identifier is never reused: a withdrawn rule keeps its
identifier and is marked withdrawn.

The three levels build on each other:

| Level | Covers |
| --- | --- |
| `core` | The phases, completion, waivers and skips, gate receipts, the journal of events, and the safety of the records |
| `review` | The Review phase's gate: the tier policy, clean waves, credit, the sealed criteria and the review receipt |
| `evidence` | The records a person reviews afterwards: what an agent claimed against what was verified, the decisions register and the run record |

A runtime that claims `review` keeps every `core` rule too, and one that claims
`evidence` keeps all three.

## Objects

The words are the shared vocabulary of Dex and DexCode
(Concepts).

| Object | Is |
| --- | --- |
| Project | A repository Dex works in, and its settings |
| Lifecycle | One ticket or prompt taken through the seven phases to a pull request that is ready to merge |
| Run | Any recorded execution. A lifecycle is one kind of run |
| Session | One coding-agent conversation. A lifecycle has one for each phase, or one for all of them |
| Phase | One of the seven steps of a lifecycle |
| Wave | One independent review pass inside the Review phase |
| Receipt | A record that something happened and may be relied on: a completion receipt, a gate receipt, a review receipt |
| Waiver | A recorded decision to end a phase, or pass over a gate, without the gate passing |
| Decision | A call the lifecycle made that no person reviewed at the time, kept for the person to review |
| Handle | `<project>#<ticket>`, the name a person uses for a lifecycle |

**RUN-1** [core] Every run MUST have an identifier that is unique on the
machine and a directory named by it. The directory holds the run's journal of
events, one file, and what the run was started with.

## Phases

**PHASE-1** [core] A lifecycle MUST have exactly seven phases, numbered 0 to 6
in every record: Setup (0), Plan (1), Build (2), Review (3), Verify (4), Pull
request (5) and Follow-through (6). The number 7 marks a finished lifecycle. It
is not a phase, and nothing runs in it.

Text for a person gives the name first and counts from one ("Review, 4 of 7").
Records use the numbers.

### Completion

A phase ends in one of two ways: its gates pass and the agent presents the
receipt Dex authorized, or a control ends it and the record says the gates did
not pass ([Waivers, skips and overrides](#waivers-skips-and-overrides)).

When a phase starts, Dex writes a completion expectation: the lifecycle, the
phase and a random generation. The agent is given a command that writes the
matching completion receipt. Both records are in
[Receipts and records](receipt.md#completion-expectation-and-receipt).

**PHASE-2** [core] A phase MUST NOT complete as passed unless a completion
receipt is present that was issued for that lifecycle, that phase and the
current generation. The acknowledgement an agent prints (`PHASE_3_COMPLETE` and
the like) is for logs and MUST NOT advance a phase by itself.

**PHASE-3** [core] A completion receipt MUST equal its expectation in every
field, and it MUST be consumed when it is used: the expectation and the receipt
are removed together. A receipt for a generation that was consumed, abandoned
or replaced MUST NOT authorize any later completion, even when the record is
otherwise well formed.

**PHASE-4** [core] The command that writes the completion receipt MUST NOT be
shown to the agent before the phase has had its minimum number of audits. The
minimum is 1 unless a setting or an override changes it.

An audit is one stop of the agent in a phase: the runtime shows the phase's
audit, the agent works on what it finds and stops again. A limit on audits
pauses the lifecycle for a person. Neither the limit nor the text of an audit
is part of this specification.

### Gates of each phase

A valid completion receipt is necessary and not sufficient. Each phase also has
a gate the runtime checks itself.

**PHASE-5** [core] Setup MUST NOT complete until setup has been marked done for
the lifecycle.

**PHASE-6** [core] Plan MUST NOT complete until the plan has been approved and
the approved criteria have been sealed ([Criteria](#criteria)). An approval the
runtime gave itself is a waiver and is recorded as one (**WAIVER-6**).

**PHASE-7** [core] Build MUST NOT complete until it has been marked ready. In a
lifecycle that has a Review phase, Build also MUST NOT complete unless the
sealed criteria are still the approved ones and a risk tier has been selected
for the current scope under the current review policy.

**PHASE-8** [review] Review MUST NOT complete as passed without a review receipt
that is valid for the current tree, the sealed criteria and the review policy
(**REVIEW-9**).

**PHASE-9** [core] Verify, Pull request and Follow-through MUST NOT complete
while the lifecycle's gates are marked stale (**RECEIPT-8**). The mark is
cleared by a passing receipt for the tree, by a waiver recorded after the mark,
or, where the project says continuous integration is the gate, by green checks
on the head in Follow-through. In that last case Verify and Pull request hold
the mark and leave it to Follow-through.

**PHASE-10** [core] Follow-through MUST NOT complete while a reply the lifecycle
posted to a reviewer claims a fix that its commit does not show: a commit on
the branch, newer than the comment, that changed the file the comment was
about or a file the reply names with a reason.

**PHASE-11** [core] A lifecycle MUST NOT be treated as finished unless a terminal
proof for it is valid. A lifecycle whose record says 7 with no valid proof stays
inert: no coding agent is started for it, and it is not reported as complete.
The one control it takes is a jump to its last phase, which MUST leave it
there paused, with its proof retired and the phase recorded as `invalidated`,
and MUST be refused once the proof is valid.

### Outcomes

**OUTCOME-1** [core] A phase that a control ends MUST be recorded as an outcome,
`waived` or `skipped`, with who recorded it, a generation and a reason, and the
control is not cleared as applied until that record is written. A phase that
passed SHOULD be recorded the same way, as `completed`; `completed` is written
only for a phase that ended under **PHASE-2**. `invalidated` records that an
earlier outcome of the phase no longer stands.

**OUTCOME-2** [core] An outcome MUST be recorded at most once for a phase and a
generation. Recording the same outcome again changes nothing. A different
outcome for the same phase and generation MUST be refused.

### Final outcome

**FINAL-1** [core] Final-outcome enforcement MUST be opt-in. The default mode
is `report`, which reports the decision without holding completion; `off`
skips the check. A lifecycle MUST retain its launch's mode rather than take
a later edit of its checkout's configuration as authority to disable it.

**FINAL-2** [core] Under `enforce`, Plan MUST seal the intended pull-request
base before completing. The base is the plan's named base, the recorded
parent branch, or the default branch, in that order, not the pull request's
observed base. A later change to the base on record MUST NOT replace the seal.

**FINAL-3** [review] Under `enforce`, a missing, linked, unreadable or changed
deferred-criteria record MUST NOT remove the requirement to check it. The
requirement MUST be held outside that record, and the record MUST match the
digest kept when Review wrote it. A required deferred criterion MUST remain
unresolved until its owner's evidence settles it, an authorised amendment
withdraws it, or the approved delivery scope excludes it.

**FINAL-4** [core] Under `enforce`, both terminal paths MUST refuse ordinary
completion when the final outcome is unverified. A fact that cannot be read
MUST pause the lifecycle without reporting success. A verified decision MUST
still bind the completion generation, criteria, head and tree under the
transition lock before the completion receipt is consumed. A changed binding
MUST NOT be used as a pass. A ready-for-review goal MUST NOT acquire a merge
requirement.

**FINAL-5** [evidence] Only the person MAY waive the whole final-outcome
check. An agent's waiver MUST be refused. The waiver MUST be attributed in
the decisions register, MUST NOT waive other completion gates, and the
completion MUST report `waived`, not `verified`. A routine refusal or pause
from the Stop hook MUST use a structured response with exit 0, not an error
exit reserved for a failed state operation.

### A running lifecycle

**RUNTIME-1** [core] A lifecycle in phases 0 to 6 that is not paused, stopped or
finished MUST have a live coding-agent process, a held claim that one is
starting, or a pending control that will resume, move or complete it. Dex's
invariant 1 decides this.

**RUNTIME-2** [core] A lifecycle that has a runtime record MUST have valid
metadata. Dex's invariant 2 decides this.

## Waivers, skips and overrides

A person can always end a phase or pass over a gate, and an agent can when the
safe choice is clear. What the rules below fix is the record: nothing that was
passed over is ever written down as passed.

**WAIVER-1** [core] A control that marks the current phase done MUST record that
phase as `waived`. A control that jumps forward MUST record every phase it
crosses as `skipped`. Neither MUST be recorded or journaled as `completed`: the
events are `phase.waived` and `phase.skipped`.

**WAIVER-2** [core] Every waiver MUST name its source and a reason. A waiver's
source is `agent` or `human`; `orchestrator` is a source only for the plan
approval the orchestrator gives, and `dexcode-assistant` only for the plan
approval DexCode's assistant gives under a member's delegation. The reason is one line of 1 to 500 characters.
A phase recorded as waived or skipped names who recorded it and a reason too
(**OUTCOME-1**). Dex's invariant 5 decides both.

**WAIVER-3** [core] A waiver or an override that names a gate the runtime does
not have MUST be refused. Nothing is recorded for it.

**WAIVER-4** [core] The review's wave budget and its choice of a second model
MUST NOT be waivable. They can be changed by an override; a waiver ends a
phase, and neither is a gate a phase passes.

**WAIVER-5** [core] Inside a lifecycle, a control recorded as the person's MUST
carry the person's own words as a quote. Without the quote it MUST be refused.
The record says who decided; it does not prove it
([Integrity](#integrity)).

**WAIVER-6** [core] When the runtime approves a plan nobody answered, or the
orchestrator approves it, that approval MUST be recorded as a waiver of the
plan's approval, and Plan MUST end `waived`, never `completed`.

**WAIVER-7** [review] A review that completes on fewer clean waves than its tier
requires MUST end Review as `waived`. The lower target is an attributed
override, and the review receipt is bound to it (**REVIEW-3**).

An override changes an operational default for a phase or a lifecycle: a
timeout, a budget, a count. It is recorded with the same source and reason as a
waiver and can carry an expiry. Which defaults exist is not part of this
specification.

## Review

Review is a loop of waves. Each wave is a fresh, independent pass over the
change. The gate is a number of clean waves that depends on how risky the
change is.

### Tier policy

A change has a risk tier: `trivial`, `small`, `normal` or `complex`. The tier
is selected at the end of Build and can move during Review.

**REVIEW-1** [review] The clean waves a tier requires MUST be: `trivial` 1,
`small` 1, `normal` 2, `complex` 3.

**REVIEW-2** [review] The policy MUST be the same for every repository. Its
binding is the SHA-256 of the text
`review-policy-v2:small=1,normal=2,complex=3`, which is
`4eaaff707468595be67c4cc8eac6499acc2dd3535189cef672ace369fc22f674`. The binding
is carried in the tier selection, the review's saved state, each wave's
evidence, each row of the clean ledger and the review receipt.

**REVIEW-3** [review] A run MAY require more clean waves than its tier does. It
MUST NOT require fewer, except through an override of the clean-wave target
that names its source and reason. A review that completes that way is recorded
under **WAIVER-7**.

**REVIEW-4** [review] A surface the project declared as sensitive MUST be
reviewed at `complex`. A lower selection and a later lowering of the tier MUST
both be refused for it. Every other floor the runtime measures from the change
is advice.

### Wave budget

**REVIEW-5** [review] The waves a tier may spend MUST default to: `trivial` 2,
`small` 3, `normal` 6, `complex` 9. A wave that earns clean credit does not
spend the budget. The waves charged, less the ones the budget does not count,
MUST NOT exceed the budget or an override of it. Dex's invariant 4 decides
this.

**REVIEW-6** [review] Spending the budget MUST pause the review. It MUST NOT
discard clean credit already earned, and it MUST NOT complete the gate.

### Clean waves and credit

A wave ends with one result: `CLEAN`, `NOTES:N`, `MECHANICAL:N`,
`FINDINGS_FIXED:N`, `FINDINGS:N`, `BLOCKED:reason`, `CHURN:reason`, an
escalation to a higher tier or a de-escalation to a lower one. With it the wave
writes an evidence manifest ([Receipts and records](receipt.md#wave-evidence)).

**REVIEW-7** [review] Clean credit MUST be earned only by a wave whose result is
`CLEAN`, `NOTES:N` or a de-escalation. A `CLEAN` or `NOTES:N` result MUST be
accepted only when the wave verified no finding and applied no fix, its
deterministic checks and its verifier passed, and every approved criterion is
`met`, or `not_applicable` for one a later phase owns. A criterion marked
`not_met` or `blocked` keeps the wave from counting. A result that moves the
tier, up or down, MUST come from a wave whose verifier passed and that applied
no fix.

**REVIEW-8** [review] Credit MUST change as follows.

| Event | Credit |
| --- | --- |
| A wave earns credit under **REVIEW-7** | One more |
| A wave fixes verified findings, or leaves them for the lifecycle | One less, and none below zero |
| A wave applies only a deterministic autofix (`MECHANICAL:N`) | Kept; the wave earns none |
| A wave stops on a blocker without changing the tree | Kept |
| A wave is cut off by a pause, a timeout or a failure of the coding agent | Kept; the wave earns none |
| `CHURN`, an escalation to a higher tier, or a clean wave that changed the tree | Reset to zero |

**REVIEW-9** [review] The review receipt MUST bind the tier, the clean waves
required and earned, the fingerprint of the tree, a hash of the clean ledger,
the criteria binding, the policy binding and, when fewer clean waves were
required than the tier asks, the override that allowed it. It is valid only
while each of those still matches: the tree has not changed since the last clean wave
reviewed it, the ledger is the one that was hashed, the criteria are the sealed
ones and the policy is the current one.

**REVIEW-10** [review] When the criteria a wave was given are missing, changed,
out of date or only partly covered by its evidence, the review MUST pause and
the wave MUST earn no credit.

**REVIEW-11** [review] Clean credit that is rejected afterwards MUST leave the
ledger, and the review receipt it supported MUST be revoked. The rejected wave's
proof MUST be kept unchanged, beside a record of who rejected it and why.

### Waves

**REVIEW-12** [review] A wave MUST NOT advance the lifecycle. When a wave's own
conversation ends, the phase does not change and no next phase starts.

**REVIEW-13** [review] The risk assessment that selects a tier MUST NOT count as
a clean wave, and an assessment that changed the checkout MUST be rejected.

**REVIEW-14** [review] While Review holds the lifecycle for a wave, one of these
MUST be true: a wave's process is alive, a wave is waiting in the machine's
review queue, or a wave reported a result within the hold's window. Dex's
invariant 3 decides this.

Not specified here: what a wave checks, how many reviewers it runs, the second
model a completing wave may run on, and the queue that admits waves on a busy
machine.

## Criteria

The criteria are what the plan was approved to deliver: objectives, acceptance
criteria, verification requirements and settled decisions
([Receipts and records](receipt.md#criteria)).

**CRITERIA-1** [review] The criteria MUST be sealed before Plan completes: the
SHA-256 of the approved criteria, as canonical JSON, is recorded with a
revision number that starts at 1. The sealed hash is the criteria binding that
**REVIEW-9** and **REVIEW-10** check.

**CRITERIA-2** [review] A change to sealed criteria MUST be made as an amendment
that produces a new revision. The revision it replaces MUST be kept, and the
amendment MUST be logged with what changed, who decided, their quoted words
and when. Sealed criteria are never edited in place.

**CRITERIA-3** [review] An agent acting on its own authority MAY add a
requirement or tighten one. It MUST NOT relax, reword or withdraw a requirement,
or settle a decision. Those need the person or the orchestrator: a command the
person types at their own terminal, outside any coding agent, or a quote of
their words that the runtime finds in what they sent to the lifecycle.

**CRITERIA-4** [review] An item an amendment set MUST change again only through
an amendment that names the earlier one and has at least its authority: the
person can supersede anyone, the orchestrator can supersede the agent, and
nobody can supersede a decider above them.

**CRITERIA-5** [review] An amendment MUST be refused while a review loop is
running for the lifecycle.

**CRITERIA-6** [review] An amendment that adds or tightens a requirement MUST
reset clean credit to zero. One that clarifies, relaxes or withdraws a
requirement, or settles a decision, MUST keep it.

**CRITERIA-7** [review] A plan that is approved again MUST get a new seal: the
revision goes up, and the tier selection, the review's saved state, the clean
ledger and any review receipt from the earlier seal are cleared.

## Gate receipts

A gate is a heavy command a project runs to prove a tree: its test suite, its
build, its full check. Every run of one leaves a receipt
([Receipts and records](receipt.md#gate-receipt)).

**RECEIPT-1** [core] Every gate run that ends MUST write a receipt holding the
command, the fingerprints of the commit and of the working tree it ran on, a
fingerprint of the environment, the exit status, and whether the tree held
still while it ran.

**RECEIPT-2** [core] A receipt MUST answer for a tree only when both of its tree
fingerprints equal that tree's and the tree held still during the run. A result
from a tree that moved is kept and never answers.

**RECEIPT-3** [core] When a lookup names an environment, a receipt MUST answer
only if it recorded the same environment fingerprint. A receipt with no
environment fingerprint MUST NOT answer such a lookup.

**RECEIPT-4** [core] A run that was stopped by a signal or by its deadline MUST
NOT answer as a pass or as a failure. It says nothing about the tree.

**RECEIPT-5** [core] A receipt MUST answer by its command and not by the name it
was recorded under. A name stands for the commands that ran under it, and the
name of the project's complete gate also stands for the commands the project
declares as that gate.

**RECEIPT-6** [core] When several receipts answer, the newest result on the tree
MUST be the answer: a pass after a failure on the same tree is a pass, and a
failure after a pass is a failure.

**RECEIPT-7** [core] A gate that is skipped because a receipt answered MUST be
journaled as reused, with the three fingerprints and the receipt it rests on.

**RECEIPT-8** [core] The lifecycle's gates MUST be marked stale, and the mark
journaled, when a merge or a rebase moves the head after any gate ran, and when
a commit in Verify, Pull request or Follow-through follows a passing complete
gate and changes a path the project has not declared insensitive to the gate.

What a receipt proves: that this command ended with this status on this tree in
this environment. It does not prove the command tests what matters, and it is
not signed ([Integrity](#integrity)).

## Events

A run's journal is a file of events. Events are small records of state
changes; detailed output belongs in the run's log.

**EVENT-1** [core] The journal MUST be appended to and never rewritten. Each line
MUST be one JSON object with these fields: `id`, `run_id`, `sequence`, `type`,
`company_slug`, `project_slug`, `repo`, `phase`, `severity`, `message`, `data`
and `created_at` ([Receipts and records](receipt.md#event)).

**EVENT-2** [core] `sequence` MUST start at 1 and rise by one with each event of
a run. `id` MUST be unique in the journal. A reader that receives an event
twice can drop the repeat by its `id`.

**EVENT-3** [core] Credentials MUST be removed from an event's `message` and
`data` before it is written.

**EVENT-4** [core] A phase MUST be journaled when it starts (`phase.started`) and
when it ends: `phase.completed` for a phase that passed, `phase.waived` or
`phase.skipped` for one that ended under a waiver or was crossed by a jump, and
`phase.failed` otherwise. Each of them MUST carry the phase's name as
`phase.started` gave it. One that a control recorded (**WAIVER-1**) also
carries the outcome, the reason and the source.

**EVENT-5** [core] A gate run MUST be journaled when it queues, when it starts
and when it ends. A gate cancelled while it waits journals only that it queued.

A failure to write an event, a log line or an artifact does not fail a run once
its directory exists. Which other event types a runtime emits is not specified
here.

## Records for review

These rules are about what a person, or another program, reads after the work
to judge it.

**EVIDENCE-1** [evidence] Every stop of a lifecycle's lead agent in phases 0 to 6
MUST be journaled once as a claim (`phase.claim`), with the audit count, whether
the exact receipt was presented and valid, and what the runtime did with it. A
wave's stops MUST NOT be journaled as claims.

**EVIDENCE-2** [evidence] The first independent check of a completed phase's
claim MUST be journaled once for each kind of check (`phase.verified`): the
first accepted wave after Build, and the first complete gate that ran to its end
in Review or Verify. A gate that was stopped is not a check.

**EVIDENCE-3** [evidence] When an agent overrides a default, waives a gate, marks
a phase done or jumps forward on its own authority, the call MUST be added to
the lifecycle's decisions register. The same control from the person adds
nothing, except a waiver of the final-outcome check under **FINAL-5**, which
MUST be listed even when the person made it.

**EVIDENCE-4** [evidence] The decisions register MUST be a private file. A read
MUST refuse a register that is a link, belongs to another user or is readable
by others, and MUST leave out any entry that does not read back as valid.

**EVIDENCE-5** [evidence] A run record of a repair or refine pass MUST begin with
its status, command, mode, scope, project, revision, the Dex version, the start
time and the run. The status is `in-progress` until the run ends, then exactly
one of `complete`, `partial` or `blocked`
([Receipts and records](receipt.md#run-record)).

**EVIDENCE-6** [evidence] A run record still `in-progress` when the conversation
its launcher started ends MUST be set to `partial`, with the reason.

## Integrity

**INTEGRITY-1** [core] A record that authorizes something (a completion
expectation or receipt, a review receipt, an override, a waiver) MUST be a
regular file that belongs to the user and that no other user can read or
write. A link, another owner, a wider mode or a malformed record MUST be read
as no authorization.

**INTEGRITY-2** [core] When a check of a lifecycle's state cannot read or trust
a record it depends on, it MUST report that result as unknown. Unknown MUST NOT
be reported as a pass. This is how each of Dex's invariants is decided.

What the chain of bindings does: it stops a lifecycle drifting into a false
pass. A wave that reviewed the wrong scope, resumed against changed criteria,
reused a stale result or lost a finding between conversations ends in a pause
with no credit, and the record names the binding that did not match.

What it does not do: it does not defend against an agent that sets out to
defeat it. The hashes are unkeyed, the code that computes them is readable, and
every record is written by one user. A process running as that user could
write any of them. The source on a waiver or an amendment records who decided
and does not prove it. Treat the chain as protection against a confused agent,
not a hostile one, and keep a person's review on the pull request.

## Project context

**CONTEXT-1** [core] Every repository path that the project's context files name
MUST exist: the paths of each active memory entry and of the architecture
notes. Paths outside the repository are listed and not counted. Dex's
invariant 6 decides this.

## What conformance means

A runtime conforms to a level when it keeps every rule of that level and of the
levels below it. The [conformance matrix](conformance.md) has one row for each
rule: its level, and what checks it in the reference implementation. A rule
with no check is still a rule; the matrix says so, so that the gap is visible.
