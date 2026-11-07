"use client";

import { FormEvent, Fragment, ReactNode, useEffect, useRef, useState } from "react";
import { Building2, LayoutGrid, MessageCircle, ShoppingBag, Trophy, Users, X } from "lucide-react";
import { PwaControls } from "@/components/pwa-controls";
import { RunnerAvatar } from "@/components/runner-avatar";
import { GameStore } from "@/components/game-store";
import { shareRunCard } from "@/lib/share-card";
import { areaBattleCard, areaHeatCard, cupHoldsGround, districtCupNote, type AreaBattle } from "@/lib/area-boards";
import { blockedAgo, blockedHeading, type BlockedRunner } from "@/lib/blocked-runners";
import { blockSizeLabel, type TileArea } from "@/lib/tiles";
import { foldBoard, glanceLabel } from "@/lib/board-glance";
import { seasonCopy, type SeasonBody } from "@/lib/season-strip";

type Hub = "board" | "city" | "squads" | "chat" | "locker" | null;

const HUB_TABS: { id: Exclude<Hub, null>; label: string; Icon: typeof LayoutGrid }[] = [
  { id: "board", label: "Board", Icon: LayoutGrid },
  { id: "city", label: "City", Icon: Building2 },
  { id: "squads", label: "Crew", Icon: Users },
  { id: "chat", label: "Chat", Icon: MessageCircle },
  { id: "locker", label: "Locker", Icon: ShoppingBag },
];
type Leader = { username: string; territory: number; area?: TileArea; xp: number; rank: number };
type Squad = { id: string; name: string; handle: string; description: string; members: string[]; leader_id?: string | null };
type SquadInvite = { id: string; squad_id: string; squad_name: string; squad_handle: string; squad_description: string; members: number; inviter: string | null };
type SquadStanding = { rank: number; squad_id: string; name: string; handle: string; tiles: number; members: number; active_runners: number; is_mine: boolean };
type SquadBoard = { window: string; resets_at: string | null; entries: SquadStanding[]; mine: SquadStanding[] };
type RelayLeg = { user_id: string; username: string; distance_meters: number; ended_at: string };
type SquadRelay = { squad: string; goal_meters: number; distance_meters: number; legs: RelayLeg[]; runners: number; members: number; complete: boolean; resets_at: string };
type Rivalry = {
  squad: { id: string; name: string; handle: string; tiles: number };
  rival: { id: string; name: string; handle: string; tiles: number };
  ahead: number;
  resets_at: string;
};
type DistrictCupRow = { area: string; tiles: number; runners: number; rank: number; is_mine: boolean };
type DistrictCup = {
  window: string;
  resets_at: string | null;
  leader: DistrictCupRow | null;
  entries: DistrictCupRow[];
  mine: (DistrictCupRow & { gap: number }) | null;
};
type ScrapbookArea = { area: string; tiles: number; strongest: number; first_captured: string | null; last_captured: string | null };
type Scrapbook = { tiles: number; areas: ScrapbookArea[]; oldest_capture: string | null; newest_capture: string | null };
type CommunityRoute = { id: string; name: string; area: string; distance_meters: number; start: { latitude: number; longitude: number }; waypoints: Array<{ latitude: number; longitude: number }>; completions: number; completed: boolean; reward_xp: number };
type CommunityRoutes = { week: string; resets_at: string; routes: CommunityRoute[] };
type Chat = { id: string; sender_id: string; sender_username?: string; body: string; created_at: string };
type DirectChat = { channel_id: string; runner_id: string; username: string; preview: string; created_at: string };
type Beacon = { id: string; area: string; title: string; tagline: string; landing_url: string; image_url?: string | null; label: string };
type League = {
  tier: { id: string; label: string; floor: number };
  promote_to: string | null;
  promote_at: number | null;
  to_promote: number;
  xp: number;
  rank: number;
  size: number;
  week_opens: string;
  week_resets: string;
  standings: Array<{ rank: number; username: string; xp: number; is_me: boolean }>;
};
type CityHeatArea = { area: string; claims: number; previous: number; momentum: number | null; rank: number; gap: number };
type City = {
  areas: Array<{ name: string; blocks: number; weekly_claims: number; runners: number; status: string }>;
  area_heat?: { resets_at: string; areas: CityHeatArea[]; mine: CityHeatArea | null } | null;
  battle?: AreaBattle | null;
  squad_roll_call: { needed: number; message: string; handle?: string; progress?: number; target?: number; held_days?: number };
  street_gist: Array<{ message: string }>;
  events: Array<{ id: string; label: string; when: string; reward: string; active: boolean; joined: boolean }>;
  city_moment: { label: string; progress: number; target: number; unit: string; reward: string; unlocked: boolean; bonus_tokens: number; resets_at: string };
  identities: string[]; identity_catalog: string[]; personal_area?: string | null; home_area?: string | null;
  receipts: Array<{ type: string; title: string; body: string }>; privacy: string;
};
const api = process.env.NEXT_PUBLIC_API_BASE_URL;
const headers = (token?: string): Record<string, string> => token ? { Authorization: `Bearer ${token}` } : {};

const SHARE_NOTICES: Record<string, string> = {
  downloaded: "Card saved to your device. Post it to your story.",
  copied: "Share text copied — paste it anywhere.",
  unavailable: "This browser cannot share yet. Screenshot the map instead.",
};

export function GameHub({ accessToken, userId, latestRun, currentSquadId, defence, consistency, level, onSquadInteraction }: { accessToken?: string; userId?: string; latestRun?: { claimed: number; enclosed: number; distanceMeters: number; username?: string | null } | null; currentSquadId?: string | null; defence?: { days: number; best: number; today: boolean } | null; consistency?: number | null; level?: { level: number; level_xp: number; next_level_xp: number } | null; onSquadInteraction?: () => void }) {
  const [hub, setHub] = useState<Hub>(null); const [leaders, setLeaders] = useState<Leader[]>([]); const [loading, setLoading] = useState(false); const [leaderboardArea, setLeaderboardArea] = useState("Citywide"); const [leaderboardWindow, setLeaderboardWindow] = useState<"all" | "week">("all");
  const [city, setCity] = useState<City | null>(null); const [squads, setSquads] = useState<Squad[]>([]); const [mySquads, setMySquads] = useState<Squad[]>([]); const [invites, setInvites] = useState<SquadInvite[]>([]); const [crewBoard, setCrewBoard] = useState<SquadBoard | null>(null); const [rivalry, setRivalry] = useState<Rivalry | null>(null); const [query, setQuery] = useState("");
  const [league, setLeague] = useState<League | null>(null);
  const [relay, setRelay] = useState<SquadRelay | null>(null);
  const [cup, setCup] = useState<DistrictCup | null>(null);
  const [scrapbook, setScrapbook] = useState<Scrapbook | null>(null);
  const [community, setCommunity] = useState<CommunityRoutes | null>(null);
  const [season, setSeason] = useState<SeasonBody | null>(null);
  const [narrow, setNarrow] = useState(false);
  const battleCard = areaBattleCard(city?.battle ?? null);
  const heatCard = city?.area_heat?.mine ? areaHeatCard(city.area_heat.mine, city.area_heat.areas) : null;
  const [messages, setMessages] = useState<Chat[]>([]); const [directs, setDirects] = useState<DirectChat[]>([]); const [activeDirect, setActiveDirect] = useState<DirectChat | null>(null); const [chatMode, setChatMode] = useState<"GLOBAL" | "SQUAD">("GLOBAL"); const [message, setMessage] = useState(""); const [notice, setNotice] = useState(""); const [beacons, setBeacons] = useState<Beacon[]>([]); const [sharing, setSharing] = useState(false); const [blocked, setBlocked] = useState<BlockedRunner[]>([]);
  const shareLatestRun = async () => {
    if (!latestRun) return;
    setSharing(true);
    try {
      const outcome = await shareRunCard(
        { claimed: latestRun.claimed, enclosed: latestRun.enclosed, distanceMeters: latestRun.distanceMeters, area: city?.personal_area, username: latestRun.username },
        window.location.origin,
      );
      if (SHARE_NOTICES[outcome]) setNotice(SHARE_NOTICES[outcome]);
    } finally {
      setSharing(false);
    }
  };
  const seenBeacons = useRef<Set<string>>(new Set());
  const loadCity = async () => { if (!api) return; const response = await fetch(`${api}/api/city/overview`, { headers: headers(accessToken) }); if (!response.ok) throw new Error(); const overview = await response.json() as City; setCity(overview); const beaconResponse = await fetch(`${api}/api/sponsors/placements?area=${encodeURIComponent(overview.personal_area ?? "Citywide")}`); if (beaconResponse.ok) setBeacons(await beaconResponse.json() as Beacon[]); };
  useEffect(() => { if (hub !== "board" || !api) return; setLoading(true); const query = new URLSearchParams({ area: leaderboardArea, window: leaderboardWindow }); fetch(`${api}/api/game/leaderboard?${query}`).then((r) => r.ok ? r.json() : []).then(setLeaders).catch(() => setNotice("The city board is taking a breather.")).finally(() => setLoading(false)); if (accessToken) fetch(`${api}/api/game/league`, { headers: headers(accessToken) }).then((r) => r.ok ? r.json() : null).then(setLeague).catch(() => setLeague(null)); fetch(`${api}/api/game/district-cup?window=week`, { headers: headers(accessToken) }).then((r) => r.ok ? r.json() : null).then(setCup).catch(() => setCup(null)); fetch(`${api}/api/routes/community`, { headers: headers(accessToken) }).then((r) => r.ok ? r.json() : null).then(setCommunity).catch(() => setCommunity(null)); if (accessToken) fetch(`${api}/api/territory/scrapbook`, { headers: headers(accessToken) }).then((r) => r.ok ? r.json() : null).then(setScrapbook).catch(() => setScrapbook(null)); if (accessToken) fetch(`${api}/api/season`, { headers: headers(accessToken) }).then((r) => r.ok ? r.json() : null).then(setSeason).catch(() => setSeason(null)); }, [accessToken, hub, leaderboardArea, leaderboardWindow]);
  useEffect(() => { const media = window.matchMedia("(max-width: 620px)"); const apply = () => setNarrow(media.matches); apply(); media.addEventListener("change", apply); return () => media.removeEventListener("change", apply); }, []);
  useEffect(() => { if (hub === "city") void loadCity().catch(() => setNotice("City Life is warming up—try again shortly.")); }, [hub, accessToken]);
  useEffect(() => { document.documentElement.dataset.cityBloom = city?.city_moment.unlocked ? "true" : ""; }, [city?.city_moment.unlocked]);
  useEffect(() => {
    if (!api || !accessToken || hub !== "city" || !beacons.length) return;
    for (const beacon of beacons) {
      if (seenBeacons.current.has(beacon.id)) continue;
      seenBeacons.current.add(beacon.id);
      fetch(`${api}/api/sponsors/placements/${encodeURIComponent(beacon.id)}/impression`, { method: "POST", headers: headers(accessToken) })
        .then((response) => { if (!response.ok) seenBeacons.current.delete(beacon.id); })
        .catch(() => seenBeacons.current.delete(beacon.id));
    }
  }, [beacons, accessToken, hub]);
  useEffect(() => {
    if (hub !== "squads") return;
    if (api) fetch(`${api}/api/squads/leaderboard?window=week`, { headers: headers(accessToken) }).then((response) => response.ok ? response.json() : null).then(setCrewBoard).catch(() => setCrewBoard(null));
    if (accessToken) void loadSquads().catch(() => setNotice("Crews are taking a breather—try again shortly."));
  }, [hub, accessToken]);
  useEffect(() => {
    if (!api || !accessToken || hub !== "squads" || mySquads.length === 0) { setRelay(null); return; }
    fetch(`${api}/api/squads/${mySquads[0].id}/relay`, { headers: headers(accessToken) })
      .then((response) => response.ok ? response.json() : null)
      .then(setRelay)
      .catch(() => setRelay(null));
  }, [accessToken, hub, mySquads]);
  useEffect(() => { if (hub !== "chat" || !api) return; if (!accessToken) { setNotice("Create your runner to join the city chat."); return; } const load = () => { const current = activeDirect ? fetch(`${api}/api/chat/DIRECT?channel_id=${encodeURIComponent(activeDirect.channel_id)}`, { headers: headers(accessToken) }) : chatMode === "SQUAD" && currentSquadId ? fetch(`${api}/api/chat/SQUAD?channel_id=${encodeURIComponent(currentSquadId)}`, { headers: headers(accessToken) }) : fetch(`${api}/api/chat/GLOBAL`, { headers: headers(accessToken) }); Promise.all([current.then((r) => r.ok ? r.json() : []), fetch(`${api}/api/chat/pings`, { headers: headers(accessToken) }).then((r) => r.ok ? r.json() : []), fetch(`${api}/api/chat/blocks`, { headers: headers(accessToken) }).then((r) => r.ok ? r.json() : null)]).then(([chat, pings, blocks]) => { setMessages(chat); setDirects(pings); if (blocks) setBlocked(blocks as BlockedRunner[]); }).catch(() => setNotice("Chat is temporarily unavailable.")); }; load(); const poll = window.setInterval(load, 15_000); return () => window.clearInterval(poll); }, [activeDirect, accessToken, chatMode, currentSquadId, hub]);
  async function findSquads() { if (!api || !query.trim()) return; const response = await fetch(`${api}/api/squads/search?q=${encodeURIComponent(query)}`); setSquads(response.ok ? await response.json() : []); }
  async function loadSquads() {
    if (!api || !accessToken) { setMySquads([]); setInvites([]); setRivalry(null); return; }
    const [mine, waiting, matchup] = await Promise.all([
      fetch(`${api}/api/squads`, { headers: headers(accessToken) }),
      fetch(`${api}/api/squads/invites`, { headers: headers(accessToken) }),
      fetch(`${api}/api/squads/rivalry`, { headers: headers(accessToken) }),
    ]);
    if (mine.ok) setMySquads(await mine.json() as Squad[]);
    if (waiting.ok) setInvites(await waiting.json() as SquadInvite[]);
    setRivalry(matchup.ok ? await matchup.json() as Rivalry | null : null);
  }
  async function answerInvite(invite: SquadInvite, accept: boolean) {
    if (!api || !accessToken) return;
    const response = await fetch(`${api}/api/squads/invites/${encodeURIComponent(invite.id)}/${accept ? "accept" : "decline"}`, { method: "POST", headers: headers(accessToken) });
    if (response.ok) {
      if (accept) onSquadInteraction?.();
      setNotice(accept ? `You joined ${invite.squad_name}. Your claims now count together.` : `Invite from ${invite.squad_name} declined.`);
      await loadSquads();
    } else setNotice((await response.json().catch(() => ({}))).detail ?? "That invite could not be answered.");
  }
  async function inviteRunner(event: FormEvent<HTMLFormElement>, squadId: string) {
    event.preventDefault();
    if (!api || !accessToken) return;
    const form = new FormData(event.currentTarget);
    const target = event.currentTarget;
    const username = String(form.get("username") ?? "").trim();
    const response = await fetch(`${api}/api/squads/${encodeURIComponent(squadId)}/invites`, { method: "POST", headers: { "Content-Type": "application/json", ...headers(accessToken) }, body: JSON.stringify({ username }) });
    if (response.ok) { target.reset(); setNotice(`Invite sent to ${username}. They run with you once they accept.`); }
    else setNotice((await response.json().catch(() => ({}))).detail ?? "That runner could not be invited.");
  }
  async function leaveSquad(squad: Squad) {
    if (!api || !accessToken || !userId) return;
    const leading = squad.leader_id === userId;
    if (!window.confirm(leading ? (squad.members.length > 1 ? "Leave this crew? The earliest member takes over as leader." : "Leave this crew? It ends, because you are the last member.") : "Leave this crew?")) return;
    const response = await fetch(`${api}/api/squads/${encodeURIComponent(squad.id)}/members/${encodeURIComponent(userId)}`, { method: "DELETE", headers: headers(accessToken) });
    if (response.ok) { setNotice(leading && squad.members.length > 1 ? "You stepped away. The crew passes to the earliest member." : "You left the crew."); await loadSquads(); }
    else setNotice((await response.json().catch(() => ({}))).detail ?? "That crew could not be left right now.");
  }
  async function join(id: string) { if (!api || !accessToken) return setNotice("Create your runner before joining a squad."); const r = await fetch(`${api}/api/squads/${id}/join`, { method: "POST", headers: headers(accessToken) }); if (r.ok) { onSquadInteraction?.(); await loadSquads(); } setNotice(r.ok ? "You joined the squad. Your future claims count together." : "That squad could not be joined."); }
  async function createSquad(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!api || !accessToken) return setNotice("Create your runner before leading a squad."); const form = new FormData(event.currentTarget); const r = await fetch(`${api}/api/squads`, { method: "POST", headers: { "Content-Type": "application/json", ...headers(accessToken) }, body: JSON.stringify({ name: form.get("name"), handle: form.get("handle"), description: form.get("description"), visibility: form.get("visibility") }) }); if (r.ok) { onSquadInteraction?.(); await loadSquads(); } setNotice(r.ok ? "Squad created. Invite runners by username below." : (await r.json().catch(() => ({}))).detail ?? "Could not create that squad."); }
  async function nameRival(event: FormEvent<HTMLFormElement>, squadId: string) {
    event.preventDefault();
    if (!api || !accessToken) return setNotice("Create your runner before naming a rival.");
    const form = new FormData(event.currentTarget);
    const target = event.currentTarget;
    const response = await fetch(`${api}/api/squads/${encodeURIComponent(squadId)}/rival`, { method: "POST", headers: { "Content-Type": "application/json", ...headers(accessToken) }, body: JSON.stringify({ handle: form.get("handle") }) });
    if (response.ok) { target.reset(); setNotice("Rivalry set. The land your crews hold this week is the scoreboard."); await loadSquads(); }
    else setNotice((await response.json().catch(() => ({}))).detail ?? "That rivalry could not be set.");
  }
  async function joinEvent(id: string) { if (!api || !accessToken) return setNotice("Create your runner before joining a city drop."); const r = await fetch(`${api}/api/city/events/${id}/join`, { method: "POST", headers: headers(accessToken) }); if (!r.ok) return setNotice((await r.json().catch(() => ({}))).detail ?? "That drop is not live yet."); setNotice("You are in. Run during the window to unlock the reward."); await loadCity(); }
  async function chooseHomeDistrict(area: string) {
    if (!api || !accessToken) return setNotice("Create your runner to choose a home district.");
    const response = await fetch(`${api}/api/users/home-district`, { method: "PUT", headers: { "Content-Type": "application/json", ...headers(accessToken) }, body: JSON.stringify({ area }) });
    if (!response.ok) return setNotice((await response.json().catch(() => ({}))).detail ?? "That district could not be saved.");
    setNotice(`${area} now speaks for you in City Life.`);
    await loadCity();
  }
  async function openBeacon(beacon: Beacon) {
    let destination = beacon.landing_url;
    if (api && accessToken) {
      try {
        const response = await fetch(`${api}/api/sponsors/placements/${encodeURIComponent(beacon.id)}/click`, { method: "POST", headers: headers(accessToken) });
        const body = response.ok ? await response.json() as { landing_url?: string } : null;
        if (body?.landing_url) destination = body.landing_url;
      } catch { /* The brand still gets the visit; only the count is lost. */ }
    }
    window.open(destination, "_blank", "noopener,noreferrer");
  }
  async function sendMessage(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!api || !accessToken || !message.trim()) return; const channelType = activeDirect ? "DIRECT" : chatMode; const channelId = activeDirect?.channel_id ?? (chatMode === "SQUAD" ? currentSquadId : undefined); if (channelType === "SQUAD" && !channelId) return setNotice("Join a squad before using squad chat."); const r = await fetch(`${api}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json", ...headers(accessToken) }, body: JSON.stringify({ channel_type: channelType, channel_id: channelId, body: message.trim() }) }); if (r.ok) { const created = await r.json() as Chat; setMessages((items) => [...items, created]); setMessage(""); } else setNotice("Your message could not be sent right now."); }
  async function openDirect(chat: DirectChat) { if (!api || !accessToken) return; const r = await fetch(`${api}/api/chat/DIRECT?channel_id=${encodeURIComponent(chat.channel_id)}`, { headers: headers(accessToken) }); if (!r.ok) return setNotice("That private chat is not available right now."); setActiveDirect(chat); setMessages(await r.json()); }
  async function reportMessage(id: string) { if (!api || !accessToken) return; const r = await fetch(`${api}/api/chat/reports`, { method: "POST", headers: { "Content-Type": "application/json", ...headers(accessToken) }, body: JSON.stringify({ message_id: id, reason: "OTHER" }) }); setNotice(r.ok ? "Thanks. The message was sent for review." : "That report could not be sent right now."); }
  async function blockRunner(id: string, username: string) { if (!api || !accessToken || !window.confirm("Block this runner? Their messages and pings will disappear for you.")) return; const r = await fetch(`${api}/api/chat/block/${encodeURIComponent(id)}`, { method: "POST", headers: headers(accessToken) }); if (r.ok) { setMessages((items) => items.filter((item) => item.sender_id !== id)); setBlocked((rows) => [{ runner_id: id, username, blocked_at: new Date().toISOString() }, ...rows]); setNotice("Runner blocked. Undo it any time under Blocked runners."); } else setNotice("That runner could not be blocked right now."); }
  async function unblockRunner(row: BlockedRunner) {
    if (!api || !accessToken) return;
    const response = await fetch(`${api}/api/chat/block/${encodeURIComponent(row.runner_id)}`, { method: "DELETE", headers: headers(accessToken) });
    if (!response.ok) return setNotice("That runner could not be unblocked right now.");
    setBlocked((rows) => rows.filter((item) => item.runner_id !== row.runner_id));
    setNotice(`${row.username} can reach you again. Their old messages stay on their side.`);
  }
  const strip = seasonCopy(season);
  const boardPanels: { key: string; node: ReactNode }[] = [
    { key: "season", node: strip && <section className="season-strip" aria-label={`Season ${season?.season} climb`}>
        <header><span><Trophy size={12} strokeWidth={2.4} /> {strip.headline}</span><small>{strip.countdown}</small></header>
        <div className="season-strip__bar"><progress max={100} value={strip.percent} aria-label={`Tier ${season?.tier} of ${season?.tiers}: ${strip.gap}`}/><b>{strip.gap}</b></div>
        <div className="season-strip__dots" aria-hidden="true">{strip.dots.map((dot) => <i key={dot.tier} className={dot.reached ? "is-reached" : ""}>{dot.tier}</i>)}</div>
        <small className="season-strip__collection">{strip.collection}</small>
      </section> },
    { key: "level", node: level && <section className="level-strip" aria-label="Runner level"><div><span>RUNNER LEVEL</span><b>Level {level.level}</b><small>{level.level_xp}/{level.next_level_xp} XP to level {level.level + 1}</small></div><progress max={level.next_level_xp} value={level.level_xp} aria-label={`Level ${level.level}, ${level.level_xp} of ${level.next_level_xp} XP`}/></section> },
    { key: "league", node: league && <section className="league-strip" aria-label={`${league.tier.label} division`}><div><span>YOUR DIVISION · XP THIS WEEK</span><b>{league.tier.label}</b><small>#{league.rank} of {league.size} · {league.xp} XP</small></div><div className="league-strip__next">{league.promote_to ? <><b>{league.to_promote} XP</b><small>to reach {league.promote_to} on Monday</small></> : <><b>Top division</b><small>Diamond. Hold the line all week.</small></>}</div></section> },
    { key: "defence", node: defence && (defence.days > 0 || defence.best > 0) && <section className="defence-strip" aria-label="Defence streak"><div><span>YOUR COLOUR · DEFENCE</span><b>{defence.days > 0 ? `${defence.days}-day defence` : "Start a new defence"}</b><small>{defence.today ? "Today is defended." : "Run over your own ground today to defend it."} Best: {defence.best}.</small></div><i aria-hidden="true">🛡</i></section> },
    { key: "consistency", node: consistency !== null && consistency !== undefined && <section className="consistency-strip" aria-label="Consistency score"><div><span>YOUR RHYTHM · CONSISTENCY</span><b>{consistency}/100</b><small>{consistency >= 80 ? "Five-a-week rhythm. The map knows your name." : consistency >= 40 ? "Solid rhythm. One more day this week pulls it up." : consistency > 0 ? "Every day you move raises this. Keep the rhythm." : "Run this week to put your rhythm on the board."}</small></div><progress max={100} value={consistency} aria-label={`Consistency score ${consistency} out of 100`}/></section> },
    { key: "cup", node: cup && cupHoldsGround(cup.entries) && <section className="district-cup" aria-label="Weekly district cup"><div className="district-cup__head"><span>DISTRICT CUP · THIS WEEK</span><small>Ground still held · resets Monday</small></div><ol>{cup.entries.slice(0, 3).map((row) => <li key={row.area} className={row.is_mine ? "is-mine" : ""}><b>#{row.rank}</b><span>{row.area}<small>{row.tiles} blocks · {row.runners} runners</small></span></li>)}</ol><small>{districtCupNote(cup)}</small></section> },
    { key: "routes", node: community && community.routes.length > 0 && <section className="community-routes" aria-label="Community routes"><div className="community-routes__head"><span>COMMUNITY ROUTES · THIS WEEK</span><small>Real city loops · resets Monday</small></div><ol>{community.routes.map((route) => <li key={route.id} className={route.completed ? "is-done" : ""}><div><b>{route.name}</b><small>{route.distance_meters} m · {route.completions} cleared by the city</small></div><span>{route.completed ? "Cleared" : `+${route.reward_xp} XP`}</span></li>)}</ol></section> },
    { key: "scrapbook", node: scrapbook && scrapbook.tiles > 0 && <section className="scrapbook" aria-label="Territory scrapbook"><div className="scrapbook__head"><span>YOUR SCRAPBOOK</span><small>{scrapbook.tiles} blocks · {scrapbook.areas.length} district{scrapbook.areas.length === 1 ? "" : "s"}</small></div><div className="scrapbook__areas">{scrapbook.areas.slice(0, 4).map((row) => <article key={row.area}><b>{row.area}</b><span>{row.tiles} blocks</span><small>Strongest {row.strongest}</small></article>)}</div>{scrapbook.oldest_capture && <small className="scrapbook__since">Colouring the city since {new Date(scrapbook.oldest_capture).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}.</small>}</section> },
  ];
  const presentPanels = boardPanels.filter((panel) => panel.node);
  const foldedKeys = foldBoard([{ key: "board", essential: true }, ...presentPanels.map((panel) => ({ key: panel.key }))], narrow);
  const folded = new Set(foldedKeys);

  return <><nav className="game-nav" aria-label="Game menu">{HUB_TABS.map(({ id, label, Icon }) => <button key={id} className={hub === id ? "is-active" : ""} aria-current={hub === id ? "page" : undefined} onClick={() => setHub(hub === id ? null : id)}><Icon size={20} strokeWidth={1.9} /><span>{label}</span></button>)}</nav>{hub && hub !== "locker" && <aside className="game-sheet" aria-label={`${hub} panel`}><button className="close" onClick={() => setHub(null)} aria-label="Close panel"><X size={17} strokeWidth={2.2} /></button>
    {hub === "board" && <><p className="kicker">CITY LEADERBOARD · PHYSICAL LAND AREA</p><h2>The streets are up for grabs.</h2><div className="board-filters"><select aria-label="Leaderboard area" value={leaderboardArea} onChange={(event) => setLeaderboardArea(event.target.value)}><option>Citywide</option><option>Yaba</option><option>Lekki</option><option>Surulere</option><option>Wuse</option><option>GRA</option></select><button className={leaderboardWindow === "all" ? "active" : ""} onClick={() => setLeaderboardWindow("all")}>All time</button><button className={leaderboardWindow === "week" ? "active" : ""} onClick={() => setLeaderboardWindow("week")}>This week</button></div><div className="leaderboard-prize"><span>YOUR POSITION</span><b>✦ {blockSizeLabel(leaders[0]?.area)}</b><small>Rankings use active territory first. Verified XP breaks a tie.</small></div>{presentPanels.filter((panel) => !folded.has(panel.key)).map((panel) => <Fragment key={panel.key}>{panel.node}</Fragment>)}{loading ? <p className="leaderboard-empty">Scanning the city board…</p> : leaders.length ? <><div className="leaderboard-podium">{leaders.slice(0, 3).map((runner) => <article key={runner.rank} className={`podium-runner podium-runner--${runner.rank}`}><RunnerAvatar seed={runner.username} size={44}/><b>#{runner.rank}</b><span>{runner.username}</span><small>{runner.area?.label ?? `${runner.territory} blocks`}</small></article>)}</div><ol className="leaderboard">{leaders.map((runner) => <li key={runner.rank}><b>#{runner.rank} {runner.username}</b><span>{runner.area?.label ?? `${runner.territory} blocks`} · {runner.xp} XP</span></li>)}</ol></> : <p className="leaderboard-empty">Be the first runner on this map.</p>}{foldedKeys.length > 0 && <details className="board-fold"><summary>{glanceLabel(foldedKeys)}</summary>{presentPanels.filter((panel) => folded.has(panel.key)).map((panel) => <Fragment key={panel.key}>{panel.node}</Fragment>)}</details>}</>}
    {hub === "city" && <><p className="kicker">CITY LIFE · OPT-IN & APPROXIMATE</p><h2>What the city is talking about.</h2>{city ? <div className="city-life"><section className="city-battle"><span>AREA BATTLE</span><b>{battleCard.headline}</b><small>{battleCard.detail}</small></section>{city.area_heat?.mine && heatCard && <section className={heatCard.leading ? "city-heat is-leading" : "city-heat"} aria-label="Area heat"><span>AREA HEAT · {city.area_heat.mine.area.toUpperCase()}</span><b>{heatCard.headline}</b><small>{heatCard.detail}</small></section>}{beacons.length > 0 && <section className="city-beacons"><h3>City beacons</h3>{beacons.map((beacon) => <a href={beacon.landing_url} target="_blank" rel="noreferrer" key={beacon.id} onClick={(event) => { event.preventDefault(); void openBeacon(beacon); }}><span>{beacon.image_url ? <img src={beacon.image_url} alt="" /> : "▣"}</span><div><small>{beacon.label} · {beacon.area}</small><b>{beacon.title}</b><p>{beacon.tagline}</p></div><i>↗</i></a>)}</section>}<section><h3>Your area is heating up</h3><div className="area-board">{city.areas.map((area) => <div key={area.name}><b>{area.name}</b><span>{area.blocks} held · {area.weekly_claims} this week</span><small>{area.runners} runners · {area.status}</small></div>)}</div></section><section className="home-district"><h3>Your home district</h3><div className="board-filters">{["Yaba", "Lekki", "Surulere", "Wuse", "GRA"].map((area) => <button key={area} disabled={!accessToken} className={(city.home_area ?? city.personal_area) === area ? "active" : ""} onClick={() => void chooseHomeDistrict(area)}>{area}</button>)}</div><small>{city.home_area ? `City Life speaks for ${city.home_area}. Area battles and local beacons follow this choice.` : `Pick the district you represent. Right now the map reads ${city.personal_area ?? "the city"}.`}</small></section><section className="roll-call"><b>✦ {city.squad_roll_call.message}</b>{city.squad_roll_call.progress !== undefined && <small>{city.squad_roll_call.progress}/{city.squad_roll_call.target} shared claims · held {city.squad_roll_call.held_days} days</small>}</section><section><h3>Street gist</h3>{city.street_gist.map((gist, i) => <p className="gist" key={i}>◌ {gist.message}</p>)}<small>{city.privacy}</small></section><section><h3>Limited city drops</h3>{city.events.map((event) => <div className="event-card" key={event.id}><b>{event.label}</b><span>{event.when} · {event.reward}</span><button disabled={!event.active || event.joined} onClick={() => void joinEvent(event.id)}>{event.joined ? "Joined" : event.active ? "Join live drop" : "Opens soon"}</button></div>)}</section>{city.receipts.length > 0 && <section><h3>Friendly receipts</h3>{city.receipts.map((receipt, i) => <p className="gist" key={`${receipt.type}-${i}`}><b>{receipt.title}</b><br/>{receipt.body}</p>)}</section>}<section className={city.city_moment.unlocked ? "city-moment is-unlocked" : "city-moment"}><h3>{city.city_moment.unlocked ? "City unlocked" : "Community unlock"}</h3><div className="moment-progress"><span style={{ width: `${Math.min(100, city.city_moment.progress / city.city_moment.target * 100)}%` }}/></div><small>{city.city_moment.progress}/{city.city_moment.target} {city.city_moment.unit} · {city.city_moment.reward}</small><small className="city-moment__reset">{city.city_moment.unlocked ? "Bloom is live. Your bonus lands the next time you finish a run." : `Resets ${new Date(city.city_moment.resets_at).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" })}`}</small></section><section><h3>Local identities</h3><div className="identity-row">{city.identity_catalog.map((item) => <span className={city.identities.includes(item) ? "identity-earned" : "identity-locked"} key={item}>{city.identities.includes(item) ? "✦ " : "○ "}{item}</span>)}</div></section></div> : <p className="leaderboard-empty">Reading the city signal…</p>}{latestRun && latestRun.claimed + latestRun.enclosed > 0 ? <button className="share-card" disabled={sharing} onClick={() => void shareLatestRun()}>{sharing ? "Drawing your card…" : "↗ Share this run to WhatsApp"}</button> : <p className="hub-notice">Finish a territory run to unlock a truthful share card.</p>}<PwaControls accessToken={accessToken}/></>}
    {hub === "squads" && <><p className="kicker">FIND YOUR CREW</p><h2>Run together. Hold together.</h2><p className="hub-notice">Use private squads as campus, estate, office, gym, or friend-group boards.</p><section className="crew-board" aria-label="Weekly crew board"><div className="crew-board__head"><h3>City crew board</h3><small>{crewBoard?.resets_at ? `Resets ${new Date(crewBoard.resets_at).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" })}` : "All-time land"}</small></div>{crewBoard && crewBoard.entries.length > 0 ? <ol>{crewBoard.entries.slice(0, 5).map((row) => <li key={row.squad_id} className={row.is_mine ? "is-mine" : ""}><b>#{row.rank}</b><div><strong>{row.name} <small>@{row.handle}</small></strong><span>{row.tiles} block{row.tiles === 1 ? "" : "s"} held this week · {row.active_runners} of {row.members} holding</span></div>{row.is_mine && <em>You</em>}</li>)}</ol> : <p className="hub-notice">No crew has planted land this week yet. Claim the first block.</p>}{crewBoard?.mine.filter((row) => !crewBoard.entries.some((entry) => entry.squad_id === row.squad_id)).map((row) => <p className="crew-board__mine" key={row.squad_id}>Your crew {row.name} sits at #{row.rank} with {row.tiles} block{row.tiles === 1 ? "" : "s"} held.</p>)}</section>{relay && relay.members > 0 && <section className="squad-relay" aria-label="Weekly crew relay"><div className="squad-relay__head"><span>WEEKLY CREW RELAY</span><small>Resets {new Date(relay.resets_at).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" })}</small></div><div className="squad-relay__score"><b>{(relay.distance_meters / 1000).toFixed(1)} km</b><span>of {(relay.goal_meters / 1000).toFixed(0)} km · {relay.runners}/{relay.members} legs</span></div><div className="squad-relay__track"><i style={{ width: `${relay.goal_meters ? Math.min(100, Math.round(relay.distance_meters * 100 / relay.goal_meters)) : 0}%` }} /></div>{relay.legs.length > 0 ? <ol>{relay.legs.map((leg) => <li key={leg.user_id}><b>{leg.username}</b><span>{(leg.distance_meters / 1000).toFixed(1)} km</span></li>)}</ol> : <small className="squad-relay__empty">First leg is open. Finish a 500 m run to take the baton.</small>}{relay.complete ? <small className="squad-relay__done">Baton held. Every member banked 40 Scout Tokens.</small> : <small className="squad-relay__hint">Each member&apos;s first run of the week carries one leg.</small>}</section>}<section className="rivalry-card" aria-label="Weekly crew rivalry"><h3>This week&apos;s rival</h3>{rivalry ? <><div className="rivalry-card__score"><b>{rivalry.squad.name}</b><span>{rivalry.squad.tiles} : {rivalry.rival.tiles}</span><b>{rivalry.rival.name}</b></div><small>{rivalry.ahead > 0 ? `You lead @${rivalry.rival.handle} by ${rivalry.ahead} block${rivalry.ahead === 1 ? "" : "s"}.` : rivalry.ahead < 0 ? `@${rivalry.rival.handle} leads by ${-rivalry.ahead} block${rivalry.ahead === -1 ? "" : "s"}. One honest run closes it.` : "Level this week. The next block breaks the tie."} Resets {new Date(rivalry.resets_at).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" })}.</small></> : mySquads.length > 0 && mySquads[0].leader_id === userId ? <form className="rivalry-form" onSubmit={(event) => void nameRival(event, mySquads[0].id)}><input name="handle" aria-label="Rival crew handle" placeholder="Rival crew @handle" required/><button>Name rival</button></form> : <small>{mySquads.length > 0 ? "Your leader can name one public crew to race this week." : "Join or lead a crew to start a weekly rivalry."}</small>}</section>{invites.length > 0 && <section className="invite-inbox"><h3>Crew invites</h3>{invites.map((invite) => <article key={invite.id}><div><b>{invite.squad_name} <small>@{invite.squad_handle}</small></b><p>{invite.squad_description || `${invite.members} runners`}</p></div><div className="invite-inbox__actions"><button className="accept" onClick={() => void answerInvite(invite, true)}>Accept</button><button onClick={() => void answerInvite(invite, false)}>Decline</button></div></article>)}</section>}{mySquads.length > 0 && <section className="my-squads"><h3>Your crews</h3>{mySquads.map((squad) => <article className="squad-row" key={squad.id}><div><b>{squad.name} <small>@{squad.handle}</small></b><p>{squad.members.length} runners{squad.leader_id === userId ? " · you lead this crew" : ""}</p></div><div className="squad-row__actions">{squad.leader_id === userId && <form className="invite-form" onSubmit={(event) => void inviteRunner(event, squad.id)}><input name="username" aria-label={`Invite a runner to ${squad.name}`} placeholder="Runner username" required/><button>Invite</button></form>}<button onClick={() => void leaveSquad(squad)}>{squad.leader_id === userId ? "Step down" : "Leave"}</button></div></article>)}</section>}<form className="search-row" onSubmit={(event) => { event.preventDefault(); void findSquads(); }}><input aria-label="Find a squad" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search @handle"/><button>Search</button></form>{squads.map((squad) => <article className="squad-row" key={squad.id}><div><b>{squad.name} <small>@{squad.handle}</small></b><p>{squad.description || `${squad.members.length} runners`}</p></div><button onClick={() => void join(squad.id)}>Join</button></article>)}<details><summary>Lead a new squad</summary><form className="squad-form" onSubmit={createSquad}><input name="name" required placeholder="Squad name"/><input name="handle" required placeholder="@handle"/><input name="description" placeholder="Campus, office, estate, gym, or friends"/><select name="visibility" aria-label="Squad visibility"><option value="PUBLIC">Public city board</option><option value="PRIVATE">Private community board</option></select><button className="primary-action">Create squad</button></form></details></>}
    {hub === "chat" && <><p className="kicker">{activeDirect ? "RUNNER CHAT" : chatMode === "SQUAD" ? "SQUAD CHAT" : "CITY CHAT"}</p><h2>{activeDirect ? `Chat with ${activeDirect.username}.` : chatMode === "SQUAD" ? "Your crew has the map." : "Keep it kind. Keep moving."}</h2>{!activeDirect && <div className="chat-tabs"><button className={chatMode === "GLOBAL" ? "active" : ""} onClick={() => { setChatMode("GLOBAL"); setMessages([]); }}>City</button><button disabled={!currentSquadId} className={chatMode === "SQUAD" ? "active" : ""} onClick={() => { setChatMode("SQUAD"); setMessages([]); }}>Squad</button></div>}{activeDirect ? <button className="back-to-city" onClick={() => { setActiveDirect(null); setMessages([]); }}>← Back to city chat</button> : directs.length ? <section className="ping-inbox"><b>Runner pings</b>{directs.map((chat) => <button key={chat.channel_id} onClick={() => void openDirect(chat)}><RunnerAvatar seed={chat.username} size={30}/><span><strong>{chat.username}</strong><small>{chat.preview}</small></span><i>Reply →</i></button>)}</section> : null}<div className="chat-log">{messages.length ? messages.map((entry) => <p key={entry.id}><b>{entry.sender_username ?? "Runner"}</b> {entry.body}{entry.sender_id !== userId && <span className="message-actions"><button onClick={() => void reportMessage(entry.id)}>Report</button><button onClick={() => void blockRunner(entry.sender_id, entry.sender_username ?? "Runner")}>Block</button></span>}</p>) : <p>{activeDirect ? "Their ping started this chat. Send your reply." : chatMode === "SQUAD" ? "Your squad chat is ready. Make the next claim together." : "No messages yet. Break the ice after your run."}</p>}</div><form className="search-row" onSubmit={sendMessage}><input aria-label="Message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={500} disabled={!accessToken} placeholder={accessToken ? activeDirect ? `Reply to ${activeDirect.username}` : chatMode === "SQUAD" ? "Message your squad" : "Message the city" : "Create a runner to chat"}/><button disabled={!accessToken}>Send</button></form>{blocked.length > 0 && <section className="block-list" aria-label="Runners you have blocked"><h3>{blockedHeading(blocked.length)}</h3>{blocked.map((row) => <article key={row.runner_id}><RunnerAvatar seed={row.username} size={26}/><div><b>{row.username}</b><small>{blockedAgo(row.blocked_at)}</small></div><button onClick={() => void unblockRunner(row)}>Unblock</button></article>)}</section>}</>}
    {notice && <p className="hub-notice">{notice}</p>}</aside>}<GameStore accessToken={accessToken} open={hub === "locker"} onClose={() => setHub(null)} /></>;
}
