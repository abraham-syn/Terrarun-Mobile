import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The sheet is written one rule per line, which makes its motion vocabulary
 * checkable as text. A component inventing its own bounce is how the celebration
 * family stopped feeling like one game.
 */
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function rule(selector: string): string {
  const match = new RegExp(`\\${selector}\\s*\\{([^}]*)\\}`).exec(css);
  if (!match) throw new Error(`no rule found for ${selector}`);
  return match[1];
}

describe("event motion", () => {
  it("defines one overshoot curve and one settle curve", () => {
    expect(css).toMatch(/--ease-pop:cubic-bezier\([^)]+\)/);
    expect(css).toMatch(/--ease-glide:cubic-bezier\([^)]+\)/);
  });

  it("never lets a rule write its own curve", () => {
    const used = [...css.matchAll(/([^;{}]*)cubic-bezier\(/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThan(0);
    for (const before of used) {
      expect(before).toMatch(/--ease-[a-z-]+:$/);
    }
  });

  it("durations the celebration family shares are named once", () => {
    expect(css).toMatch(/--motion-fast:\.[0-9]+s/);
    expect(css).toMatch(/--motion-event:\.[0-9]+s/);
  });

  it("drives every event surface from those names", () => {
    for (const selector of [".city-pulse", ".run-recap", ".territory-flag", ".game-store"]) {
      const body = rule(selector);
      expect(body, selector).toContain("var(--motion-");
      expect(body, selector).toContain("var(--ease-");
    }
  });

  it("keeps the reduced-motion floor as one blanket rule", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion:reduce\)[^{]*\{\s*\*,\*::before,\*::after/);
  });
});
