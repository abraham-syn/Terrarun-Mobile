# TerraRun delivery backlog

Status values: `DONE` is implemented and tested in the repository; `PARTIAL` has a usable slice but is not complete enough to promise; `TODO` has no meaningful implementation; `BLOCKED` needs a business, legal, platform, or production credential decision.

## World and feel

- [x] DONE — Hex board: H3 blocks are extruded to the strength the server reports so fading blocks visibly sink, the public basemap is re-tinted into the game palette (and its own extruded buildings are sunk, so territory is the only thing that rises), and dawn/day/dusk/night lighting switches on a timer.
- [x] DONE — Removed the first attempt at street life: CSS billboard props, fake traffic sprites and OSM building extrusions read as stickers pasted over the map. The board is hexes, your route, rivals and your pin until a renderer worthy of the brief exists.
- [x] DONE — The board exists before anyone owns it: a four-ring H3 patch is always drawn under territory, so the map reads as a hex board instead of a plain street map. Newly gained ground flashes once, and the flash is skipped on first paint, on empty polls and under reduced motion.
- [x] DONE — Sound, haptics and room tone: one data-driven cue pack with sub-bass, compression and per-cue vibration patterns, a quiet low-passed ambient chord bed that breathes under the cues, and separate persisted toggles for sound and vibration in the HUD.
- [ ] TODO — Three.js character layer inside the map's own WebGL context for 3D runners, crowds and advertiser billboards, designed as one coherent world instead of overlaid sprites. Blocked on a visual review pass: the previous sprite attempt shipped without one and had to be reverted.

## Core game integrity

- [x] DONE — GPS run sessions, route trails, loop-fill territory claims, reclaiming, territory strength and forgiving decay.
- [x] DONE — One H3 resolution-11 grid for route and loop claims, read endpoints that never rewrite territory, and lazy decay projected identically by the leaderboard, stats panel, city overview and squad boards.
- [x] DONE — Purple self territory, red rival territory, dull unclaimed territory, owner tags, rival map markers and direct pings.
- [~] PARTIAL — Leaderboard ranks verified territory blocks and uses XP as a tie-breaker; city and five area boards support all-time/weekly views, the squads panel carries a weekly city crew board ranked by land squads still hold, and the board sheet shows a weekly district cup that ranks the five areas by ground still held, with your district's gap to the leader. Relay formatting remains.
- [x] DONE — Weekly divisions place a runner by last week's verified XP into Bronze, Silver, Gold, Platinum or Diamond, rank them against the runners who share that division this week, and print exactly how much XP promotes them on Monday. The division holds all week, so nobody is dropped into a different race mid-week.
- [x] DONE — Anti-cheat validates accuracy, timestamps, impossible jumps and pace at intake, scores each stored trail for replay, backwards clocks and impossible sustained pace, records opt-in device hints (mock location, spoofed location, sensors missing), holds rewards below the floor without deleting run history, and queues flagged runs on the operator desk for a CLEARED/CONFIRMED decision.
- [x] DONE — Offline shell and resumable run state. GPS points that fail on a dropped connection are sealed with AES-GCM in IndexedDB (non-extractable key, no plaintext coordinates on disk), replayed idempotently when the runner reconnects or the run is finished, and permanently rejected points are dropped instead of blocking the queue. The console shows how many points are waiting on the device.
- [ ] TODO — Native background GPS companion (Capacitor/Android/iOS) with permission recovery and battery-safe tracking.

## Progression and retention

- [x] DONE — Rotating daily quest board: three quests drawn deterministically per runner and Lagos game day from a five-quest pool (claims, loops, distance, runs, first move), each banking its own XP once and reflected in the mission HUD, plus the weekly expedition, squad weekly progress, limited Friday/Sunday drops, mystery reward and basic local identities.
- [x] DONE — Daily run streak derived from finished runs on Lagos game days: it stays live until the current day ends, forgives one missed day per streak, remembers an all-time best, and renders as a HUD chip that turns urgent when today has not moved yet and offers a fresh start when a streak lapses.
- [x] DONE — Runner level derived from lifetime verified XP, with the current level and progress to the next one shown on the board sheet.
- [x] DONE — Distance milestones (1 km, 5 km, 10 km), verified distance personal bests, recovery-walk rewards, comeback rewards and a biggest-loop route record (at least three enclosed blocks) are all event-backed.
- [x] DONE — Explorer/new-block tracking is event-backed; earned identities cover five Lagos landmarks, a sunset window and a 28-day consistency score (five days a week counts as full marks) shown on the board sheet; runners also choose a home district that City Life, area battles and local beacons follow.
- [x] DONE — Personal territory scrapbook: held ground is grouped by district with block counts, the strongest block and the first date a block was captured, and appears on the board sheet.
- [x] DONE — Rotating community routes: three real city loops from runs finished before the week began are featured on the board sheet, frozen for the week, with verified start-and-distance completion paying 60 XP once per route and a citywide cleared count.
- [x] DONE — Weekly crew relay: each member's first finished 500 m run carries one leg toward a goal of 5 km per member; the crew sheet shows progress and legs, and closing the baton pays every member 50 XP and 40 Scout Tokens once that week.
- [x] DONE — Fog-of-war exploration: every GPS sample charts the blocks it crosses for that runner alone, unvisited blocks inside the local board stay under a dark veil that lifts as they move, and charted ground is drawn as lit paper with a lavender edge. Ownership and exploration are separate records, so walking a street reveals it without claiming it.
- [x] DONE — Weekly citywide distance goal: 500 km of finished runs unlocks a golden map bloom and pays 50 Scout Tokens once a week to every runner who moved, announced in the pulse, with the reset date shown on the city sheet.
- [x] DONE — Personal defence streak: re-running your own ground records verified defends with a small capped XP reward, feeds a defence streak that stays live until the day ends, shows on the board sheet, and banks 3/7/14/30-day milestones once each. A 30-strength block still takes two verified attack passes to flip; squad defence keeps its separate seven-day shared reward.

## Social city

- [x] DONE — City/area boards, approximate 15-minute-delayed Street Gist, Friday/Sunday events, direct ping-to-chat and public city chat.
- [x] DONE — Private squads with campus/estate/office/gym copy, protected squad chat, basic boards, leader-sent username invitations with accept/decline, leader removal, voluntary leave, and automatic leadership handover; the last member leaving closes the crew.
- [x] DONE — Weekly crew rivalries: a leader names one public rival, both crews see the same head-to-head from land held this week, and every member gets one receipt when their crew moves ahead.
- [x] DONE — Chat has blocking, message reports, a server-side sending limit and an operator review desk at /ops: reports are queued with context, a reviewed decision (REMOVE/DISMISS) is recorded with its timestamp, and a removed message leaves every channel feed without deleting the audit trail.
- [x] DONE — WhatsApp-native sharing: a drawn run-receipt card (hex field, blocks, distance, district and the runner's handle) goes out through the platform share sheet as a real image file, with an automatic download when the browser cannot share and the share link tagged `ref=share&via=<handle>` so a shared card can be attributed back to its runner.

## Notifications and analytics

- [x] DONE — Funnel events for onboarding, first GPS fix, first claim, first loop, first squad interaction and week-one return.
- [~] PARTIAL — 41 notification templates, browser push, per-runner preferences (streak reminders and rival alerts are separate switches), a three-per-day interruption cap and a secret-protected daily streak reminder now exist. Every template is wired: a test walks the backend source and fails if a template is written that nothing records, or a moment is recorded that has no copy of its own. The citywide countdown (CITY_MOMENT) and the streak save (STREAK_SAVED) now fire on a rule, run-finish rewards that used to fall back to generic copy each got their own line, and three dead templates were deleted. Device-level delivery tests remain.
- [~] PARTIAL — Recovery, comeback, personal-best, explorer, milestones, reclaimed territory, daily/weekly ready moments and city-board rank changes are now event-backed. Area heat is measured against the same point last week, ranks the five districts by blocks moved, and fires at most one honest AREA_HEATING or AREA_BATTLE moment per runner per game day.
- [x] DONE — Operator retention pulse at /ops: 30-day funnel, 14-day signup cohorts with D1/D7, 14-day daily actives and headline totals read straight from captured events and finished runs.
- [x] DONE — Retention alerts: the operator desk checks daily actives against a seven-day baseline, the latest measurable day-1 cohort, and the onboarding → GPS → first-block → week-one funnel on every unlock, and names any broken threshold with the measured value and the floor it missed.

## Visual and interaction quality

- [x] DONE — Two-second how-to-play load briefing, GPS camera focus, animated map marker/trail, tactile reward moments, DiceBear avatars, DotLottie claim effect and Kenney character assets.
- [~] PARTIAL — “Helicopter” camera is a short map fly-in that now lands itself at street level (the map’s own zoom ceiling, one shared constant for the landing and the pinch limit), so nobody has to pinch in after the descent; reduced motion opens directly at that level. A real menu city-camera sequence and a richer game-world layer remain.
- [x] DONE — A coherent sound pack and mix rules: the street bed and every cue share one compressor, a cue cannot repeat inside one stride, a fourth voice is turned away unless the newcomer is a once-per-run moment, a tap is never allowed over a prize, and the bed ducks while anything is ringing. Every celebration surface moves from two named curves and three named durations instead of a bounce each component invented for itself, and the board now negotiates its own size: a tier decided from what the device admits about itself, corrected a second at a time by the frames that actually arrived.
- [ ] TODO — Move beyond HUD-on-a-map into the requested illustrated/3D living Lagos game-world, without copying LagosLife assets or UI.
- [ ] TODO — Formal visual QA across 320px mobile, modern Android/iOS browsers, reduced motion, contrast and touch-target accessibility.

## Revenue and operations

- [x] DONE — Cosmetic-only locker, earned non-cash Scout Tokens, Paystack checkout adapter, review-first city beacon data model.
- [~] PARTIAL — Payments and beacon booking UI exist, and a signed Paystack webhook delivers each paid purchase exactly once even when the runner closes the checkout tab. The operator desk reconciles gross, refunded and net naira, lists recent purchases, and records a refund that revokes the paid cosmetic or closes the beacon campaign without touching another paid copy. The in-app help desk is now live: a runner opens it from the profile menu, picks a server-supplied topic, attaches the last failed request's code (never their route or coordinates), and gets the answer in their city pulse. Production Paystack keys and a live `ADMIN_SECRET` remain unfinished.
- [ ] BLOCKED — Cash earnings/withdrawals: requires jurisdiction-specific legal review, KYC/AML, tax, fraud controls, regulated payment-provider approval and product rules. It must not be shipped as an informal “earn money” feature.
- [~] PARTIAL — Beacon impressions and clicks count once per runner per Lagos game day, owners see impressions/clicks/CTR in the locker, and the operator desk at /ops approves or rejects pending beacons before their paid window starts. Advertiser contracts remain.

## Delivery hygiene

- [~] PARTIAL — The checksum-verified PostgreSQL migration runner now owns the whole historical chain: all nine migrations are applied to production and recorded in the ledger, including the destructive H3 tile-ID rewrite with its row-count guard. Every request now writes one structured JSON line (request id, method, path, status, duration, runner) with an `x-request-id` on the response a runner can quote, crashes write an error line, and `/health` is a one-query liveness probe that answers 503 when the database is unreachable instead of scanning tables. A hosted error-monitoring service, an uptime-check provider account and a backup/restore drill remain.
- [ ] TODO — Authenticated browser E2E suite for signup, GPS permission, run start/stop, territory contention, chat, push and checkout test mode.
- [x] DONE — Backend README now documents PostgreSQL, ordered migrations and the stateless Vercel function deployment model.
