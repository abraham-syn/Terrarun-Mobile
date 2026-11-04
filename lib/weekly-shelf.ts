/**
 * The week's rotating token shelf, exactly as the server priced it.
 *
 * The shelf is the only reason a wallet full of earned Scout Tokens has a deadline,
 * so the card has to quote the price the till will charge and say when it moves.
 */

export type ShelfItem = {
  sku: string;
  currency: string;
  price: number;
  shelf_price?: number;
  featured?: boolean;
};

export type ShelfQuote = { label: string; now: string; was: string };

export function shelfBadge(item: ShelfItem | null | undefined): ShelfQuote | null {
  if (!item || !item.featured || item.currency !== "TOKENS") return null;
  const price = item.shelf_price ?? item.price;
  if (price >= item.price) return null;
  return { label: "ON THE SHELF", now: `${price} ✦`, was: `${item.price} ✦` };
}

function dayNumber(value: string): number | null {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!parts) return null;
  const stamp = Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  if (Number.isNaN(stamp)) return null;
  return stamp / 86_400_000;
}

export function shelfTurnover(resetsOn: string | null | undefined, now: Date): string {
  const target = resetsOn ? dayNumber(resetsOn) : null;
  if (target === null) return "";
  const days = Math.round(target - Math.floor(now.getTime() / 86_400_000));
  if (days <= 0) return "Turns over today";
  if (days === 1) return "Turns over tomorrow";
  return `Turns over in ${days} days`;
}
