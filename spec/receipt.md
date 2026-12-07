# Receipts and records

Version 0.1, draft. The formats of the records the
[lifecycle specification](lifecycle.md) names. Each is given as the reference
implementation writes it today: only the fields its writer writes, with the
limits its reader enforces. The rules about what a record means are in the
specification; this page is the shape.

JSON Schemas use the 2020-12 dialect. Records that are not JSON are given as a
table of fields in the order they are written.

The records that authorize something (the completion expectation and receipt,
the override and waiver journal, the review receipt and the criteria seal) are
private files: regular files that belong to the user, with mode 0600
(**INTEGRITY-1**). A reader that finds anything else reads no record. The gate
receipt, the phase outcome ledger and the run record are written private too.

## Completion expectation and receipt

The expectation is written when a phase starts and the receipt when the agent
runs the command it was given (**PHASE-2**, **PHASE-3**). Each is a text file
of `key=value` lines, one for each field, with no repeated key, no key beyond
the ones listed and at most 4,096 bytes.

| Field | Value |
| --- | --- |
| `version` | `1` |
| `session_id` | The lifecycle's record ID |
| `mode` | `lifecycle` for a phase of a lifecycle. `standalone` and `child` are the standalone loops and the review's own children |
| `purpose` | `phase` for a phase of a lifecycle |
| `phase` | `0` to `6` |
| `generation` | 32 lowercase hexadecimal characters, random, new for every expectation |
| `issued_at` | Seconds since the epoch, when the expectation was written |
| `completed_at` | Receipt only: seconds since the epoch, not before `issued_at` |

A receipt is valid when every field it shares with the expectation is equal.
The receipt's file name carries its generation, so a receipt for an earlier
generation is a different file and is never read as the current one.

## Phase outcome

One row is appended to the lifecycle's outcome ledger when a phase is
completed, waived or skipped, or an earlier outcome is withdrawn
(**OUTCOME-1**, **OUTCOME-2**). The ledger is tab-separated text with a header
row.

| Field | Value |
| --- | --- |
| `recorded_at` | Seconds since the epoch |
| `phase` | `0` to `6` |
| `outcome` | `completed`, `waived`, `skipped` or `invalidated` |
| `source` | Who recorded it, as a short code: the Stop hook, or a control from the agent, from a prompt or from a terminal |
| `generation` | The generation of the transition that recorded it |
| `reason` | A short code, such as `gates-passed`, `plan-approval-waived`, `review-clean-passes-overridden`, `human-complete`, `agent-complete`, `human-jump` or `agent-jump` |

`source`, `generation` and `reason` are letters, digits, dots, underscores and
hyphens.

## Override and waiver

Overrides and waivers share one journal for a lifecycle, tab-separated text
with a header row. A row is never changed or removed: clearing an override
appends a row (**WAIVER-2**).

| Field | Value |
| --- | --- |
| `created_at` | Seconds since the epoch |
| `generation` | Unique for the row |
| `action` | `set`, `clear` or `waive` |
| `gate` | The gate's name, such as `review.clean-passes` |
| `value` | The value set; `-` for a clear and `waived` for a waiver |
| `scope` | `phase` or `session` |
| `phase` | `0` to `6`, or `-` for a row that is not tied to a phase |
| `source` | `agent`, `human`, `orchestrator` for the plan approval the orchestrator gives, or `dexcode-assistant` for the one DexCode's assistant gives under a member's delegation |
| `expires_at` | Seconds since the epoch, or `0` for no expiry |
| `reason` | One line, 1 to 500 characters |

## Gate receipt

One JSON object for each gate name of a lifecycle, replaced by the next run
under that name (**RECEIPT-1** to **RECEIPT-7**).

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Gate receipt",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "schema_version", "session", "gate", "command", "env_fingerprint", "exit_code",
    "duration_seconds", "queue_seconds", "checkout_fingerprint", "working_fingerprint",
    "stable", "priority_wrapper", "test_jobs", "parallelism_env", "log", "recorded_at",
    "recorded_ns", "timed_out", "rerun", "rerun_of", "flaky_confirmed"
  ],
  "properties": {
    "schema_version": { "const": 2 },
    "session": { "type": "string", "description": "The lifecycle's record ID" },
    "gate": { "type": "string", "description": "The name the run was given. A label, not what the receipt answers by" },
    "command": { "type": "array", "items": { "type": "string" }, "minItems": 1, "description": "The command's words, as they were run" },
    "env_fingerprint": { "type": "string", "pattern": "^([a-f0-9]{64})?$", "description": "Empty when the environment could not be fingerprinted" },
    "exit_code": { "type": "integer", "minimum": 0, "maximum": 999 },
    "duration_seconds": { "type": "integer", "minimum": 0 },
    "queue_seconds": { "type": "integer", "minimum": 0, "description": "How long the run waited to be admitted" },
    "checkout_fingerprint": { "type": "string", "description": "The commit the run was on" },
    "working_fingerprint": { "type": "string", "description": "A hash of the working tree the run was on" },
    "stable": { "type": "boolean", "description": "False when the tree changed while the command ran" },
    "priority_wrapper": { "type": "string", "description": "The reduced-priority wrapper the command ran under" },
    "test_jobs": { "type": "string", "description": "The job budget the run was given" },
    "parallelism_env": { "type": "array", "items": { "type": "string" } },
    "log": { "type": "string", "description": "A local path to the command's output" },
    "recorded_at": { "type": "string", "pattern": "^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$" },
    "recorded_ns": { "type": "integer", "minimum": 1, "description": "The same instant in nanoseconds; orders two receipts of one second" },
    "timed_out": { "type": "boolean", "description": "True when the run was stopped at its deadline" },
    "rerun": { "enum": [null, "confirm", "repeat"], "description": "confirm: the newest result for this command on this tree and environment was a failure. repeat: that failure was itself a rerun" },
    "rerun_of": {
      "oneOf": [
        { "type": "null" },
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["gate", "recorded_at", "exit_code"],
          "properties": {
            "gate": { "type": "string" },
            "recorded_at": { "type": "string" },
            "exit_code": { "type": "integer" }
          }
        }
      ]
    },
    "flaky_confirmed": { "type": "boolean", "description": "True for a rerun that passed on a tree that held still" }
  }
}
```

A reader takes `recorded_ns`, `rerun`, `flaky_confirmed` and `timed_out` as
optional, so a receipt written before they existed still reads.

## Criteria

The approved criteria of a lifecycle, one JSON object of at most 65,536 bytes
(**CRITERIA-1**).

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Approved criteria",
  "type": "object",
  "additionalProperties": false,
  "required": ["version", "source", "objectives", "acceptance_criteria", "verification_requirements"],
  "properties": {
    "version": { "const": 1 },
    "source": { "enum": ["approved-plan", "headless-run-spec"] },
    "objectives": { "$ref": "#/$defs/items", "minItems": 1, "maxItems": 32 },
    "acceptance_criteria": { "$ref": "#/$defs/items", "minItems": 1, "maxItems": 64 },
    "verification_requirements": { "$ref": "#/$defs/items", "minItems": 1, "maxItems": 64 },
    "decisions": { "$ref": "#/$defs/items", "maxItems": 64, "description": "Absent in criteria approved before decisions were recorded" }
  },
  "$defs": {
    "items": {
      "type": "array",
      "uniqueItems": true,
      "items": { "type": "string", "minLength": 1, "maxLength": 2000 }
    }
  }
}
```

An item has no leading or trailing space and no control character, and is not a
placeholder (`n/a`, `tbd`, `todo`, a word in angle brackets).

The criteria binding is the SHA-256, in lowercase hexadecimal, of the object
serialised as JSON with its keys sorted, no space after `,` or `:`, and
characters outside ASCII written as themselves, in UTF-8. The seal is one line
of tab-separated text: `1`, the revision, the binding.

## Wave evidence

A wave's result is one line of text: `CLEAN`, `NOTES:N`, `MECHANICAL:N`,
`FINDINGS_FIXED:N`, `FINDINGS:N` (N a positive whole number), `BLOCKED:` or
`CHURN:` followed by reason codes, `ESCALATE:normal:` or `ESCALATE:complex:`
followed by reason codes, or `DEESCALATE:` followed by `trivial`, `small` or
`normal`, a colon and that tier's reason codes.

Beside it the wave writes an evidence manifest, one JSON object of at most
262,144 bytes (**REVIEW-7**, **REVIEW-10**).

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Wave evidence manifest",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "version", "scope_fingerprint", "criteria_binding", "policy_binding", "pass_binding",
    "criteria_evidence", "deterministic_checks", "coverage", "verifier", "verified_findings",
    "fixes_applied"
  ],
  "properties": {
    "version": { "const": 3 },
    "scope_fingerprint": { "$ref": "#/$defs/sha256", "description": "The tree the wave reviewed" },
    "criteria_binding": { "oneOf": [{ "$ref": "#/$defs/sha256" }, { "const": "standalone" }] },
    "policy_binding": { "$ref": "#/$defs/sha256" },
    "pass_binding": { "$ref": "#/$defs/sha256", "description": "Binds this manifest to one wave: its ID, the tree, the criteria and the policy" },
    "criteria_evidence": {
      "type": "object",
      "additionalProperties": false,
      "required": ["objectives", "acceptance_criteria", "verification_requirements"],
      "properties": {
        "objectives": { "$ref": "#/$defs/outcomes" },
        "acceptance_criteria": { "$ref": "#/$defs/outcomes" },
        "verification_requirements": { "$ref": "#/$defs/outcomes" }
      }
    },
    "deterministic_checks": { "enum": ["pass", "partial", "fail", "unavailable"] },
    "coverage": {
      "type": "array",
      "minItems": 1,
      "uniqueItems": true,
      "items": {
        "enum": [
          "correctness", "security", "contracts", "tests", "architecture",
          "frontend", "devops", "performance", "observability"
        ]
      }
    },
    "verifier": { "enum": ["pass", "fail", "not-run"] },
    "verified_findings": { "type": "integer", "minimum": 0 },
    "fixes_applied": { "type": "integer", "minimum": 0 }
  },
  "$defs": {
    "sha256": { "type": "string", "pattern": "^[a-f0-9]{64}$" },
    "outcomes": {
      "type": "array",
      "description": "One entry for each item of that section of the criteria, in order",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["item_hash", "outcome", "evidence_refs"],
        "properties": {
          "item_hash": { "$ref": "#/$defs/sha256" },
          "outcome": { "enum": ["met", "not_met", "blocked", "not_applicable"] },
          "evidence_refs": { "type": "array", "minItems": 1, "maxItems": 8, "uniqueItems": true, "items": { "type": "string" } }
        }
      }
    }
  }
}
```

`item_hash` is the SHA-256 of the JSON array of the section's name, the item's
position counted from zero and the item's text. An evidence reference names a
line of the wave's own context, and each such line is referenced. A review with
no approved criteria uses the binding `standalone` and three empty arrays.

A clean result on a full-depth review covers all nine domains; at the other
depths it covers at least the first five.

## Review receipt

One line of tab-separated text, written when a review reaches its gate
(**REVIEW-9**).

| Field | Value |
| --- | --- |
| Version | `6` |
| Tier | `trivial`, `small`, `normal` or `complex` |
| Profile | The review depth of that tier: `light`, `standard` or `thorough` |
| Clean waves required | A positive whole number |
| Clean waves earned | A positive whole number, at least the number required |
| Scope fingerprint | 64 hexadecimal characters: the tree the review completed on |
| Ledger hash | 64 hexadecimal characters: a hash of the clean ledger |
| Criteria binding | 64 hexadecimal characters, or `standalone` |
| Policy binding | 64 hexadecimal characters (**REVIEW-2**) |
| Override binding | 64 hexadecimal characters when fewer clean waves were required than the tier asks, naming the override that allowed it; `-` otherwise |

## Event

One line of a run's journal (**EVENT-1**, **EVENT-2**).

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Event",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "id", "run_id", "sequence", "type", "company_slug", "project_slug", "repo",
    "phase", "severity", "message", "data", "created_at"
  ],
  "properties": {
    "id": { "type": "string", "pattern": "^evt_[0-9]{6,}_[0-9a-f]{8}$", "description": "The sequence, zero-padded, and eight random hexadecimal characters" },
    "run_id": { "type": "string", "pattern": "^run_[A-Za-z0-9._-]+$" },
    "sequence": { "type": "integer", "minimum": 1 },
    "type": { "type": "string", "pattern": "^[a-z][a-z0-9_.-]*$", "description": "A dotted name such as phase.started" },
    "company_slug": { "type": "string", "description": "The owner in the repository's remote; empty when there is none" },
    "project_slug": { "type": "string" },
    "repo": { "type": "string" },
    "phase": { "type": ["string", "null"], "description": "The phase's number as text when the event belongs to a phase" },
    "severity": { "type": "string", "pattern": "^[a-z][a-z0-9_.-]*$", "description": "info, warn or error" },
    "message": { "type": "string" },
    "data": { "type": "object" },
    "created_at": { "type": "string", "pattern": "^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$" }
  }
}
```

## Run

What a run that Dex started was started with, one JSON object in the run's
directory (**RUN-1**). A run started from a caller's run spec keeps that spec
instead, in the caller's own format.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Run",
  "type": "object",
  "required": [
    "schema_version", "run_id", "session_id", "command", "company_slug", "project_slug",
    "repo", "repo_path", "remote_url", "workspace_mode", "workspace_name", "input",
    "created_at", "pid", "dex_version", "dex_commit"
  ],
  "properties": {
    "schema_version": { "const": 1 },
    "run_id": { "type": "string", "pattern": "^run_[A-Za-z0-9._-]+$" },
    "session_id": { "type": "string", "description": "The lifecycle's record ID; empty for a run with none" },
    "command": { "type": "string", "description": "The command that started the run" },
    "company_slug": { "type": "string" },
    "project_slug": { "type": "string" },
    "repo": { "type": "string" },
    "repo_path": { "type": "string" },
    "remote_url": { "type": "string", "description": "The repository's remote, with any credential removed" },
    "workspace_mode": { "type": "string" },
    "workspace_name": { "type": "string" },
    "input": { "type": "string", "description": "The ticket or prompt the run was given" },
    "created_at": { "type": "string" },
    "pid": { "type": "integer" },
    "dex_version": { "type": "string" },
    "dex_commit": { "type": ["string", "null"] },
    "packs": {
      "type": "array",
      "description": "The packs in force, present only when one other than core is on",
      "items": {
        "type": "object",
        "required": ["id", "version", "source", "sha256", "enabled_by"],
        "properties": {
          "id": { "type": "string" },
          "version": { "type": "string" },
          "source": { "type": "string", "description": "project, user or built-in" },
          "sha256": { "type": "string", "pattern": "^[0-9a-f]{64}$", "description": "The pack's files, hashed as a release hashes a skill's" },
          "enabled_by": { "type": "array", "items": { "type": "string" }, "description": "always, machine, org or repo" }
        }
      }
    }
  }
}
```

## Run record

The record a repair or refine pass keeps is Markdown, not JSON
(**EVIDENCE-5**, **EVIDENCE-6**). It opens with a title and these lines, one
field each, in this order:

| Line | Value |
| --- | --- |
| `Status:` | `in-progress`, then `complete`, `partial` or `blocked` |
| `Command:` | The command that ran the pass, such as `repair` or `refine` |
| `Mode:` | The mode the pass ran in |
| `Scope:` | What the pass was asked to cover |
| `Project:` | The repository's root |
| `Revision:` | The commit and the branch the pass started on |
| `Dex:` | The version of Dex that ran it |
| `Started:` | When it started, in UTC |
| `Session:` | The run's ID |

The sections under the header (coverage, findings, the plan and its approval,
work items, changes, verification, what is unresolved and the release state)
are written by the agent to a fixed outline. Their content is not checked by a
program, so it is not specified here.

## Not on this page

The clean ledger, the tier selection, the review's saved state and the
terminal proof are bound into the records above and have no stable format of
their own yet. The file that registers a capability has a page of its own,
[The capability manifest](capability.md).
