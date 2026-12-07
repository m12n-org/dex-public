# DexCode's status page

Whether DexCode's sign-in, API and GitHub sync are working, checked every
five minutes from outside DexCode and published with GitHub Pages. Its
source and its tests are kept with DexCode's own code, and copied here when
they change.

## What is here

- `status/probe.mjs`: the probes, and the two files the page reads. Node 20
  or later, with no package to install.
- `status/site/`: the page itself, `index.html`, `status.css` and
  `status.js`. It reads `status.json` and `history.json` from the same site,
  and loads nothing from anywhere else.
- `.github/workflows/status.yml`: runs the probes every five minutes and
  publishes the page with the results to the `gh-pages` branch.

## What it checks

| Check | How | Down or degraded when |
| --- | --- | --- |
| Sign-in | The hand-off a browser makes: the sign-in page's GitHub button, its form to the sign-in service, and that service's hand-off to GitHub. It does not sign in. It makes no account; each run leaves a short-lived sign-in attempt in Supabase Auth. | Any step is not what it should be: down |
| CLI and API | `GET https://dexcode.ai/api/v1/health` | It is not `200`: down |
| GitHub sync | `GET https://dexcode.ai/api/v1/health/components` | A delivery from GitHub has waited more than ten minutes to be worked: degraded. No answer: down |

A check that finds DexCode down asks again five seconds later before it says
so. The sign-in check makes no account; each run leaves a short-lived sign-in
attempt in Supabase Auth, as a browser that stops at GitHub's page does:
about 288 a day, and up to 576 on a day every first ask fails. No address says how long ago the last delivery from GitHub was worked;
the components route says whether the oldest one still waiting has waited
too long, which tells a quiet hour from an outage.

## What it keeps

- `status.json`: each check's state, since when, and when it last ran.
- `history.json`: for each of the last 30 days (UTC), how many checks found
  each part working, degraded, down or not known. It never holds more than 30
  days and the three checks, so it stays a few kilobytes.

The `gh-pages` branch is one commit, replaced by each run, so the
repository does not grow by a commit every five minutes.

## No secret

The workflow has no secret and is given no token but its own run's, with
permission to write this repository's contents and nothing else. It uses that
to read and replace the `gh-pages` branch, and keeps it from `setup-node`
(`token: ""`). The probes are given no token: they ask addresses that answer
anyone.

## Publishing

The workflow's first run makes the `gh-pages` branch, and GitHub Pages
serves that branch from its root. If the organisation allows workflows only
from a list, `actions/checkout` and `actions/setup-node` need to be on it at
the commits the workflow names. A custom domain is kept in
`status/site/CNAME`, so that no run publishes the branch without it.

## When it goes wrong

- **The page says the checks have stopped or are late.** GitHub runs a
  schedule late, or skips a run, when it is busy, and switches a public
  repository's schedule off after 60 days with no activity in it. Look at the
  Actions tab: turn the workflow back on if GitHub turned it off, and run it
  once by hand.
- **GitHub says Pages is building too often.** A site published from a branch
  is held to about ten builds an hour, and every five minutes asks for twelve.
  If GitHub holds builds back, change the schedule by hand: edit
  `.github/workflows/status.yml` so its `cron` is `*/10 * * * *`, and push.
  Nothing changes it by itself.
- **A run failed.** A run that cannot read the `gh-pages` branch stops
  before it publishes anything, so the history is never replaced by an empty
  one. The page then shows the last run that worked, and says how long ago
  that was.
