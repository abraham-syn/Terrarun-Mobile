"use client";

import { FormEvent, useEffect, useState } from "react";
import { PwaControls } from "@/components/pwa-controls";
import { RunnerAvatar } from "@/components/runner-avatar";

type Hub = "board" | "city" | "squads" | "chat" | null;
type Leader = { username: string; territory: number; area?: { label: string }; xp: number; rank: number };
type Squad = { id: string; name: string; handle: string; description: string; members: string[] };
type Chat = { id: string; sender_id: string; sender_username?: string; body: string; created_at: string };
type DirectChat = { channel_id: string; runner_id: string; username: string; preview: string; created_at: string };
type CityOverview = {
  areas: Array<{ name: string; blocks: number; runners: number; status: string }>;
  battle: { leader: string; leader_blocks: number; challenger: string; behind: number };
  squad_roll_call: { needed: number; message: string };
  street_gist: Array<{ message: string }>;
  events: Array<{ id: string; label: string; when: string; reward: string }>;
  city_moment: { label: string; progress: number; target: number; reward: string };
  identities: string[];
  privacy: string;
};
const api = process.env.NEXT_PUBLIC_API_BASE_URL;

export function GameHub({ accessToken, onSquadInteraction }: { accessToken?: string; onSquadInteraction?: () => void }) {
  const [hub, setHub] = useState<Hub>(null);
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [loadingLeaders, setLoadingLeaders] = useState(false);
  const [city, setCity] = useState<CityOverview | null>(null);
  const [squads, setSquads] = useState<Squad[]>([]);
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Chat[]>([]);
  const [directChats, setDirectChats] = useState<DirectChat[]>([]);
  const [activeDirect, setActiveDirect] = useState<DirectChat | null>(null);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (hub !== "board" || !api) return;
    setLoadingLeaders(true); setNotice("");
    fetch(`${api}/api/game/leaderboard`).then((response) => response.ok ? response.json() : []).then(setLeaders).catch(() => setNotice("The city board is taking a breather.")).finally(() => setLoadingLeaders(false));
  }, [hub]);
  useEffect(() => {
    if (hub !== "city" || !api) return;
    fetch(`${api}/api/city/overview`).then((response) => response.ok ? response.json() : null).then(setCity).catch(() => setNotice("City Life is warming up—try again shortly."));
  }, [hub]);
  useEffect(() => {
    if (hub !== "chat" || !api) return;
    if (!accessToken) { setNotice("Create your runner to join the city chat."); return; }
    const headers = { Authorization: `Bearer ${accessToken}` };
    Promise.all([
      fetch(`${api}/api/chat/GLOBAL`, { headers }).then((response) => response.ok ? response.json() : []),
      fetch(`${api}/api/chat/pings`, { headers }).then((response) => response.ok ? response.json() : []),
    ]).then(([cityMessages, pings]) => { setMessages(cityMessages); setDirectChats(pings); }).catch(() => setNotice("Chat is temporarily unavailable."));
  }, [accessToken, hub]);

  async function findSquads(value = query) {
    if (!api || !value.trim()) return;
    const response = await fetch(`${api}/api/squads/search?q=${encodeURIComponent(value)}`);
    setSquads(response.ok ? await response.json() : []);
  }
  async function join(id: string) {
    if (!api || !accessToken) return setNotice("Create your runner before joining a squad.");
    const response = await fetch(`${api}/api/squads/${id}/join`, { method: "POST", headers: { Authorization: `Bearer ${accessToken}` } });
    if (response.ok) onSquadInteraction?.();
    setNotice(response.ok ? "You joined the squad. Your future claims count together." : "That squad could not be joined.");
  }
  async function createSquad(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!api || !accessToken) return setNotice("Create your runner before leading a squad.");
    const form = new FormData(event.currentTarget);
    const response = await fetch(`${api}/api/squads`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ name: form.get("name"), handle: form.get("handle"), description: form.get("description"), visibility: form.get("visibility") }) });
    if (response.ok) onSquadInteraction?.();
    setNotice(response.ok ? "Squad created. Invite runners with your @handle." : (await response.json().catch(() => ({}))).detail ?? "Could not create that squad.");
  }
  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!api || !accessToken || !message.trim()) return;
    const response = await fetch(`${api}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ channel_type: activeDirect ? "DIRECT" : "GLOBAL", channel_id: activeDirect?.channel_id, body: message.trim() }) });
    if (response.ok) { const created = await response.json() as Chat; setMessage(""); setMessages((current) => [...current, created]); }
  }
  async function openDirect(chat: DirectChat) {
    if (!api || !accessToken) return;
    const response = await fetch(`${api}/api/chat/DIRECT?channel_id=${encodeURIComponent(chat.channel_id)}`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!response.ok) return setNotice("That private chat is not available right now.");
    setActiveDirect(chat);
    setMessages(await response.json());
  }
  async function shareClaim() {
    const text = "I just took 8 blocks in my area on TerraRun. Come and collect yours. ✦";
    try {
      if (navigator.share) await navigator.share({ title: "TerraRun claim", text, url: window.location.origin });
      else { await navigator.clipboard.writeText(`${text} ${window.location.origin}`); setNotice("Your WhatsApp-ready claim card text is copied."); }
    } catch { /* A dismissed share sheet is not an error. */ }
  }

  return <>
    <nav className="game-nav" aria-label="Game menu">
      <button onClick={() => setHub("board")}>Board</button><button onClick={() => setHub("city")}>City life</button><button onClick={() => setHub("squads")}>Squads</button><button onClick={() => setHub("chat")}>Chat</button>
    </nav>
    {hub && <aside className="game-sheet" aria-label={`${hub} panel`}>
      <button className="close" onClick={() => setHub(null)} aria-label="Close panel">×</button>
      {hub === "board" && <><p className="kicker">CITY LEADERBOARD · LAND AREA</p><h2>The streets are up for grabs.</h2><div className="leaderboard-prize"><span>WEEKLY CITY PRIZE</span><b>✦ Crown the map</b><small>Top runners get the season badge and a rare trail.</small></div>{loadingLeaders ? <p className="leaderboard-empty">Scanning the city board…</p> : leaders.length ? <><div className="leaderboard-podium">{leaders.slice(0, 3).map((runner) => <article key={`podium-${runner.rank}`} className={`podium-runner podium-runner--${runner.rank}`}><RunnerAvatar seed={runner.username} size={44} /><b>#{runner.rank}</b><span>{runner.username}</span><small>{runner.area?.label ?? `${runner.territory} blocks`}</small></article>)}</div><ol className="leaderboard">{leaders.map((runner) => <li key={runner.rank}><b>#{runner.rank} {runner.username}</b><span>{runner.area?.label ?? `${runner.territory} blocks`} · {runner.xp} XP</span></li>)}</ol></> : <ol className="leaderboard"><li>Be the first runner on this map.</li></ol>}</>}
      {hub === "city" && <><p className="kicker">CITY LIFE · OPT-IN & APPROXIMATE</p><h2>What the city is talking about.</h2>{city ? <div className="city-life"><section className="city-battle"><span>AREA BATTLE</span><b>{city.battle.leader} is leading {city.battle.challenger}</b><small>{city.battle.behind} blocks apart this week.</small></section><section><h3>Your area is heating up</h3><div className="area-board">{city.areas.map((area) => <div key={area.name}><b>{area.name}</b><span>{area.blocks} blocks · {area.runners} runners</span></div>)}</div></section><section className="roll-call"><b>✦ {city.squad_roll_call.message}</b><small>Join or create a squad to take part.</small></section><section><h3>Street gist</h3>{city.street_gist.map((gist, index) => <p className="gist" key={index}>◌ {gist.message}</p>)}<small>{city.privacy}</small></section><section><h3>Limited city drops</h3>{city.events.map((event) => <div className="event-card" key={event.id}><b>{event.label}</b><span>{event.when} · {event.reward}</span></div>)}</section><section><h3>Community unlock</h3><div className="moment-progress"><span style={{ width: `${city.city_moment.progress / city.city_moment.target * 100}%` }} /></div><small>{city.city_moment.progress}/{city.city_moment.target} · {city.city_moment.reward}</small></section><section><h3>Earned local identities</h3><div className="identity-row">{city.identities.map((identity) => <span key={identity}>{identity}</span>)}</div></section></div> : <p className="leaderboard-empty">Reading the city signal…</p>}<button className="share-card" onClick={() => void shareClaim()}>↗ Share a claim to WhatsApp</button><PwaControls accessToken={accessToken} /></>}
      {hub === "squads" && <><p className="kicker">FIND YOUR CREW</p><h2>Run together. Hold together.</h2><p className="hub-notice">Use private squads as campus, estate, office, gym, or friend-group boards.</p><form className="search-row" onSubmit={(event) => { event.preventDefault(); void findSquads(); }}><input aria-label="Find a squad" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search @handle"/><button>Search</button></form>{squads.map((squad) => <article className="squad-row" key={squad.id}><div><b>{squad.name} <small>@{squad.handle}</small></b><p>{squad.description || `${squad.members.length} runners`}</p></div><button onClick={() => void join(squad.id)}>Join</button></article>)}<details><summary>Lead a new squad</summary><form className="squad-form" onSubmit={createSquad}><input name="name" required placeholder="Squad name"/><input name="handle" required placeholder="@handle"/><input name="description" placeholder="Campus, office, estate, gym, or friends"/><select name="visibility" aria-label="Squad visibility"><option value="PUBLIC">Public city board</option><option value="PRIVATE">Private community board</option></select><button className="primary-action">Create squad</button></form></details></>}
      {hub === "chat" && <><p className="kicker">{activeDirect ? "RUNNER CHAT" : "CITY CHAT"}</p><h2>{activeDirect ? `Chat with ${activeDirect.username}.` : "Keep it kind. Keep moving."}</h2>{activeDirect ? <button className="back-to-city" onClick={() => { setActiveDirect(null); setMessages([]); }}>← Back to city chat</button> : directChats.length ? <section className="ping-inbox"><b>Runner pings</b>{directChats.map((chat) => <button key={chat.channel_id} onClick={() => void openDirect(chat)}><RunnerAvatar seed={chat.username} size={30} /><span><strong>{chat.username}</strong><small>{chat.preview}</small></span><i>Reply →</i></button>)}</section> : null}<div className="chat-log">{messages.length ? messages.map((entry) => <p key={entry.id}><b>{entry.sender_username ?? "Runner"}</b> {entry.body}</p>) : <p>{activeDirect ? "Their ping started this chat. Send your reply." : "No messages yet. Break the ice after your run."}</p>}</div><form className="search-row" onSubmit={sendMessage}><input aria-label={activeDirect ? `Message ${activeDirect.username}` : "Message the city"} value={message} onChange={(event) => setMessage(event.target.value)} maxLength={500} disabled={!accessToken} placeholder={accessToken ? activeDirect ? `Reply to ${activeDirect.username}` : "Message the city" : "Create a runner to chat"}/><button disabled={!accessToken}>Send</button></form></>}
      {notice && <p className="hub-notice">{notice}</p>}
    </aside>}
  </>;
}
