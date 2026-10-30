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

type IntegrityRow = {
  run_id: string;
  username: string;
  distance_meters: number;
  ended_at: string;
  score: number;
  findings: Array<{ code: string; detail: string }>;
  decision: string | null;
  reviewed_at: string | null;
};

type Analytics = {
  updated_at: string;
  funnel: Array<{ step: string; runners: number }>;
  cohorts: Array<{ day: string; signups: number; d1: number; d7: number | null }>;
  daily_active: Array<{ day: string; runners: number }>;
  totals: { new_runners_30d: number; runs_7d: number };
};

type AlertRow = { code: string; severity: string; title: string; detail: string; value: number; threshold: number };
type AlertBoard = { checked_at: string; status: "ok" | "attention"; alerts: AlertRow[] };

const FUNNEL_LABELS: Record<string, string> = {
  onboarding_completed: "Onboarded",
  first_gps_fix: "First GPS fix",
  first_claimed_block: "First block",
  first_loop: "First loop",
  first_squad_interaction: "First crew touch",
  week_one_return: "Returned in week one",
};

export function OpsConsole() {
  const [secret, setSecret] = useState("");
  const [reports, setReports] = useState<Report[] | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [alerts, setAlerts] = useState<AlertBoard | null>(null);
  const [flagged, setFlagged] = useState<IntegrityRow[] | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async (key: string) => {
    if (!api || !key) return;
    setBusy("load");
    setError("");
    setStatus("Checking the desk…");
    const headers = { Authorization: `Bearer ${key}` };
    const [queue, beacons, pulse, integrity, thresholds] = await Promise.all([
      fetch(`${api}/api/moderation/reports`, { headers }),
      fetch(`${api}/api/sponsors/review`, { headers }),
      fetch(`${api}/api/ops/analytics`, { headers }),
      fetch(`${api}/api/ops/integrity`, { headers }),
      fetch(`${api}/api/ops/alerts`, { headers }),
    ]);
    const statuses = [queue.status, beacons.status, pulse.status, integrity.status, thresholds.status];
    const reset = () => {
      setReports(null);
      setCampaigns(null);
      setAnalytics(null);
      setAlerts(null);
      setFlagged(null);
      setStatus("");
    };
    if (statuses.includes(503)) {
      reset();
      setError("The backend has no ADMIN_SECRET yet, so review is switched off.");
    } else if (statuses.includes(401)) {
      reset();
      setError("That operator secret was not accepted.");
    } else if (!queue.ok || !beacons.ok || !pulse.ok || !integrity.ok || !thresholds.ok) {
      setStatus("");
      setError("The review desk could not be reached. Try again in a moment.");
    } else {
      setReports(await queue.json() as Report[]);
      setCampaigns(await beacons.json() as Campaign[]);
      setAnalytics(await pulse.json() as Analytics);
      setAlerts(await thresholds.json() as AlertBoard);
      setFlagged(await integrity.json() as IntegrityRow[]);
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

  const funnelTop = analytics?.funnel[0]?.runners ?? 0;
  const activePeak = Math.max(1, ...(analytics?.daily_active.map((entry) => entry.runners) ?? [0]));
  const activeToday = analytics ? analytics.daily_active[analytics.daily_active.length - 1]?.runners ?? 0 : 0;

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
        <p className="ops-head__sub">Four queues, one secret. Every decision is recorded, and removing a message takes it out of every channel without erasing the report trail.</p>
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

      {alerts && (
        <section className={alerts.status === "attention" ? "ops-alerts is-attention" : "ops-alerts"} aria-live="polite">
          <div className="ops-card__head">
            <div>
              <p className="kicker">RETENTION ALERTS</p>
              <h2>{alerts.status === "attention" ? "A threshold is broken." : "Every threshold holds."}</h2>
            </div>
            <span className="ops-count">{alerts.alerts.length || "OK"}</span>
          </div>
          {alerts.alerts.length === 0
            ? <p className="ops-empty">Daily actives, day-1 return and the onboarding funnel are all inside their floors.</p>
            : (
              <ul className="ops-alerts__list">
                {alerts.alerts.map((alert) => (
                  <li key={alert.code}>
                    <b>{alert.title}</b>
                    <span>{alert.detail}</span>
                    <small>measured {alert.value} · floor {alert.threshold}</small>
                  </li>
                ))}
              </ul>
            )}
        </section>
      )}

      {analytics && (
        <section className="ops-analytics">
          <div className="ops-card__head">
            <div>
              <p className="kicker">RETENTION PULSE</p>
              <h2>The last few weeks, honestly.</h2>
            </div>
            <span className="ops-count">{analytics.totals.runs_7d} runs · 7d</span>
          </div>
          <div className="ops-analytics__totals">
            <div><b>{analytics.totals.new_runners_30d}</b><small>new runners · 30d</small></div>
            <div><b>{activeToday}</b><small>moved today</small></div>
            <div><b>{analytics.totals.runs_7d}</b><small>runs finished · 7d</small></div>
          </div>
          <div className="ops-analytics__split">
            <div className="ops-analytics__panel">
              <p className="kicker">ONBOARDING FUNNEL · 30D</p>
              {analytics.funnel.map((step) => (
                <div key={step.step} className="ops-funnel-row">
                  <span>{FUNNEL_LABELS[step.step] ?? step.step}</span>
                  <div className="ops-funnel-track">
                    <i style={{ width: `${funnelTop ? Math.round(step.runners * 100 / funnelTop) : 0}%` }} />
                  </div>
                  <b>{step.runners}</b>
                </div>
              ))}
            </div>
            <div className="ops-analytics__panel">
              <p className="kicker">DAILY ACTIVE · 14D</p>
              <div className="ops-bars">
                {analytics.daily_active.map((entry) => (
                  <div key={entry.day} className="ops-bar" title={`${entry.day}: ${entry.runners} runners`}>
                    <i style={{ height: `${Math.round(entry.runners * 100 / activePeak)}%` }} />
                    <small>{entry.day.slice(8)}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="kicker">SIGNUP COHORTS · 14D</p>
          {analytics.cohorts.length === 0
            ? <p className="ops-empty">No signups in the last two weeks yet.</p>
            : (
              <table className="ops-cohorts">
                <thead>
                  <tr><th>Day</th><th>Signups</th><th>Day 1</th><th>Day 7</th></tr>
                </thead>
                <tbody>
                  {analytics.cohorts.map((cohort) => (
                    <tr key={cohort.day}>
                      <td>{cohort.day.slice(5)}</td>
                      <td>{cohort.signups}</td>
                      <td>{cohort.d1}%</td>
                      <td>{cohort.d7 === null ? "–" : `${cohort.d7}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </section>
      )}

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

        <section className="ops-card">
          <div className="ops-card__head">
            <div>
              <p className="kicker">RUN INTEGRITY</p>
              <h2>Flagged movement</h2>
            </div>
            <span className="ops-count">{flagged ? flagged.filter((row) => !row.decision).length : "–"}</span>
          </div>
          {!flagged && <p className="ops-empty">Unlock the desk to load flagged runs.</p>}
          {flagged?.length === 0 && <p className="ops-empty">Every recent finish passed its GPS check.</p>}
          <ol className="ops-list">
            {flagged?.map((row) => (
              <li key={row.run_id} className="ops-report">
                <div className="ops-report__meta">
                  <b>{row.username} · {row.distance_meters} m</b>
                  <small>score {row.score}/100 · {new Date(row.ended_at).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}</small>
                </div>
                <ul className="ops-findings">
                  {row.findings.map((finding) => <li key={finding.code}>{finding.detail}</li>)}
                </ul>
                {row.decision
                  ? <small className="ops-reviewed">Reviewed · {row.decision}</small>
                  : (
                    <div className="ops-actions">
                      <button type="button" className="ops-approve" disabled={busy !== ""} onClick={() => void decide(`/api/ops/integrity/${row.run_id}/review`, "CLEARED")}>Looks like a glitch</button>
                      <button type="button" className="ops-remove" disabled={busy !== ""} onClick={() => void decide(`/api/ops/integrity/${row.run_id}/review`, "CONFIRMED")}>Confirm abuse</button>
                    </div>
                  )}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
