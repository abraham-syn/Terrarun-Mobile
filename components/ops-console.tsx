"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const api = process.env.NEXT_PUBLIC_API_BASE_URL;
const SECRET_KEY = "terrarun-ops-secret";

type Report = {
  id: string;
  reason: string;
  sender: string | null;
  reporter: string;
  body: string | null;
  created_at: string;
};

type Campaign = {
  id: string;
  title: string;
  tagline: string;
  area: string;
  pack: string | null;
  owner?: string | null;
  landing_url: string;
};

export function OpsConsole() {
  const [secret, setSecret] = useState("");
  const [reports, setReports] = useState<Report[] | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async (key: string) => {
    if (!api || !key) return;
    setBusy("load");
    setError("");
    setStatus("Checking the desk…");
    const headers = { Authorization: `Bearer ${key}` };
    const [queue, beacons] = await Promise.all([
      fetch(`${api}/api/moderation/reports`, { headers }),
      fetch(`${api}/api/sponsors/review`, { headers }),
    ]);
    if (queue.status === 503 || beacons.status === 503) {
      setReports(null);
      setCampaigns(null);
      setStatus("");
      setError("The backend has no ADMIN_SECRET yet, so review is switched off.");
    } else if (queue.status === 401 || beacons.status === 401) {
      setReports(null);
      setCampaigns(null);
      setStatus("");
      setError("That operator secret was not accepted.");
    } else if (!queue.ok || !beacons.ok) {
      setStatus("");
      setError("The review desk could not be reached. Try again in a moment.");
    } else {
      setReports(await queue.json() as Report[]);
      setCampaigns(await beacons.json() as Campaign[]);
      window.localStorage.setItem(SECRET_KEY, key);
      setStatus("Desk is live.");
    }
    setBusy("");
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem(SECRET_KEY) ?? "";
    setSecret(saved);
    if (saved) void load(saved);
  }, [load]);

  async function decide(path: string, decision: string) {
    if (!api) return;
    setBusy(`${path}:${decision}`);
    setError("");
    const response = await fetch(`${api}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ decision }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as { detail?: string };
      setError(body.detail ?? "That decision did not go through.");
      setBusy("");
      return;
    }
    await load(secret);
  }

  return (
    <main className="ops-page">
      <header className="ops-head">
        <Link className="wordmark" href="/"><span className="wordmark__mark">⬡</span><span>TerraRun</span></Link>
        <p className="kicker">OPERATOR DESK</p>
        <h1>Review what runners flag.</h1>
        <p className="ops-head__sub">Two queues, one secret. Every decision is recorded, and removing a message takes it out of every channel without erasing the report trail.</p>
        <form className="ops-unlock" onSubmit={(event) => { event.preventDefault(); void load(secret.trim()); }}>
          <input
            type="password"
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
            placeholder="ADMIN_SECRET"
            autoComplete="off"
            aria-label="Operator secret"
          />
          <button type="submit" className="primary-action" disabled={busy === "load" || !secret.trim()}>
            {busy === "load" ? "Checking" : "Unlock desk"}
          </button>
        </form>
        {error && <p className="ops-error" role="alert">{error}</p>}
        {status && !error && <p className="ops-status">{status}</p>}
      </header>

      <div className="ops-grid">
        <section className="ops-card">
          <div className="ops-card__head">
            <div>
              <p className="kicker">CHAT REPORTS</p>
              <h2>Flagged messages</h2>
            </div>
            <span className="ops-count">{reports ? reports.length : "–"}</span>
          </div>
          {!reports && <p className="ops-empty">Unlock the desk to load reports.</p>}
          {reports?.length === 0 && <p className="ops-empty">Nothing is waiting. The city chat is clean.</p>}
          <ol className="ops-list">
            {reports?.map((report) => (
              <li key={report.id} className="ops-report">
                <div className="ops-report__meta">
                  <b>{report.reason}</b>
                  <small>{report.sender ?? "unknown sender"} → reported by {report.reporter}</small>
                </div>
                <blockquote>{report.body ?? "(message no longer exists)"}</blockquote>
                <div className="ops-actions">
                  <button
                    type="button"
                    className="ops-remove"
                    disabled={busy !== ""}
                    onClick={() => void decide(`/api/moderation/reports/${report.id}/review`, "REMOVE")}
                  >
                    Remove message
                  </button>
                  <button
                    type="button"
                    disabled={busy !== ""}
                    onClick={() => void decide(`/api/moderation/reports/${report.id}/review`, "DISMISS")}
                  >
                    Dismiss
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="ops-card">
          <div className="ops-card__head">
            <div>
              <p className="kicker">CITY BEACONS</p>
              <h2>Content waiting on a person</h2>
            </div>
            <span className="ops-count">{campaigns ? campaigns.length : "–"}</span>
          </div>
          {!campaigns && <p className="ops-empty">Unlock the desk to load beacons.</p>}
          {campaigns?.length === 0 && <p className="ops-empty">No beacon is waiting for review.</p>}
          <ol className="ops-list">
            {campaigns?.map((campaign) => (
              <li key={campaign.id} className="ops-report">
                <div className="ops-report__meta">
                  <b>{campaign.title}</b>
                  <small>{campaign.owner ?? "unknown owner"} · {campaign.area} · {campaign.pack ?? "beacon pack"}</small>
                </div>
                <p className="ops-beacon-line">{campaign.tagline}</p>
                <a className="ops-beacon-link" href={campaign.landing_url} target="_blank" rel="noreferrer noopener">{campaign.landing_url}</a>
                <div className="ops-actions">
                  <button
                    type="button"
                    className="ops-approve"
                    disabled={busy !== ""}
                    onClick={() => void decide(`/api/sponsors/campaigns/${campaign.id}/review`, "APPROVE")}
                  >
                    Approve for its window
                  </button>
                  <button
                    type="button"
                    className="ops-remove"
                    disabled={busy !== ""}
                    onClick={() => void decide(`/api/sponsors/campaigns/${campaign.id}/review`, "REJECT")}
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
