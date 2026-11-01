/** How the block list is worded.

    A runner who blocked someone owns that choice and can undo it in the app, so
    nothing here may point at support for something the app already does.
*/

const HOUR = 3_600_000;
const DAY = 86_400_000;

export type BlockedRunner = { runner_id: string; username: string; blocked_at: string };

export function blockedAgo(blockedAt: string, now = Date.now()): string {
  const at = Date.parse(blockedAt);
  if (Number.isNaN(at)) return "blocked";
  const elapsed = Math.max(0, now - at);
  if (elapsed < HOUR) return "blocked under an hour ago";
  if (elapsed < DAY) return `blocked ${Math.round(elapsed / HOUR)} hours ago`;
  const days = Math.round(elapsed / DAY);
  if (days < 7) return `blocked ${days} day${days === 1 ? "" : "s"} ago`;
  if (days < 21) return `blocked ${Math.round(days / 7)} weeks ago`;
  return `blocked on ${new Date(at).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}`;
}

export function blockedHeading(count: number): string {
  if (!count) return "Runners you have blocked";
  return `${count} runner${count === 1 ? "" : "s"} you have blocked`;
}
