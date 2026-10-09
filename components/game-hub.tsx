"use client";

import { FormEvent, useEffect, useState } from "react";
import { RunnerAvatar } from "@/components/runner-avatar";

type Hub = "board" | "squads" | "chat" | null;
type Leader = { username: string; territory: number; xp: number; rank: number };
type Squad = { id: string; name: string; handle: string; description: string; members: string[] };
type Chat = { id: string; sender_id: string; body: string; created_at: string };
const api = process.env.NEXT_PUBLIC_API_BASE_URL;

export function GameHub({ accessToken }: { accessToken?: string }) {
  const [hub, setHub] = useState<Hub>(null);
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [loadingLeaders, setLoadingLeaders] = useState(false);
  const [squads, setSquads] = useState<Squad[]>([]);
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Chat[]>([]);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");

  const headers: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  useEffect(() => {
    if (hub !== "board" || !api) return;
    setLoadingLeaders(true);
    setNotice("");
    fetch(`${api}/api/game/leaderboard`)
      .then((response) => response.ok ? response.json() : [])
      .then(setLeaders)
      .catch(() => setNotice("The city board is taking a breather."))
      .finally(() => setLoadingLeaders(false));
  }, [hub]);
  useEffect(() => {
    if (hub !== "chat" || !api) return;
    if (!accessToken) { setNotice("Create your runner to join the city chat."); return; }
    fetch(`${api}/api/chat/GLOBAL`, { headers }).then((response) => response.ok ? response.json() : []).then(setMessages).catch(() => setNotice("Chat is temporarily unavailable."));
  }, [accessToken, hub]);

  async function findSquads(value = query) {
    if (!api || !value.trim()) return;
    const response = await fetch(`${api}/api/squads/search?q=${encodeURIComponent(value)}`);
    setSquads(response.ok ? await response.json() : []);
  }
  async function join(id: string) {
    if (!api || !accessToken) return setNotice("Create your runner before joining a squad.");
    const response = await fetch(`${api}/api/squads/${id}/join`, { method: "POST", headers });
    setNotice(response.ok ? "You joined the squad. Your future claims count together." : "That squad could not be joined.");
  }
  async function createSquad(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!api || !accessToken) return setNotice("Create your runner before leading a squad.");
    const form = new FormData(event.currentTarget);
    const response = await fetch(`${api}/api/squads`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ name: form.get("name"), handle: form.get("handle"), description: form.get("description") }) });
    setNotice(response.ok ? "Squad created. Invite runners with your @handle." : (await response.json().catch(() => ({}))).detail ?? "Could not create that squad.");
  }
  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!api || !accessToken || !message.trim()) return;
    const response = await fetch(`${api}/api/chat`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ channel_type: "GLOBAL", body: message.trim() }) });
    if (response.ok) {
      const created = await response.json() as Chat;
      setMessage("");
      setMessages((current) => [...current, created]);
    }
  }

  return <>
    <nav className="game-nav" aria-label="Game menu">
      <button onClick={() => setHub("board")}>Leaderboard</button>
      <button onClick={() => setHub("squads")}>Squads</button>
      <button onClick={() => setHub("chat")}>Chat</button>
    </nav>
    {hub && <aside className="game-sheet" aria-label={`${hub} panel`}>
      <button className="close" onClick={() => setHub(null)} aria-label="Close panel">×</button>
      {hub === "board" && <><p className="kicker">CITY LEADERBOARD</p><h2>The streets are up for grabs.</h2><div className="leaderboard-prize"><span>WEEKLY CITY PRIZE</span><b>✦ Crown the map</b><small>Top runners get the season badge and a rare trail.</small></div>{loadingLeaders ? <p className="leaderboard-empty">Scanning the city board…</p> : leaders.length ? <><div className="leaderboard-podium">{leaders.slice(0, 3).map((runner) => <article key={`podium-${runner.rank}`} className={`podium-runner podium-runner--${runner.rank}`}><RunnerAvatar seed={runner.username} size={44} /><b>#{runner.rank}</b><span>{runner.username}</span><small>{runner.territory} blocks</small></article>)}</div><ol className="leaderboard">{leaders.map((runner) => <li key={runner.rank}><b>#{runner.rank} {runner.username}</b><span>{runner.territory} blocks · {runner.xp} XP</span></li>)}</ol></> : <ol className="leaderboard"><li>Be the first runner on this map.</li></ol>}</>}
      {hub === "squads" && <><p className="kicker">FIND YOUR CREW</p><h2>Run together. Hold together.</h2><form className="search-row" onSubmit={(event) => { event.preventDefault(); void findSquads(); }}><input aria-label="Find a squad" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search @handle"/><button>Search</button></form>{squads.map((squad) => <article className="squad-row" key={squad.id}><div><b>{squad.name} <small>@{squad.handle}</small></b><p>{squad.description || `${squad.members.length} runners`}</p></div><button onClick={() => void join(squad.id)}>Join</button></article>)}<details><summary>Lead a new squad</summary><form className="squad-form" onSubmit={createSquad}><input name="name" required placeholder="Squad name"/><input name="handle" required placeholder="@handle"/><input name="description" placeholder="What are you claiming?"/><button className="primary-action">Create squad</button></form></details></>}
      {hub === "chat" && <><p className="kicker">CITY CHAT</p><h2>Keep it kind. Keep moving.</h2><div className="chat-log">{messages.length ? messages.map((entry) => <p key={entry.id}><b>Runner</b> {entry.body}</p>) : <p>No messages yet. Break the ice after your run.</p>}</div><form className="search-row" onSubmit={sendMessage}><input aria-label="Message the city" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={500} disabled={!accessToken} placeholder={accessToken ? "Message the city" : "Create a runner to chat"}/><button disabled={!accessToken}>Send</button></form></>}
      {notice && <p className="hub-notice">{notice}</p>}
    </aside>}
  </>;
}
