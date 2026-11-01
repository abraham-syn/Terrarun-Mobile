/** The last TerraRun API call that failed, so a help request can quote it.

    Every backend response carries an `x-request-id`, and that id is the exact
    handle an operator needs to find the log line. Runners cannot copy it off a
    failed request, so it is captured here as it happens and offered to the help
    sheet later. Only failures against the TerraRun API are kept: the router's own
    requests have nothing to do with a runner's problem.
*/

export type ApiFailure = { requestId: string | null; status: number; path: string; at: number };

/** How any surface in the app asks for the help sheet to open. */
export const OPEN_SUPPORT_EVENT = "terrarun-open-support";

const FRESHNESS = 60 * 60 * 1000;

let lastFailure: ApiFailure | null = null;
let capturing = false;

type ObservedResponse = { ok: boolean; status: number; headers: { get(name: string): string | null } };

function originOf(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value, "http://localhost").origin;
  } catch {
    return null;
  }
}

function pathOf(value: string): string {
  try {
    return new URL(value, "http://localhost").pathname;
  } catch {
    return value.slice(0, 60);
  }
}

export function noteApiResponse(url: string, response: ObservedResponse, apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL): void {
  if (response.ok) return;
  const expected = originOf(apiBaseUrl);
  if (!expected || originOf(url) !== expected) return;
  lastFailure = { requestId: response.headers.get("x-request-id"), status: response.status, path: pathOf(url), at: Date.now() };
}

export function lastApiFailure(maxAge = FRESHNESS): ApiFailure | null {
  if (!lastFailure) return null;
  return Date.now() - lastFailure.at > maxAge ? null : lastFailure;
}

export function clearApiFailure(): void {
  lastFailure = null;
}

/** The one line an operator needs, in the words a runner would recognise. */
export function failureHint(failure: ApiFailure | null, now = Date.now()): string | null {
  if (!failure) return null;
  const minutes = Math.max(0, Math.round((now - failure.at) / 60_000));
  const when = minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min ago` : `${Math.round(minutes / 60)} h ago`;
  return failure.requestId
    ? `${failure.status} on ${failure.path} · request ${failure.requestId} · ${when}`
    : `${failure.status} on ${failure.path} · ${when}`;
}

/** What travels with a ticket: where the runner is, and what just broke. */
export function ticketContext(failure = lastApiFailure(), pathname = ""): { page?: string; request_id?: string } {
  const context: { page?: string; request_id?: string } = {};
  if (pathname) context.page = pathname;
  if (failure?.requestId) context.request_id = failure.requestId;
  return context;
}

export function installFailureCapture(): void {
  if (capturing || typeof window === "undefined" || typeof window.fetch !== "function") return;
  capturing = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await original(input as RequestInfo, init);
    noteApiResponse(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, response);
    return response;
  };
}
