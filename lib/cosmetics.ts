export const COSMETIC_EVENT = "terrarun-cosmetics-change";
export const COSMETIC_STORAGE_KEY = "terrarun.cosmetics.v1";

export type CosmeticPreferences = { trailSku: string; avatarSku: string | null };

const fallback: CosmeticPreferences = { trailSku: "trail_default", avatarSku: null };

export const trailColours: Record<string, { core: string; glow: string }> = {
  trail_default: { core: "#7c3aed", glow: "#2dd4bf" },
  trail_lime: { core: "#c7ff3d", glow: "#d9ff79" },
  trail_sunrise: { core: "#ffbf3c", glow: "#ffe59a" },
  trail_neon: { core: "#2dd4bf", glow: "#7fffee" },
  trail_fire: { core: "#ff4d67", glow: "#ff9cad" },
};

export const runnerSprites: Record<string, string> = {
  runner_cheer: "/assets/kenney-toon-characters/Female%20person/PNG/Poses/character_femalePerson_cheer0.png",
  runner_dash: "/assets/kenney-toon-characters/Male%20person/PNG/Poses/character_malePerson_run0.png",
};

export function readCosmetics(): CosmeticPreferences {
  if (typeof window === "undefined") return fallback;
  try {
    const value = JSON.parse(window.localStorage.getItem(COSMETIC_STORAGE_KEY) ?? "") as Partial<CosmeticPreferences>;
    return { trailSku: typeof value.trailSku === "string" ? value.trailSku : fallback.trailSku, avatarSku: typeof value.avatarSku === "string" ? value.avatarSku : null };
  } catch { return fallback; }
}

export function saveCosmetic(kind: "trail" | "avatar", sku: string) {
  const current = readCosmetics();
  const next = kind === "trail" ? { ...current, trailSku: sku } : { ...current, avatarSku: sku };
  window.localStorage.setItem(COSMETIC_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent<CosmeticPreferences>(COSMETIC_EVENT, { detail: next }));
}
