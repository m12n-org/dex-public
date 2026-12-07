// The types of probe.mjs, for DexCode's unit tests (tests/unit/dex-public-status.test.ts). The script is plain
// JavaScript, run by Node in m12n-org/dex-public with no build step.

export type ProbeState = "up" | "degraded" | "down" | "unknown";
export interface ProbeResult {
  state: ProbeState;
  note: string;
}
export type ProbeId = "sign-in" | "api" | "github-sync";
export type Counts = Record<ProbeState, number>;

export interface StatusFile {
  version: 1;
  site: string;
  checked_at: string;
  probes: Array<{ id: ProbeId; name: string; state: ProbeState; note: string; since: string }>;
}
export interface HistoryFile {
  version: 1;
  days: Array<{ date: string; probes: Record<ProbeId, Counts> }>;
}

export const SITE: string;
export const PROBES: ReadonlyArray<{ id: ProbeId; name: string }>;
export const STATES: readonly ProbeState[];
export const HISTORY_DAYS: number;
export const COUNT_LIMIT: number;

export function judgeApi(status: number, text: string): ProbeResult;
export function judgeGitHubSync(status: number, text: string): ProbeResult;
export function redirectTarget(response: Response, from: string): URL | null;
export function signInAction(status: number, html: string): string | null;
export function probeSignIn(request: typeof fetch, site?: string): Promise<ProbeResult>;
export function probeApi(request: typeof fetch, site?: string): Promise<ProbeResult>;
export function probeGitHubSync(request: typeof fetch, site?: string): Promise<ProbeResult>;
export function runProbes(
  request?: typeof fetch,
  site?: string,
  pause?: (ms: number) => Promise<void>,
): Promise<Record<ProbeId, ProbeResult>>;
export function nextStatus(previous: unknown, results: Partial<Record<ProbeId, unknown>>, now: Date, site?: string): StatusFile;
export function daysBefore(date: string, days: number): string;
export function nextHistory(previous: unknown, results: Partial<Record<ProbeId, unknown>>, now: Date): HistoryFile;
export function parseArguments(argv: readonly string[]): { dir: string; site: string };
