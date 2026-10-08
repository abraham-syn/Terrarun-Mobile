"use client";
import { createAvatar } from "@dicebear/core";
import { lorelei } from "@dicebear/collection";

export function RunnerAvatar({ seed = "terrarun", size = 42 }: { seed?: string; size?: number }) {
  const svg = createAvatar(lorelei, { seed, backgroundColor: ["e9ddff"], radius: 50 }).toDataUri();
  return <img className="runner-avatar" src={svg} width={size} height={size} alt="Your runner avatar" />;
}
