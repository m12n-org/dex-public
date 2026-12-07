# The capability manifest

Version 0.1, draft. The format of the file that says what a capability is. It
is given as the reference implementation reads it today: only the keys its
reader takes, with the limits that reader enforces.

A capability is a way of working that a person or a scheduler starts by name:
a repair pass, a refinement pass, a QA pass. It is a run of its own and not a
phase of a lifecycle, so the [lifecycle specification](lifecycle.md) has no
rules about it, and this page has no numbered rules either. What it fixes is
the shape of one file, so that a tool that is not Dex can list the
capabilities an installation has, or write one, without reading Dex's code.

## The file

A capability is a directory, `capabilities/<id>/`, that holds a manifest named
`capability.yml`. The directory's name is the capability's id. The manifest is
a regular file, not a link, of at most 64 KiB of UTF-8 text.

It is written in a small part of YAML, so a YAML parser reads it too:

- A line is `key: value`, starting at the left margin. A key is given once.
- A value is a line of text, a whole number of at most nine digits, `true` or
  `false`, a list in brackets (`[default, review]`) or a mapping in braces
  (`{ verb: repair, group: start }`).
- A mapping can also be written as `name: value` lines under its key, all at
  one indent. Text of several lines is written as lines indented under
  `key: |`, and is read with that indent removed.
- Text is quoted when YAML would read it as something else: when it begins
  with a bracket, a brace, a quote, a backquote or one of `| > & * ! % @`,
  when it holds a colon followed by a space or a `#` after a space, when it is
  a number or `true` or `false`, or when it holds a comma inside brackets or
  braces. Double quotes take the escapes a JSON string does; inside single
  quotes, `''` is one quote.
- Unquoted, `true` and `false` are the only booleans and a run of one to nine
  digits is the only number: the reader takes `null`, `yes` or `1.5` as text.
  Another YAML parser may not, so a writer quotes those too.
- A `#` at the start of a line or after a space starts a comment, except in
  quotes and in text under `key: |`.
- Indentation is spaces. A tab outside the text under `key: |` is refused.

Anything else is not a manifest: the reader refuses it and says which line.

## Keys

| Key | Required | Value |
| --- | --- | --- |
| `id` | yes | The capability's name: a lower-case letter, then up to 30 lower-case letters, digits or hyphens. It is the directory's name |
| `version` | yes | A whole number from 1, raised when the capability changes what a run does |
| `summary` | yes | What it does, in one line of at most 60 characters |
| `command` | yes | `{ verb, group, audience }`: the word that starts it, which is the id; the group it is listed under in help, one lower-case word; and who it is for, `person`, `agent` or `internal` |
| `launcher` | no | `product-pass` (the default): the shared launcher starts it, and the id alone is its command. `own`: the capability starts itself, with a command of its own |
| `modes` | yes | The modes a run can have, each a different lower-case word. With the shared launcher the first is `default`, the mode of a run that names none, and each other mode is a flag of the command (`--review`) |
| `default_mode_edits` | no | `true` (the default): a run in the `default` mode may change the project. `false`: it may not. A run in any other mode never may |
| `headless` | no | `{ allowed, args, tools }`: whether a scheduler may start it with nobody present, the arguments such a run has, and the tools it is allowed beyond the usual ones. `allowed` is required |
| `completion_marker` | no | The acknowledgement that ends a run: capitals, digits and underscores ending in `_COMPLETE`. `PROMPT_LOOP_COMPLETE` when it is not given, and always with the shared launcher. `PROMPT_COMPLETE`, its name before the markers were renamed, is read as `PROMPT_LOOP_COMPLETE` |
| `record` | no | What a run leaves behind: `run-record`, `qa-report` or `none`. With the shared launcher it is `run-record`. A capability that starts itself leaves `none` unless it says otherwise |
| `outcome` | no | The name of the schema a headless run's outcome fits: lower-case letters, digits, dots and hyphens. `catalogue-v1` is the catalogue outcome contract, protocol 1 |
| `events` | no | The event types the capability emits, each a dotted name such as `repair.started`. A capability that emits none has an empty list |
| `parts` | no | Where its parts are, when they are not in its own directory (next section) |
| `usage` | yes | The text the command prints for `--help`. Its first line begins `Usage: dx <id>` |

A key that is not in this table makes the manifest malformed.

`outcome` and `events` are declarations. The reference implementation reads
them and holds no run to them yet.

## Parts

A capability has up to four parts, each one file:

| Part | What it is |
| --- | --- |
| `skill` | The entry skill a run is sent to |
| `method` | What a run does, written once. Optional: a skill that says it all has none |
| `session` | The context a launched run starts with |
| `audit` | The checklist a run is held to before it may end. It has a `## Completion criteria` section |

Without `parts`, a part is the file of that name in the capability's own
directory: `skill.md`, `method.md`, `session.md` and `audit.md`. With it, each
part named is a path from the directory that holds `capabilities/`. A path is
never absolute and never leaves that directory, and a part that is named has
to be a regular file, not a link.

Every capability has its skill. With the shared launcher it also has its
context and its audit, which are what that launcher starts a run with.

## What a reader holds a manifest to

Beyond the shape above, the reference reader refuses a manifest when:

- its `id` is not its directory's name, or `command.verb` is not its `id`;
- with the shared launcher, `modes` does not start with `default`, or names
  `help` or `url`, which are options of the launcher;
- with the shared launcher, `completion_marker` is not `PROMPT_LOOP_COMPLETE` or
  `record` is not `run-record`: they are what that launcher does for every
  capability, and a manifest that said otherwise would be believed;
- `usage` does not begin `Usage: dx <id>`;
- a part is not a file, or its audit has no `## Completion criteria` section;
- `headless` says something other than its skill's own frontmatter says. The
  skill's frontmatter is what a headless run is set up from, and the manifest
  repeats it where a person looks.

A manifest that is refused is reported and left out. The reader never runs
anything a capability brings, so one that is malformed does not keep the
others from loading.

An installation can read capabilities from more than one directory called
`capabilities`: its own first, then any it is told of. When two hold a capability
of the same id, the first one read is the capability, even when its manifest
is refused. A broken capability is reported, never replaced by another's.

What the shared launcher does with a manifest: a run in a mode that may not
change the project is given no file-editing tools, and its checkout is
compared before and after. A run that changed it has failed, however it ended.

## Schema

The manifest's keys and values, after the YAML is read:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Capability manifest",
  "type": "object",
  "additionalProperties": false,
  "required": ["id", "version", "summary", "command", "modes", "usage"],
  "properties": {
    "id": { "type": "string", "pattern": "^[a-z][a-z0-9-]{0,30}$" },
    "version": { "type": "integer", "minimum": 1, "maximum": 999999999 },
    "summary": { "type": "string", "minLength": 1, "maxLength": 60, "pattern": "^[^\\n]*$" },
    "command": {
      "type": "object",
      "additionalProperties": false,
      "required": ["verb", "group", "audience"],
      "properties": {
        "verb": { "type": "string", "pattern": "^[a-z][a-z0-9-]{0,30}$" },
        "group": { "type": "string", "pattern": "^[a-z][a-z0-9-]*$" },
        "audience": { "enum": ["person", "agent", "internal"] }
      }
    },
    "launcher": { "enum": ["product-pass", "own"] },
    "modes": {
      "type": "array",
      "minItems": 1,
      "uniqueItems": true,
      "items": { "type": "string", "pattern": "^[a-z][a-z0-9-]*$" }
    },
    "default_mode_edits": { "type": "boolean" },
    "headless": {
      "type": "object",
      "additionalProperties": false,
      "required": ["allowed"],
      "properties": {
        "allowed": { "type": "boolean" },
        "args": { "type": "string" },
        "tools": { "type": "array", "items": { "type": "string" } }
      }
    },
    "completion_marker": { "type": "string", "pattern": "^[A-Z][A-Z0-9_]*_COMPLETE$" },
    "record": { "enum": ["run-record", "qa-report", "none"] },
    "outcome": { "type": "string", "pattern": "^[a-z][a-z0-9.-]*$" },
    "events": {
      "type": "array",
      "items": { "type": "string", "pattern": "^[a-z][a-z0-9_]*(?:\\.[a-z][a-z0-9_]*)+$" }
    },
    "parts": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "skill": { "type": "string", "minLength": 1 },
        "method": { "type": "string", "minLength": 1 },
        "session": { "type": "string", "minLength": 1 },
        "audit": { "type": "string", "minLength": 1 }
      }
    },
    "usage": { "type": "string", "minLength": 1 }
  }
}
```

## An example

A capability that is one directory, with its parts beside its manifest:

```yaml
id: tidyup
version: 1
summary: Tidy one corner of the product
command: { verb: tidyup, group: start, audience: person }
launcher: product-pass
modes: [default, review]
default_mode_edits: true
completion_marker: PROMPT_LOOP_COMPLETE
record: run-record
events: []
usage: |
  Usage: dx tidyup [--review] [--url URL] [--] [focus...]

  Tidy one corner of the product.
```
