# TerraRun game UI board — v1

![TerraRun visual direction board](../public/design/terrarun-game-ui-board-v1.png)

## North star

**Move. Draw a loop. Own the space inside.**

TerraRun is a city-claiming game that happens to make people move. Every screen must make one of those three ideas obvious in under a second. It must never feel like a fitness dashboard with points bolted on.

This board is the visual source of truth for all new UI work. The public, browsable version is [`/design/terrarun-ui-board.html`](../public/design/terrarun-ui-board.html).

## The feeling

- **A living board, not a map tool.** The city is the game board. Territory is visible, personal and slightly vulnerable.
- **A quick win is always nearby.** One action, one reaction, one clear next move.
- **Confident and playful, never noisy.** We use contrast, scale, crisp motion and one strong colour — not rainbow dashboards, gradients or endless badges.
- **Local by default.** Area and squad language should feel like friendly city competition, not an anonymous global feed.

## Research translated into rules

The relevant game-design research is consistent: an interaction feels satisfying when the response is immediate, legible and proportionate to the player’s action; delayed or visually noisy feedback breaks that loop. [Game Feel: The Secret Ingredient](https://www.gamedeveloper.com/design/game-feel-the-secret-ingredient) and [Cognitive Flow: Psychology of Great Game Design](https://www.gamedeveloper.com/design/cognitive-flow-the-psychology-of-great-game-design) inform the rules below.

1. A player action receives a visible local response immediately; server confirmation can follow quietly.
2. Each game surface has **one primary action**. A player should not need to scan a menu to know what matters.
3. The map answers “where am I?”, “what is mine?” and “what can I do next?” before it shows social detail.
4. Reward feedback has three beats: **change on map (0 ms) → small impact/burst (120–240 ms) → next objective (by 400 ms)**. This applies the action-response context described in [Designing Game Controls](https://www.gamedeveloper.com/design/designing-game-controls).
5. Motion confirms a state change; it is never decorative wallpaper. Support `prefers-reduced-motion` everywhere.

## Flat one-colour visual system

### Colour

| Role | Value | Use |
| --- | --- | --- |
| Signal lime | `#C7FF3D` | The only chromatic accent: your territory, primary action, current objective |
| Ink | `#171918` | Copy, map lines, opponent/neutral emphasis |
| Canvas | `#F5F5EF` | Main city and page ground |
| Paper | `#FFFFFF` | Sheets, cards, markers |
| Stone | `#D7D9D1` | Borders, inactive cells, secondary map geometry |
| Mist | `#ECEEE7` | Quiet fills and fog |

**Non-negotiables:** no gradients; no second accent colour; no colour alone as a status signal. Rival/neutral states use ink, density, pattern, labels and outline weight. Shadows are short, hard-edged offsets rather than soft glows.

### Typography and shape

- Use the existing product type family, with **heavy lowercase/uppercase labels** for game state and a warm human sentence case for instructions.
- Game labels are short: `YOU`, `RUN`, `LOOP CLOSED`, `+1 BLOCK`, `YOUR TURN`.
- Radius: `16px` for sheets/cards, `999px` for controls and counters, `0px` for territory cells.
- Borders: `2px solid var(--ink)` for important controls; `1px` stone borders for structure.
- Icons: filled, chunky and single weight. Avoid tiny outlined utility-icon clutter.

## UI board: reusable game surfaces

### 1. The city board

- Centre the map on GPS acquisition. The `YOU` puck must remain the strongest object on screen.
- Owned cells are a flat Signal Lime fill at controlled opacity with an ink border and the owner’s compact tag (`REIS · 12`).
- Rival cells are flat Paper or Mist with an ink hatch/outline and their tag. Unclaimed cells stay quiet.
- The active run trail is an ink line, 5–7px wide, with a lime runner cap. A closed loop snaps to an immediate flat territory fill.
- A calm pulsing finger is allowed only for first-run guidance and points at the `YOU` marker, never a random button.

### 2. The action dock

- Always one large pill button: `Start` while idle, `Finish` while running.
- Above it: one plain-language quest (`Claim 3 blocks.`) and one numeric progress value.
- No competing cards, charts or stacked notifications over the start control.

### 3. Reward moments

Use a compact sheet or map-attached marker; do not stop the run with a full-screen celebration.

| Event | Immediate copy | Visual response | Next move |
| --- | --- | --- | --- |
| First GPS fix | `You’re here.` | `YOU` puck locks to map | `Start` |
| First block | `You got a block.` | Lime cell pops in | `Get 2 more.` |
| Loop complete | `Loop closed.` | Trail closes; contained cells fill | `Keep running.` |
| Territory taken | `A block was taken.` | Brief ink crack over affected cell | `Take it back.` |
| Daily quest | `Quest done.` | Three lime cells tick complete | `See your reward.` |

### 4. People and squads

- Runner markers are photo/avatar discs inside a white map pin, with a small ink count badge when clustered.
- Tapping a runner opens a small action sheet: `Nice run`, `I’m coming for it`, `Defend yours`. It never exposes an exact current route without consent.
- Squad identity is an `@handle`, a compact banner and shared territory count. It should look like a team badge, not a workspace.

### 5. Leaderboard and menu

- Measure territory in **blocks** first, not vague points: `42 blocks`.
- Show the player’s position and the person immediately above them before a long table.
- Use one “city camera”/helicopter map preview in the menu. It is a visual promise of the board, not a separate analytics screen.
- FOMO copy stays friendly and factual: `Tobi passed you by 2 blocks.` Never shame a player for resting.

## Copy voice

Use verbs, short sentences and familiar words. Avoid product jargon.

| Prefer | Avoid |
| --- | --- |
| `The map is waiting for you.` | `Your geospatial experience is ready.` |
| `Run. Make a loop. Own it.` | `Complete a route to initiate a territorial claim.` |
| `Claim 3 blocks.` | `Daily territorial acquisition objective.` |
| `You got a block.` | `Territory successfully assigned.` |
| `Your turn.` | `Action required.` |

## Implementation acceptance checklist

A screen is ready only when all of the following are true:

- [ ] It uses the six board tokens and no CSS gradient.
- [ ] It has one obvious primary action.
- [ ] The player can identify their location and owned territory without opening a panel.
- [ ] It gives an optimistic visual response before the network request resolves.
- [ ] It has one compact completion/reward state and a clear next action.
- [ ] It works on a narrow 320px viewport without hiding the primary action behind the navigation.
- [ ] It respects reduced-motion and does not rely on animation or colour as the only explanation.
- [ ] Social activity is delayed/approximate unless the other player explicitly opts into live sharing.

## Theme tokens

Use these variables for new and refactored game UI. They are intentionally small so the experience cannot drift into a multi-colour dashboard.

```css
:root {
  --game-signal: #c7ff3d;
  --game-ink: #171918;
  --game-canvas: #f5f5ef;
  --game-paper: #ffffff;
  --game-stone: #d7d9d1;
  --game-mist: #eceee7;
  --game-border-strong: 2px solid var(--game-ink);
  --game-shadow: 4px 4px 0 var(--game-ink);
  --game-radius-card: 16px;
  --game-radius-pill: 999px;
}
```

## Design sources

- [Game Feel: The Secret Ingredient](https://www.gamedeveloper.com/design/game-feel-the-secret-ingredient)
- [Cognitive Flow: Psychology of Great Game Design](https://www.gamedeveloper.com/design/cognitive-flow-the-psychology-of-great-game-design)
- [Designing Game Controls](https://www.gamedeveloper.com/design/designing-game-controls)

