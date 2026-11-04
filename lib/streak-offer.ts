/**
 * When the streak chip may offer to buy back a day.
 *
 * The server owns the rule and the price; this only decides whether a tap is
 * worth offering and what the button has to say about the wallet.
 */

export type FreezeOffer = {
  days: number;
  todayRan: boolean;
  price: number | null;
  tokens: number;
};

export type FreezeAction = { visible: boolean; label: string; disabled: boolean; hint: string };

export function freezeAction(offer: FreezeOffer): FreezeAction {
  const price = offer.price ?? 0;
  const sellable = price > 0 && offer.days > 0 && !offer.todayRan;
  if (!sellable) return { visible: false, label: "", disabled: true, hint: "" };
  const short = offer.tokens < price;
  return {
    visible: true,
    label: `Hold today · ${price} ✦`,
    disabled: short,
    hint: short ? `${price - offer.tokens} more Scout Tokens to hold today` : "One honest run still beats this.",
  };
}
