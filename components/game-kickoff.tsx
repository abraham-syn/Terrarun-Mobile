"use client";

export function GameKickoff({ rank, onDismiss, onPlay }: { rank: number | null; onDismiss: () => void; onPlay: () => void }) {
  return <aside className="city-drop" role="dialog" aria-modal="true" aria-labelledby="city-drop-title">
    <button className="city-drop__skip" onClick={onDismiss} aria-label="Close city drop">×</button>
    <div className="city-drop__scan" aria-hidden="true">
      <span className="city-drop__scanline" />
      <i>✦</i><i>⚡</i><i>✦</i><i>◈</i><b>YOU</b>
      <span className="city-drop__finger">👇</span>
    </div>
    <p className="city-drop__eyebrow"><span /> CITY READY</p>
    <h2 id="city-drop-title">The map is waiting<br />for <em>you.</em></h2>
    <p className="city-drop__copy">Run. Make a loop. The space inside is yours.</p>
    <div className="city-drop__loot">
      <span className="city-drop__loot-icon">✦</span>
      <p><b>CLAIM 3 BLOCKS</b><small>Today&apos;s reward · +120 XP</small></p>
      <strong>{rank ? `#${rank}` : "GO"}</strong>
    </div>
    <button className="city-drop__play" onClick={onPlay}><span>▶</span> Start</button>
    <button className="city-drop__later" onClick={onDismiss}>Look around first</button>
  </aside>;
}
