import { describe, expect, it, beforeEach } from "vitest";
import { clearApiFailure, failureHint, lastApiFailure, noteApiResponse, ticketContext } from "./support-context";

const API = "https://terrarun-api.example";
const response = (status: number, requestId?: string) => ({
  ok: status < 400,
  status,
  headers: { get: (name: string) => (name.toLowerCase() === "x-request-id" ? requestId ?? null : null) },
});

describe("support context", () => {
  beforeEach(() => clearApiFailure());

  it("keeps the request id of a failed TerraRun call", () => {
    noteApiResponse(`${API}/api/runs/run-7/stop`, response(422, "b7cfc534e637"), API);

    const failure = lastApiFailure();
    expect(failure?.requestId).toBe("b7cfc534e637");
    expect(failure?.status).toBe(422);
    expect(failure?.path).toBe("/api/runs/run-7/stop");
  });

  it("ignores a call that worked", () => {
    noteApiResponse(`${API}/api/game/pulse`, response(200, "aaaa1111bbbb"), API);

    expect(lastApiFailure()).toBeNull();
  });

  it("ignores a failure from anywhere that is not the TerraRun API", () => {
    noteApiResponse("https://tiles.example/tiles/65.json", response(500, "not-ours"), API);
    noteApiResponse("/_next/static/chunks/app.js", response(500, "router-failure"), API);

    expect(lastApiFailure()).toBeNull();
  });

  it("still records a failure the backend never labelled", () => {
    noteApiResponse(`${API}/api/store/checkout`, response(502), API);

    expect(lastApiFailure()?.requestId).toBeNull();
    expect(failureHint(lastApiFailure(), Date.now())).toBe("502 on /api/store/checkout · just now");
  });

  it("drops a failure older than an hour", () => {
    noteApiResponse(`${API}/api/chat`, response(429, "old-old-old"), API);

    expect(lastApiFailure(-1)).toBeNull();
  });

  it("only attaches a request id the operator can actually look up", () => {
    const page = ticketContext({ requestId: null, status: 500, path: "/api/chat", at: Date.now() }, "/map");
    const withId = ticketContext({ requestId: "cafe1234", status: 422, path: "/api/chat", at: Date.now() }, "/map");

    expect(page).toEqual({ page: "/map" });
    expect(withId).toEqual({ page: "/map", request_id: "cafe1234" });
    expect(ticketContext(null, "")).toEqual({});
  });
});
