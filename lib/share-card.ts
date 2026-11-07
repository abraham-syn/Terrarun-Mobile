/**
 * The run receipt people actually send to a WhatsApp group.
 *
 * Copy rules: the text is true (blocks and distance come from the server),
 * it names the runner so the screenshot has an author, and the link carries
 * `ref=share` plus the handle so a shared card can be attributed back to the
 * person who sent it. Drawing is kept separate from sharing so the layout can
 * be tested without a browser.
 */
export type SharedRun = {
  claimed: number;
  enclosed: number;
  distanceMeters: number;
  area?: string | null;
  username?: string | null;
};

export type CardCopy = {
  title: string;
  text: string;
  url: string;
  blocks: number;
  area: string;
  distance: string;
  headline: string;
  footnote: string;
  handle: string;
};

export const runBlocks = (run: Pick<SharedRun, "claimed" | "enclosed">) =>
  Math.max(0, Math.round(run.claimed ?? 0) + Math.round(run.enclosed ?? 0));

export const distanceLabel = (metres: number) =>
  metres >= 1_000 ? `${(metres / 1_000).toFixed(1)} km` : `${Math.round(Math.max(0, metres))} m`;

export function shareAttributionUrl(origin: string, username?: string | null): string {
  const base = (origin || "https://terrarun.app").replace(/\/+$/, "");
  const handle = (username ?? "").trim();
  return `${base}/?ref=share${handle ? `&via=${encodeURIComponent(handle)}` : ""}`;
}

export function cardCopy(run: SharedRun, origin: string): CardCopy {
  const blocks = runBlocks(run);
  const area = (run.area ?? "your area").trim().slice(0, 22) || "your area";
  const distance = distanceLabel(run.distanceMeters);
  const handle = (run.username ?? "").trim();
  const blockWord = blocks === 1 ? "BLOCK" : "BLOCKS";
  const copyText = `${handle ? `@${handle} ` : "I "}took ${blocks} block${blocks === 1 ? "" : "s"} and ${distance} in ${area} on TerraRun. Come and collect yours. ✦`;
  return {
    title: "TerraRun run receipt",
    text: copyText,
    url: shareAttributionUrl(origin, handle),
    blocks,
    area,
    distance,
    headline: `${blocks} ${blockWord}`,
    footnote: blocks > 0 ? "COME AND COLLECT YOURS." : "CHARTING MY CITY, ONE HEX AT A TIME.",
    handle: handle ? `@${handle}` : "A TerraRun runner",
  };
}

/** The subset of the 2D context the card touches, so tests can stub it. */
export type CardContext = {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  font: string;
  textAlign: CanvasTextAlign;
  fillRect(x: number, y: number, width: number, height: number): void;
  fillText(text: string, x: number, y: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  stroke(): void;
};

const BOARD = "#0a0d09";
const BONE = "#eef2e5";
const MUTED = "#98a292";
const LIME = "#d9ff3e";
const EMBER = "#ff5a2b";
const FOG = "#eef2e51f";

const hexPoints = (cx: number, cy: number, radius: number): Array<[number, number]> =>
  Array.from({ length: 6 }, (_, index) => {
    const angle = (Math.PI / 180) * (60 * index - 30);
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)] as [number, number];
  });

function strokeHex(context: CardContext, cx: number, cy: number, radius: number) {
  const points = hexPoints(cx, cy, radius);
  context.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
  context.closePath();
  context.stroke();
}

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

export function drawRunCard(context: CardContext, run: SharedRun, host: string) {
  const copy = cardCopy(run, `https://${host}`);
  context.fillStyle = BOARD;
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // A hex field, because the board is hexes: faint outlines everywhere, lime
  // cells for the ground this run actually took.
  const radius = 54;
  const stepX = radius * 1.5;
  const stepY = radius * Math.sqrt(3);
  const columns = Math.ceil(CARD_WIDTH / stepX) + 1;
  const rows = 6;
  const top = 300;
  const taken = new Set<number>();
  let seed = (copy.blocks * 7 + copy.area.length * 13 + 3) % (columns * rows);
  for (let index = 0; index < Math.min(copy.blocks, 14); index += 1) {
    taken.add(seed);
    seed = (seed + 11 + index * 5) % (columns * rows);
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const cx = column * stepX + (row % 2 ? stepX / 2 : 0);
      const cy = top + row * stepY;
      const index = row * columns + column;
      context.strokeStyle = taken.has(index) ? LIME : FOG;
      context.lineWidth = taken.has(index) ? 5 : 2;
      strokeHex(context, cx, cy, radius - 5);
    }
  }

  context.fillStyle = LIME;
  context.font = "900 40px system-ui, sans-serif";
  context.textAlign = "left";
  context.fillText("TERRARUN · RUN RECEIPT", 80, 128);

  context.fillStyle = BONE;
  context.font = "900 118px system-ui, sans-serif";
  context.fillText(copy.headline, 80, 900);
  context.font = "800 54px system-ui, sans-serif";
  context.fillText(`${copy.distance} · ${copy.area.toUpperCase()}`, 80, 976);
  context.fillStyle = MUTED;
  context.font = "700 36px system-ui, sans-serif";
  context.fillText(copy.footnote, 80, 1060);

  context.fillStyle = LIME;
  context.font = "900 42px system-ui, sans-serif";
  context.fillText(copy.handle, 80, 1170);
  context.fillStyle = BONE;
  context.font = "900 40px system-ui, sans-serif";
  context.textAlign = "right";
  context.fillText(host.toUpperCase().slice(0, 26), 1000, 1170);
  context.textAlign = "left";
  context.fillStyle = EMBER;
  context.fillRect(80, 1200, 240, 8);
  context.fillStyle = FOG;
  context.fillRect(330, 1200, 670, 2);
}

export type ShareOutcome = "shared" | "downloaded" | "copied" | "dismissed" | "unavailable";

const cardFile = async (run: SharedRun, host: string): Promise<File | null> => {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return null;
  drawRunCard(context, run, host);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  return blob ? new File([blob], "terrarun-run.png", { type: "image/png" }) : null;
};

const saveFile = (file: File) => {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

const copyText = async (value: string) => {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
};

/** Share the card; when a share sheet is missing, hand over the file instead. */
export async function shareRunCard(run: SharedRun, origin: string): Promise<ShareOutcome> {
  if (typeof window === "undefined") return "unavailable";
  const host = (() => {
    try { return new URL(origin).host; } catch { return "terrarun.app"; }
  })();
  const copy = cardCopy(run, origin);
  const file = await cardFile(run, host);
  const text = `${copy.text} ${copy.url}`;
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ title: copy.title, text: copy.text, url: copy.url, files: [file] });
      return "shared";
    }
    if (navigator.share) {
      await navigator.share({ title: copy.title, text: copy.text, url: copy.url });
      return "shared";
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "dismissed";
    // A refused share (permissions, no sheet) falls back to the image.
  }
  if (file) saveFile(file);
  const copied = await copyText(text);
  if (file) return "downloaded";
  return copied ? "copied" : "unavailable";
}
