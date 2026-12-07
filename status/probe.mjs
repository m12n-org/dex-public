// DexCode's status page: the probes, and the two files the page reads, status.json and history.json.
// The Status workflow (.github/workflows/status.yml) runs this every five minutes, as GitHub schedules
// it, in a checkout of the gh-pages branch, and publishes what it writes there. Node 20 or later, and nothing else:
// no package, no secret and no token. Every probe asks a public address of DexCode's that answers anyone. None of
// them makes an account; each run leaves a short-lived sign-in attempt in Supabase Auth (the sign-in probe's PKCE
// hand-off, as a browser that stops at GitHub's page leaves one): about 288 a day, and up to 576 on a day every first
// ask fails and is asked again.
//
//   node status/probe.mjs --dir <checkout of gh-pages> [--site https://dexcode.ai]
//
// The probes, each the question a person has:
//
// - Sign-in: the hand-off a browser makes, as far as an anonymous client can follow it. The sign-in page shows its
//   GitHub button, the button's form sends the reader to the sign-in service, and that service hands them to GitHub.
//   The home page and the sign-in page can answer while the sign-in service answers every path with 404, so
//   answering is not enough: the hand-off is what is asked.
// - CLI and API: GET /api/v1/health, which answers 200 only when DexCode's database answered.
// - GitHub sync: GET /api/v1/health/components. No public address says how long ago the last delivery from GitHub
//   was worked; this one says whether the oldest delivery still waiting has waited more than ten minutes, which is
//   the same question asked so that a quiet hour does not look like an outage.
//
// A probe that finds DexCode down asks again once, five seconds later, before it says so: one dropped request is
// not an outage. Its states are up, degraded, down and unknown (DexCode did not say, which is not a failure).
//
// What is kept: status.json, each probe's state now, since when, and when it was checked; and history.json, for
// each of the last 30 days (UTC) how many checks found each probe in each state. That file never holds more than
// 30 days, the probes named here, and four counts each no larger than COUNT_LIMIT, whatever the file it was made
// from held, so its size has a bound (DexCode's tests/unit/dex-public-status.test.ts holds it).

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const SITE = "https://dexcode.ai";

/** The probes, in the order the page shows them. */
export const PROBES = [
  { id: "sign-in", name: "Sign-in" },
  { id: "api", name: "CLI and API" },
  { id: "github-sync", name: "GitHub sync" },
];

export const STATES = ["up", "degraded", "down", "unknown"];

/** How many days history.json keeps, today (UTC) among them. */
export const HISTORY_DAYS = 30;

/**
 * The most a day's count of one state of one probe may be. Every five minutes is 288 checks a day, and a run by
 * hand adds one; a count beyond this is a broken file, not a busy day.
 */
export const COUNT_LIMIT = 2000;

const TIMEOUT_MS = 15_000;
const RETRY_PAUSE_MS = 5_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const up = (note) => ({ state: "up", note });
const down = (note) => ({ state: "down", note });

/** @param {string} text */
function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/** What the API's health check answered (GET /api/v1/health), as a probe's result. */
export function judgeApi(status, text) {
  const body = parseJson(text);
  if (status === 200 && isObject(body) && body.status === "ok") return up("The API answered, and so did its database.");
  if (status === 503 && isObject(body) && body.reason === "unreadable") return down("The API answered that its database did not.");
  if (status === 200) return down("The API's health check answered in a form this check does not know.");
  return down(`The API's health check answered HTTP ${status}.`);
}

/** How long the oldest delivery has waited, in words, from the seconds the route gives. */
function waited(seconds) {
  if (!Number.isInteger(seconds) || seconds < 0) return "A delivery from GitHub has waited more than ten minutes to be worked.";
  const minutes = Math.round(seconds / 60);
  if (minutes < 120) return `The oldest delivery from GitHub has waited ${minutes} minutes to be worked.`;
  return `The oldest delivery from GitHub has waited ${Math.round(minutes / 60)} hours to be worked.`;
}

/** What GitHub sync's check answered (GET /api/v1/health/components), as a probe's result. */
export function judgeGitHubSync(status, text) {
  const body = parseJson(text);
  const sync = isObject(body) && isObject(body.github_sync) ? body.github_sync : null;
  if (status === 200 && sync?.status === "ok") return up("Deliveries from GitHub are being worked.");
  if (status === 200 && sync?.status === "degraded") return { state: "degraded", note: waited(sync.oldest_waiting_seconds) };
  if (status === 200) return down("GitHub sync's check answered in a form this check does not know.");
  if (status === 503 && isObject(body) && body.reason === "not_ready") return { state: "unknown", note: "DexCode does not report GitHub sync yet." };
  if (status === 503) return down("DexCode could not read GitHub sync's state: its database did not answer.");
  return down(`GitHub sync's check answered HTTP ${status}.`);
}

/** Where a redirect sends a browser, or null: a browser follows Location on these statuses and on no other. */
export function redirectTarget(response, from) {
  const location = response.headers.get("location");
  if (![301, 302, 303, 307, 308].includes(response.status) || !location) return null;
  try {
    return new URL(location, from);
  } catch {
    return null;
  }
}

/** The name of the sign-in page's form action field, or null when the page shows no GitHub button. */
export function signInAction(status, html) {
  return status === 200 ? (/name="(\$ACTION_ID_[0-9a-f]+)"/.exec(html)?.[1] ?? null) : null;
}

/** @param {typeof fetch} request */
function ask(request, url, init = {}) {
  return request(url, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), ...init });
}

/** @param {typeof fetch} request */
export async function probeSignIn(request, site = SITE) {
  const pageUrl = `${site}/sign-in`;
  const page = await ask(request, pageUrl);
  const field = signInAction(page.status, await page.text());
  if (!field) return down(`The sign-in page did not show its GitHub button (HTTP ${page.status}).`);

  // A plain form post, as a browser without JavaScript sends it.
  const form = new FormData();
  form.set(field, "");
  form.set("next", "/dashboard");
  const submitted = await ask(request, pageUrl, { method: "POST", body: form, headers: { origin: new URL(site).origin } });
  await submitted.body?.cancel();
  const service = redirectTarget(submitted, pageUrl);
  if (!service || !service.pathname.endsWith("/auth/v1/authorize") || service.searchParams.get("provider") !== "github"
    || !service.searchParams.get("code_challenge")) {
    return down(`Signing in did not reach the sign-in service (HTTP ${submitted.status}).`);
  }

  const handoff = await ask(request, service.href);
  await handoff.body?.cancel();
  const github = redirectTarget(handoff, service.href);
  if (!github || github.origin !== "https://github.com" || github.pathname !== "/login/oauth/authorize" || !github.searchParams.get("client_id")) {
    return down(`The sign-in service did not hand the reader to GitHub (HTTP ${handoff.status}).`);
  }
  return up("Signing in reaches GitHub.");
}

/** @param {typeof fetch} request */
export async function probeApi(request, site = SITE) {
  const response = await ask(request, `${site}/api/v1/health`);
  return judgeApi(response.status, await response.text());
}

/** @param {typeof fetch} request */
export async function probeGitHubSync(request, site = SITE) {
  const response = await ask(request, `${site}/api/v1/health/components`);
  return judgeGitHubSync(response.status, await response.text());
}

const RUN = { "sign-in": probeSignIn, api: probeApi, "github-sync": probeGitHubSync };

/** One probe once. A request that throws is the probe's answer too: DexCode did not answer in time, or at all. */
async function once(id, request, site) {
  try {
    return await RUN[id](request, site);
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return down(timedOut ? `DexCode did not answer within ${TIMEOUT_MS / 1000} seconds.` : "DexCode could not be reached.");
  }
}

/**
 * Every probe, each asked again once after a pause when it found DexCode down. The results by probe id.
 * @param {typeof fetch} request
 */
export async function runProbes(request = fetch, site = SITE, pause = (ms) => new Promise((done) => setTimeout(done, ms))) {
  const results = {};
  for (const { id } of PROBES) {
    let result = await once(id, request, site);
    if (result.state === "down") {
      await pause(RETRY_PAUSE_MS);
      result = await once(id, request, site);
    }
    results[id] = result;
  }
  return results;
}

/** A result as it may be kept: a known state and a short note, whatever a probe handed back. */
function kept(result) {
  return STATES.includes(result?.state) && typeof result.note === "string"
    ? { state: result.state, note: result.note.slice(0, 200) }
    : { state: "unknown", note: "This check gave no answer." };
}

const isTime = (value) => typeof value === "string" && value.length <= 40 && !Number.isNaN(Date.parse(value));

/**
 * status.json: each probe's state now, since when it has been in it, and when it was checked. `since` is carried
 * from the file before while the state is the same, and is now when it changed.
 */
export function nextStatus(previous, results, now, site = SITE) {
  const before = new Map();
  if (isObject(previous) && Array.isArray(previous.probes)) {
    for (const probe of previous.probes) if (isObject(probe) && typeof probe.id === "string") before.set(probe.id, probe);
  }
  const at = now.toISOString();
  return {
    version: 1,
    site,
    checked_at: at,
    probes: PROBES.map(({ id, name }) => {
      const { state, note } = kept(results[id]);
      const was = before.get(id);
      return { id, name, state, note, since: was?.state === state && isTime(was.since) ? was.since : at };
    }),
  };
}

/** The date a number of days before a date, both as YYYY-MM-DD in UTC. */
export function daysBefore(date, days) {
  return new Date(Date.parse(`${date}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
}

/** A day's counts for every probe, from what a file held for it: known probes, known states, whole numbers in bounds. */
function countsFrom(held) {
  const counts = {};
  for (const { id } of PROBES) {
    const probe = isObject(held) && isObject(held[id]) ? held[id] : {};
    counts[id] = {};
    for (const state of STATES) {
      const count = probe[state];
      counts[id][state] = Number.isInteger(count) && count > 0 ? Math.min(count, COUNT_LIMIT) : 0;
    }
  }
  return counts;
}

/**
 * history.json: the last HISTORY_DAYS days (UTC), oldest first, each with how many checks found each probe in each
 * state, this run's results added to today's. What the file before held is read as no more than that: a day outside
 * the window, a date that is not one, a probe not named here, a state not known and a count that is not a whole
 * number are dropped, and a count is held to COUNT_LIMIT. A file that is not such a history is read as an empty one.
 */
export function nextHistory(previous, results, now) {
  const today = now.toISOString().slice(0, 10);
  const oldest = daysBefore(today, HISTORY_DAYS - 1);
  const days = new Map();
  if (isObject(previous) && previous.version === 1 && Array.isArray(previous.days)) {
    for (const day of previous.days) {
      if (!isObject(day) || typeof day.date !== "string" || !DAY.test(day.date)) continue;
      if (Number.isNaN(Date.parse(`${day.date}T00:00:00Z`)) || day.date < oldest || day.date > today) continue;
      days.set(day.date, countsFrom(day.probes));
    }
  }
  const counts = days.get(today) ?? countsFrom(null);
  for (const { id } of PROBES) {
    const { state } = kept(results[id]);
    counts[id][state] = Math.min(counts[id][state] + 1, COUNT_LIMIT);
  }
  days.set(today, counts);
  return {
    version: 1,
    days: [...days.keys()].sort().map((date) => ({ date, probes: days.get(date) })),
  };
}

/** A file of the gh-pages checkout as JSON, or null where there is none or it is not JSON. */
async function readKept(path) {
  let text;
  try {
    text = await readFile(path, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
  const value = parseJson(text);
  if (value === null) console.log(`::warning::${path} is not JSON, so it is started again.`);
  return value;
}

async function writeKept(path, value) {
  await writeFile(`${path}.tmp`, `${JSON.stringify(value)}\n`);
  await rename(`${path}.tmp`, path);
}

/** The command's own arguments: --dir <path> and --site <https address>. */
export function parseArguments(argv) {
  const options = { dir: null, site: SITE };
  for (let index = 0; index < argv.length; index += 2) {
    const [name, value] = [argv[index], argv[index + 1]];
    if (name === "--dir" && value) options.dir = value;
    else if (name === "--site" && value && /^https:\/\/[A-Za-z0-9.-]+$/.test(value)) options.site = value;
    else throw new Error(`Usage: node status/probe.mjs --dir <checkout of gh-pages> [--site https://<host>] (not ${name}).`);
  }
  if (!options.dir) throw new Error("Usage: node status/probe.mjs --dir <checkout of gh-pages> [--site https://<host>].");
  return options;
}

async function main() {
  const { dir, site } = parseArguments(process.argv.slice(2));
  await mkdir(dir, { recursive: true });
  const statusPath = join(dir, "status.json");
  const historyPath = join(dir, "history.json");
  const [previousStatus, previousHistory] = [await readKept(statusPath), await readKept(historyPath)];
  const results = await runProbes(fetch, site);
  const now = new Date();
  const status = nextStatus(previousStatus, results, now, site);
  await writeKept(statusPath, status);
  await writeKept(historyPath, nextHistory(previousHistory, results, now));
  for (const probe of status.probes) console.log(`${probe.name}: ${probe.state}. ${probe.note}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
