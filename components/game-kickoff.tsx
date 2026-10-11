"use client";

export function GameKickoff({ runnerName, rank, onDismiss, onPlay }: { runnerName: string; rank: number | null; onDismiss: () => void; onPlay: () => void }) {
  return <aside className="city-drop" role="dialog" aria-modal="true" aria-labelledby="city-drop-title">
    <button className="city-drop__skip" onClick={onDismiss} aria-label="Close city drop">×</button>
    <div className="city-drop__scan" aria-hidden="true">
      <span className="city-drop__scanline" />
      <i>✦</i><i>⚡</i><i>✦</i><i>◈</i><b>YOU</b>
    </div>
    <p className="city-drop__eyebrow"><span /> LIVE CITY DROP</p>
    <h2 id="city-drop-title">The map is waiting<br />for <em>{runnerName}</em>.</h2>
    <p className="city-drop__copy">Three honest blocks today unlock your first city reward. The colour is yours if you can hold it.</p>
    <div className="city-drop__loot">
      <span className="city-drop__loot-icon">✦</span>
      <p><b>DAILY CLAIM CRATE</b><small>3 blocks · +120 XP · streak fuel</small></p>
      <strong>{rank ? `#${rank}` : "NEW"}</strong>
    </div>
    <button className="city-drop__play" onClick={onPlay}><span>▶</span> Enter the city</button>
    <button className="city-drop__later" onClick={onDismiss}>I&apos;ll scout first</button>
  </aside>;
}
