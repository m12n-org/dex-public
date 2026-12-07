# Dex public

The parts of Dex and DexCode that are published so anyone can read them. Each folder belongs to the project that put it here.

## `spec/`

The Dex Lifecycle Specification, version 0.2 (a draft). It says what a Dex lifecycle guarantees, as numbered rules that a runtime either keeps or does not, and gives the formats of the records those rules mention.

- [`spec/lifecycle.md`](spec/lifecycle.md): the rules. Start here.
- [`spec/receipt.md`](spec/receipt.md): the record formats, with JSON Schemas.
- [`spec/capability.md`](spec/capability.md): the format of the file that registers a capability.
- [`spec/conformance.md`](spec/conformance.md): each rule, its level (`core`, `review` or `evidence`), and whether the reference implementation checks it.

The text is written from the reference implementation. It is exported from the pages kept beside that code, with the paths into the code taken out, so a change to the specification is made there and copied here.

## `status/`

DexCode's status page, published with GitHub Pages. Every five minutes a scheduled workflow (`.github/workflows/status.yml`) checks three of DexCode's public routes: the sign-in hand-off, the API's health and how long GitHub's deliveries have waited. The workflow publishes the result to the `gh-pages` branch with 30 days of history. It reads only public routes and uses no secret beyond its own run token.

- [`status/README.md`](status/README.md): what each check does, and how the page is published.
- [`status/probe.mjs`](status/probe.mjs): the checks.
- [`status/site/`](status/site/): the page.

## Licence

A licence has not been added yet.
