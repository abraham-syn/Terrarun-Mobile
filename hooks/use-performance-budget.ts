"use client";

import { useEffect, useRef, useState } from "react";
import { budgetFor, frameBudget, nextRings, tierFor, type Budget, type Tier } from "@/lib/performance-budget";

export type Device = { memoryGb?: number; cores?: number; webgl: boolean };

let remembered: Device | null = null;

/**
 * Asked once per page, because a canvas probe is not free and a phone does not
 * gain memory halfway through a run.
 */
export function readDevice(): Device {
  if (remembered) return remembered;
  if (typeof window === "undefined") return { cores: 0, webgl: false };
  const nav = navigator as Navigator & { deviceMemory?: number };
  // A probe canvas is the only way to ask whether this phone will hand over a GL
  // context at all; guessing from the user agent gets it wrong in both directions.
  const probe = document.createElement("canvas");
  remembered = {
    memoryGb: nav.deviceMemory,
    cores: nav.hardwareConcurrency,
    webgl: Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl")),
  };
  return remembered;
}

/**
 * The tier is only known once the browser has answered, so the first paint — and
 * the server render it must match — uses the full board. A weak phone is corrected
 * a moment after mount rather than the server guessing at it.
 */
export function useDeviceBudget(): { tier: Tier; budget: Budget } {
  const [device, setDevice] = useState<Device | null>(null);
  useEffect(() => { setDevice(readDevice()); }, []);
  const tier = device ? tierFor(device) : "high";
  return { tier, budget: budgetFor(tier, device ?? {}) };
}

/**
 * The map's share of the frame budget.
 *
 * The tier is fixed from the device, but the board size is negotiated every
 * second against the frames that actually arrived, so a phone that only struggles
 * while the locker sheet is open does not lose hexes permanently.
 */
export function usePerformanceBudget(): { tier: Tier; rings: number; budget: Budget } {
  const { tier, budget } = useDeviceBudget();
  const [rings, setRings] = useState(budget.rings);
  const history = useRef<number[]>([]);

  useEffect(() => {
    setRings(budget.rings);
    history.current = [];
  }, [budget.rings, tier]);

  useEffect(() => {
    let frame = 0;
    let counted = 0;
    let since = performance.now();
    const tick = (time: number) => {
      frame = window.requestAnimationFrame(tick);
      if (document.hidden) {
        since = time;
        counted = 0;
        return;
      }
      counted += 1;
      const elapsed = time - since;
      if (elapsed < 1_000) return;
      const fps = (counted * 1_000) / elapsed;
      since = time;
      counted = 0;
      history.current = [...history.current.slice(-(frameBudget.samples - 1)), fps];
      setRings((current) => nextRings(current, history.current, tier));
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [tier]);

  return { tier, rings: Math.min(rings, budget.rings), budget };
}
