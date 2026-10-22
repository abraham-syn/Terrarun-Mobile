# TerraRun delivery backlog

Status values: `DONE` is implemented and tested in the repository; `PARTIAL` has a usable slice but is not complete enough to promise; `TODO` has no meaningful implementation; `BLOCKED` needs a business, legal, platform, or production credential decision.

## Core game integrity

- [x] DONE — GPS run sessions, route trails, loop-fill territory claims, reclaiming, territory strength and forgiving decay.
- [x] DONE — Purple self territory, red rival territory, dull unclaimed territory, owner tags, rival map markers and direct pings.
- [~] PARTIAL — Leaderboard ranks verified territory blocks and uses XP as a tie-breaker; city and five area boards support all-time/weekly views. Dedicated squad-versus-squad rankings remain.
- [~] PARTIAL — Anti-cheat validates accuracy, timestamps, impossible jumps and pace; add server-side anomaly scoring, replay detection, device-integrity signals and abuse review tools.
- [~] PARTIAL — Offline shell and resumable run state; add durable encrypted location queue, idempotent server reconciliation and conflict recovery.
- [ ] TODO — Native background GPS companion (Capacitor/Android/iOS) with permission recovery and battery-safe tracking.

## Progression and retention

- [x] DONE — Daily three-block quest, weekly expedition, first-move XP, squad weekly progress, limited Friday/Sunday drops, mystery reward, basic local identities.
- [~] PARTIAL — Distance milestones (1 km, 5 km, 10 km), verified distance personal bests, recovery-walk rewards and comeback rewards are now event-backed. Route-shape PBs and gentle streak protection remain.
- [~] PARTIAL — Explorer/new-block tracking is event-backed. Landmark badges, selectable home district, sunset badge and consistency score remain.
- [ ] TODO — Fog-of-war exploration, personal territory scrapbook, rotating community routes and squad relays.
- [~] PARTIAL — Community-distance meter; add the actual unlocked city-map visual/reward and lifecycle reset.
- [~] PARTIAL — Defence streaks; extend from squad-only progress to explicit personal territory defence and meaningful attack thresholds.

## Social city

- [x] DONE — City/area boards, approximate 15-minute-delayed Street Gist, Friday/Sunday events, direct ping-to-chat and public city chat.
- [~] PARTIAL — Private squads and campus/estate/office/gym copy, protected squad chat, and basic boards exist; invitations and member-management controls remain.
- [ ] TODO — Squad-versus-squad district challenges, relays and full friendly-rival receipts based on real ranking changes.
- [~] PARTIAL — Chat now has blocking, message reports and a server-side sending limit; moderation review UI and audit workflows remain.
- [~] PARTIAL — WhatsApp-native sharing uses the platform share sheet; add designed claim/replay images, download fallback and share attribution.

## Notifications and analytics

- [x] DONE — Funnel events for onboarding, first GPS fix, first claim, first loop, first squad interaction and week-one return.
- [~] PARTIAL — 30 notification templates and browser-push endpoint; wire every template to a real event, add frequency caps/preferences, and device-level delivery tests.
- [~] PARTIAL — Recovery, comeback, personal-best, explorer, milestones, reclaimed territory, and daily/weekly ready moments are now event-backed; rank changes, area heat and streak protection remain.
- [ ] TODO — Product dashboard/cohort retention reporting and alerting based on the captured analytics.

## Visual and interaction quality

- [x] DONE — Two-second how-to-play load briefing, GPS camera focus, animated map marker/trail, tactile reward moments, DiceBear avatars, DotLottie claim effect and Kenney character assets.
- [~] PARTIAL — “Helicopter” camera is a short map fly-in; build a real menu city-camera sequence and a richer game-world layer.
- [~] PARTIAL — CSS/haptic/tone feedback exists; create a coherent sound pack, mix rules, event motion system and device performance budget.
- [ ] TODO — Move beyond HUD-on-a-map into the requested illustrated/3D living Lagos game-world, without copying LagosLife assets or UI.
- [ ] TODO — Formal visual QA across 320px mobile, modern Android/iOS browsers, reduced motion, contrast and touch-target accessibility.

## Revenue and operations

- [x] DONE — Cosmetic-only locker, earned non-cash Scout Tokens, Paystack checkout adapter, review-first city beacon data model.
- [~] PARTIAL — Payments and beacon booking UI; production Paystack configuration, webhook verification, refund/support flows, reconciliation and approval dashboard remain unfinished.
- [ ] BLOCKED — Cash earnings/withdrawals: requires jurisdiction-specific legal review, KYC/AML, tax, fraud controls, regulated payment-provider approval and product rules. It must not be shipped as an informal “earn money” feature.
- [ ] TODO — Sponsor impression/click measurement, campaign reporting, moderation queue, placement scheduling and advertiser contracts.

## Delivery hygiene

- [~] PARTIAL — Repeatable checksum-verified PostgreSQL migration runner is implemented in the backend. Migration `007_social_safety.sql` is applied and production-verified; the legacy database still needs a deliberately verified baseline before the runner can manage its entire historical chain. Backup/restore drill, production error monitoring, structured logs and uptime checks remain.
- [ ] TODO — Authenticated browser E2E suite for signup, GPS permission, run start/stop, territory contention, chat, push and checkout test mode.
- [x] DONE — Backend README now documents PostgreSQL, ordered migrations and the stateless Vercel function deployment model.
