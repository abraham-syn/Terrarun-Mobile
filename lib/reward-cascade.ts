/**
 * What a finished run is allowed to say it earned.
 *
 * The recap used to print one line out of what could be eight rewards, so a run
 * that cleared a quest, set a personal best and explored new ground looked
 * identical to one that did nothing. The cascade shows the headline first, then
 * the rewards biggest-first, and rolls up the tail instead of dropping it.
 */

export type RunReward = { title: string; body: string; xp: number; tone?: "prize" | "claim" };
export type RunSaved = { title: string; body: string; xp: number; held?: boolean };

export type CascadeCard = {
  id: string;
  title: string;
  body: string;
  tone: "prize" | "claim";
  xp?: number;
  detail?: string;
  summary?: boolean;
  rollup?: boolean;
  hidden?: number;
  totalXp?: number;
  rewardCount?: number;
};

const noun = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// A season mark is a trophy that pays no XP, so the server says how loud it is
// rather than leaving the cascade to guess from a number.
function loudness(reward: RunReward): CascadeCard["tone"] {
  if (reward.tone === "prize" || reward.tone === "claim") return reward.tone;
  return reward.xp > 0 ? "prize" : "claim";
}

export function rewardCascade(rewards: readonly RunReward[], saved: RunSaved, maxCards = 5): CascadeCard[] {
  const headline: CascadeCard = {
    id: "run-saved",
    title: saved.title,
    body: saved.body,
    tone: "prize",
    detail: savedDetail(rewards, saved),
    summary: true,
    totalXp: saved.xp,
    rewardCount: rewards.length,
  };

  if (!rewards.length) return [headline];

  // The headline and the rollup both take a slot, so the run gets maxCards - 2
  // named cards before the tail is summarised. A loud run should not become a
  // wall of taps.
  const ranked = [...rewards].sort((left, right) => right.xp - left.xp);
  const shown: CascadeCard[] = ranked.slice(0, Math.max(1, maxCards - 2)).map((reward, index) => ({
    id: `run-reward-${index}`,
    title: reward.title,
    body: reward.body,
    tone: loudness(reward),
    xp: reward.xp || undefined,
  }));
  const hidden = ranked.length - shown.length;
  const tail: CascadeCard[] = hidden > 0
    ? [{ id: "run-reward-more", title: "MORE BANKED", body: `${noun(hidden, "reward")} on your board.`, tone: "claim", rollup: true, hidden }]
    : [];

  return [headline, ...shown, ...tail];
}

function savedDetail(rewards: readonly RunReward[], saved: RunSaved): string {
  if (saved.held) return "This run's rewards are held pending a GPS check.";
  if (!rewards.length) return "";
  const ranked = [...rewards].sort((left, right) => right.xp - left.xp);
  const named = ranked.slice(0, 3).map((reward) => reward.title).join(" · ");
  const rest = ranked.length > 3 ? ` · and ${noun(ranked.length - 3, "more")}` : "";
  return `${noun(rewards.length, "reward")} banked · ${named}${rest}`;
}
