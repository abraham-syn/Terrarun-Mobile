export type BoardPanel = { key: string; essential?: boolean };

const PANELS_ABOVE_THE_FOLD = 2;

/**
 * The board tab carries nine panels on a phone screen, which is how a busy
 * board stops being a readable one. Essentials (the city board itself) always
 * stay; everything else gets two slots above the fold and folds behind a
 * summary line that names how much is hidden.
 */
export function foldBoard(panels: BoardPanel[], narrow: boolean): string[] {
  if (!narrow) return [];
  const open = panels
    .filter((panel) => !panel.essential)
    .slice(0, PANELS_ABOVE_THE_FOLD)
    .map((panel) => panel.key);
  const keep = new Set([...panels.filter((panel) => panel.essential).map((panel) => panel.key), ...open]);
  return panels.filter((panel) => !keep.has(panel.key)).map((panel) => panel.key);
}

export function glanceLabel(folded: string[]): string {
  if (folded.length === 0) return "";
  return `${folded.length} more on the board`;
}
