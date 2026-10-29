export type GameMoment = "first_fix" | "first_claim" | "combo" | "loop" | "saved" | "return" | "streak_risk" | "streak_broken";

export const gameCopy: Record<GameMoment, { title: string; body: string }> = {
  first_fix: { title: "You are here.", body: "The map has found you. Your colour is purple." },
  first_claim: { title: "First flag!", body: "That block is yours. Keep moving to build a trail." },
  combo: { title: "Territory combo!", body: "Fresh ground joined your colour." },
  loop: { title: "Loop sealed!", body: "The space inside your route is now yours." },
  saved: { title: "Run saved!", body: "Your verified distance and rewards are safe." },
  return: { title: "Your map is waiting.", body: "Continue the saved run or finish it when you are ready." },
  streak_risk: { title: "One run keeps it.", body: "Your streak is still alive. A run today keeps the number moving." },
  streak_broken: { title: "Start a new streak.", body: "Yesterday is gone. Today is day one." },
};
