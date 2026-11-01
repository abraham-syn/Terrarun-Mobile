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

type SupportRow = {
  id: string;
  topic: string;
  topic_label: string;
  body: string;
  page: string | null;
  request_id: string | null;
  purchase_reference: string | null;
  runner: string | null;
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

type PurchaseRow = {
  id: string;
  reference: string;
  username: string | null;
  sku: string;
  amount_kobo: number;
  status: string;
  created_at: string | null;
  completed_at: string | null;
  refunded_at: string | null;
  refund_reason: string | null;
};

type Revenue = {
  checked_at: string;
  gross_kobo: number;
  refunded_kobo: number;
  net_kobo: number;
  pending_purchases: number;
  failed_purchases: number;
  daily: Array<{ day: string; gross_kobo: number; purchases: number }>;
  beacons: Record<string, number>;
  purchases: PurchaseRow[];
};

const naira = (kobo: number) => (kobo / 100).toLocaleString("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
const PURCHASE_LABELS: Record<string, string> = {
  COMPLETED: "Paid",
  REFUNDED: "Refunded",
  PENDING: "Pending",
  FAILED_TO_START: "Failed",
  REJECTED: "Rejected",
};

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
  const [tickets, setTickets] = useState<SupportRow[] | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [alerts, setAlerts] = useState<AlertBoard | null>(null);
  const [revenue, setRevenue] = useState<Revenue | null>(null);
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
    const [queue, tickets, beacons, pulse, integrity, thresholds, ledger] = await Promise.all([
      fetch(`${api}/api/moderation/reports`, { headers }),
      fetch(`${api}/api/ops/support`, { headers }),
      fetch(`${api}/api/sponsors/review`, { headers }),
      fetch(`${api}/api/ops/analytics`, { headers }),
      fetch(`${api}/api/ops/integrity`, { headers }),
      fetch(`${api}/api/ops/alerts`, { headers }),
      fetch(`${api}/api/ops/revenue`, { headers }),
    ]);
    const statuses = [queue.status, tickets.status, beacons.status, pulse.status, integrity.status, thresholds.status, ledger.status];
    const reset = () => {
      setReports(null);
      setTickets(null);
      setCampaigns(null);
      setAnalytics(null);
      setAlerts(null);
      setRevenue(null);
      setFlagged(null);
      setStatus("");
    };
    if (statuses.includes(503)) {
      reset();
      setError("The backend has no ADMIN_SECRET yet, so review is switched off.");
    } else if (statuses.includes(401)) {
      reset();
      setError("That operator secret was not accepted.");
    } else if (!queue.ok || !tickets.ok || !beacons.ok || !pulse.ok || !integrity.ok || !thresholds.ok || !ledger.ok) {
      setStatus("");
      setError("The review desk could not be reached. Try again in a moment.");
    } else {
      setReports(await queue.json() as Report[]);
      setTickets(await tickets.json() as SupportRow[]);
      setCampaigns(await beacons.json() as Campaign[]);
      setAnalytics(await pulse.json() as Analytics);
      setAlerts(await thresholds.json() as AlertBoard);
      setRevenue(await ledger.json() as Revenue);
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
  const dailyPeak = Math.max(1, ...(revenue?.daily.map((entry) => entry.gross_kobo) ?? [0]));

  async function refund(purchase: PurchaseRow) {
    if (!api) return;
    const reason = window.prompt(
      `Refund ${naira(purchase.amount_kobo)} to @${purchase.username ?? "runner"} for ${purchase.sku}?\n\nIssue it at Paystack first, then record it here. Add a note for the ledger.`,
      "Operator desk refund",
    );
    if (reason === null) return;
    setBusy(`refund:${purchase.id}`);
    setError("");
    const response = await fetch(`${api}/api/ops/purchases/${purchase.id}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ reason }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as { detail?: string };
      setError(body.detail ?? "That refund was not recorded.");
      setBusy("");
      return;
    }
    await load(secret);
  }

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

  async function answer(ticket: SupportRow) {
    if (!api) return;
    const where = ticket.page ? `Last on ${ticket.page}` : "No page recorded";
    const reply = window.prompt(
      `Answer @${ticket.runner ?? "runner"} · ${ticket.topic_label}\n\n"${ticket.body}"\n\n${where}${ticket.request_id ? ` · request ${ticket.request_id} is in the logs` : ""}\n\nWrite 5 to 600 characters. The runner sees this in their city pulse.`,
      "Thanks for flagging this — ",
    );
    if (reply === null) return;
    setBusy(`answer:${ticket.id}`);
    setError("");
    const response = await fetch(`${api}/api/ops/support/${ticket.id}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ answer: reply }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as { detail?: string };
      setError(body.detail ?? "That answer was not sent.");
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
        <p className="ops-head__sub">One secret, every queue. Help requests, chat reports, beacons, money and movement are reviewed here — each decision is recorded, an answer reaches the runner, and a refund closes exactly what it delivered.</p>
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

      {revenue && (
        <section className="ops-revenue">
          <div className="ops-card__head">
            <div>
              <p className="kicker">MONEY LOOP</p>
              <h2>What came in, what went back.</h2>
            </div>
            <span className="ops-count">{revenue.purchases.length} recent</span>
          </div>
          <div className="ops-revenue__totals">
            <div><b>{naira(revenue.net_kobo)}</b><small>net after refunds</small></div>
            <div><b>{naira(revenue.gross_kobo)}</b><small>gross collected</small></div>
            <div><b>{naira(revenue.refunded_kobo)}</b><small>refunded</small></div>
            <div><b>{revenue.pending_purchases}</b><small>checkouts pending</small></div>
            <div><b>{revenue.failed_purchases}</b><small>failed checkouts</small></div>
            <div><b>{revenue.beacons.ACTIVE ?? 0}</b><small>beacons live</small></div>
          </div>
          {revenue.daily.length > 0 && (
            <div className="ops-revenue__panel">
              <p className="kicker">PAID · LAST 14 DAYS</p>
              <div className="ops-bars">
                {revenue.daily.map((entry) => (
                  <div key={entry.day} className="ops-bar" title={`${entry.day}: ${naira(entry.gross_kobo)} from ${entry.purchases} purchase${entry.purchases === 1 ? "" : "s"}`}>
                    <i style={{ height: `${Math.round(entry.gross_kobo * 100 / dailyPeak)}%` }} />
                    <small>{entry.day.slice(8)}</small>
                  </div>
                ))}
              </div>
            </div>
          )}
          <p className="kicker">RECENT PURCHASES</p>
          {revenue.purchases.length === 0
            ? <p className="ops-empty">No one has checked out yet. The store is open when they do.</p>
            : (
              <ul className="ops-purchases">
                {revenue.purchases.map((purchase) => (
                  <li key={purchase.id} className="ops-purchase">
                    <div className="ops-purchase__meta">
                      <b>{naira(purchase.amount_kobo)} · {purchase.sku.replace(/_/g, " ")}</b>
                      <small>
                        @{purchase.username ?? "unknown runner"} · {purchase.reference}
                        {purchase.created_at ? ` · ${new Date(purchase.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}` : ""}
                      </small>
                    </div>
                    <div className="ops-purchase__side">
                      <span className={`ops-chip is-${purchase.status.toLowerCase()}`}>{PURCHASE_LABELS[purchase.status] ?? purchase.status}</span>
                      {purchase.status === "COMPLETED" && (
                        <button type="button" disabled={busy !== ""} onClick={() => void refund(purchase)}>Record refund</button>
                      )}
                    </div>
                    {purchase.refund_reason && <small className="ops-purchase__note">Refund note: {purchase.refund_reason}</small>}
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
              <p className="kicker">RUNNER HELP</p>
              <h2>Requests waiting on an answer</h2>
            </div>
            <span className="ops-count">{tickets ? tickets.length : "–"}</span>
          </div>
          {!tickets && <p className="ops-empty">Unlock the desk to load help requests.</p>}
          {tickets?.length === 0 && <p className="ops-empty">No runner is waiting on a reply.</p>}
          <ol className="ops-list">
            {tickets?.map((ticket) => (
              <li key={ticket.id} className="ops-report">
                <div className="ops-report__meta">
                  <b>{ticket.topic_label}</b>
                  <small>@{ticket.runner ?? "runner"} · {new Date(ticket.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</small>
                </div>
                <blockquote>{ticket.body}</blockquote>
                <small className="ops-ticket-context">
                  {ticket.page ? `On ${ticket.page}` : "No page recorded"}
                  {ticket.request_id ? ` · request ${ticket.request_id}` : ""}
                  {ticket.purchase_reference ? ` · payment ${ticket.purchase_reference}` : ""}
                </small>
                <div className="ops-actions">
                  <button type="button" className="ops-approve" disabled={busy !== ""} onClick={() => void answer(ticket)}>Answer</button>
                </div>
              </li>
            ))}
          </ol>
        </section>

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
