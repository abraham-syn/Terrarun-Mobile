"use client";

import { FormEvent, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { clearApiFailure, failureHint, installFailureCapture, lastApiFailure, OPEN_SUPPORT_EVENT, ticketContext } from "@/lib/support-context";

const api = process.env.NEXT_PUBLIC_API_BASE_URL;
const MIN_BODY = 10;
const MAX_BODY = 600;

type Topic = { key: string; label: string };
type Ticket = { id: string; topic: string; topic_label: string; body: string; page: string | null; request_id: string | null; status: "OPEN" | "ANSWERED"; answer: string | null; created_at: string };
type History = { topics: Topic[]; tickets: Ticket[]; remaining_today: number };

const DEFAULT_TOPICS: Topic[] = [{ key: "OTHER", label: "Something else" }];

export function SupportDesk({ accessToken }: { accessToken?: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [history, setHistory] = useState<History | null>(null);
  const [topic, setTopic] = useState("GPS");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const [attached, setAttached] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    installFailureCapture();
    const show = () => setOpen(true);
    window.addEventListener(OPEN_SUPPORT_EVENT, show);
    return () => window.removeEventListener(OPEN_SUPPORT_EVENT, show);
  }, []);

  useEffect(() => {
    if (!open || !api || !accessToken) return;
    let cancelled = false;
    setAttached(failureHint(lastApiFailure()));
    fetch(`${api}/api/support/tickets`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(async (response) => (response.ok ? (await response.json()) as History : null))
      .then((data) => {
        if (cancelled || !data) return;
        setHistory(data);
        setTopic((current) => (data.topics.some((entry) => entry.key === current) ? current : data.topics[0].key));
      })
      .catch(() => { if (!cancelled) setStatus("The help desk is not answering right now. Try again in a little while."); });
    return () => { cancelled = true; };
  }, [accessToken, open]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!api || !accessToken || sending) return;
    const words = body.trim();
    if (words.length < MIN_BODY) return setStatus(`Tell us in at least ${MIN_BODY} characters — what happened, and when.`);
    setSending(true);
    setStatus("");
    const context = ticketContext(lastApiFailure(), window.location.pathname);
    try {
      const response = await fetch(`${api}/api/support/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ topic, body: words, ...context }),
      });
      const result = await response.json().catch(() => ({})) as { detail?: string; id?: string };
      if (!response.ok || !result.id) return setStatus(result.detail || "That request could not be sent. Try again shortly.");
      const created: Ticket = {
        id: result.id, topic, topic_label: (history?.topics.find((entry) => entry.key === topic)?.label) ?? topic,
        body: words, page: context.page ?? null, request_id: context.request_id ?? null, status: "OPEN", answer: null, created_at: new Date().toISOString(),
      };
      setHistory((current) => current ? { ...current, tickets: [created, ...current.tickets], remaining_today: Math.max(0, current.remaining_today - 1) } : current);
      setBody(""); setAttached(null); clearApiFailure();
      setStatus("Sent. You will see the answer in your city pulse the moment a person replies.");
    } catch {
      setStatus("We could not reach TerraRun. Check your connection and send it again.");
    } finally {
      setSending(false);
    }
  }

  const topics = history?.topics ?? DEFAULT_TOPICS;
  const roomLeft = history?.remaining_today ?? 1;
  const sheet = <div className="auth-scrim" role="dialog" aria-modal="true" aria-label="Get help">
    <section className="auth-sheet support-sheet">
      <button type="button" className="close" onClick={() => { setOpen(false); setStatus(""); }} aria-label="Close help">×</button>
      <span className="tiny-icon">?</span>
      <p className="kicker">GET HELP · A PERSON READS EVERY ONE OF THESE</p>
      <h2>What went wrong?</h2>
      {!accessToken ? <p>TerraRun needs to know which runner is asking. Create your runner first, then come back here.</p> : <>
        <div className="board-filters" role="group" aria-label="What your request is about">
          {topics.map((entry) => <button key={entry.key} type="button" className={topic === entry.key ? "active" : ""} onClick={() => setTopic(entry.key)}>{entry.label}</button>)}
        </div>
        <form className="squad-form support-form" onSubmit={submit}>
          <textarea aria-label="Describe the problem" value={body} onChange={(event) => setBody(event.target.value)} maxLength={MAX_BODY} rows={5}
            placeholder="The run stopped at the third minute and the map never showed my loop closing." disabled={sending || roomLeft === 0}/>
          <div className="support-form__row">
            <small>{body.trim().length}/{MAX_BODY}{roomLeft === 0 ? " · queue full for today" : ""}</small>
            <button className="primary-action" type="submit" disabled={sending || roomLeft === 0 || body.trim().length < MIN_BODY}>{sending ? "Sending…" : "Send to support"} <span>→</span></button>
          </div>
        </form>
        {attached && <p className="support-attached" title="Only the request code travels, never your route or your coordinates.">◌ Attached for the operator: {attached}</p>}
        {status && <p className="auth-message" role="status">{status}</p>}
        {history && history.tickets.length > 0 && <div className="support-history" aria-label="Your requests">
          <b>Your requests</b>
          {history.tickets.map((ticket) => <article key={ticket.id}>
            <div className="support-ticket__head"><span>{ticket.topic_label}</span><i className={ticket.status.toLowerCase()}>{ticket.status === "ANSWERED" ? "answered" : "waiting"}</i></div>
            <p>{ticket.body}</p>
            {ticket.answer && <p className="support-ticket__answer">{ticket.answer}</p>}
            <small>{new Date(ticket.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}{ticket.request_id ? ` · request ${ticket.request_id}` : ""}</small>
          </article>)}
        </div>}
      </>}
    </section>
  </div>;

  return open && mounted ? createPortal(sheet, document.body) : null;
}
