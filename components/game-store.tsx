"use client";

import { type CSSProperties, FormEvent, useEffect, useMemo, useState } from "react";
import { Coins, Megaphone, Route, Sparkles, X } from "lucide-react";
import { saveCosmetic } from "@/lib/cosmetics";
import { campaignPerformance, campaignStateLabel } from "@/lib/sponsor-report";
import { dropTableLines, guaranteeLine, type Drop, type Guarantee } from "@/lib/drop-odds";
import { shelfBadge, shelfTurnover } from "@/lib/weekly-shelf";

type StoreItem = {
  sku: string; name: string; description: string; kind: "trail" | "avatar" | "emote";
  currency: "TOKENS" | "NGN"; price: number; accent: string; asset?: string | null; cosmetic_only: boolean;
  featured?: boolean; shelf_price?: number;
};
type SponsorPack = { sku: string; name: string; amount_kobo: number; days: number; currency: "NGN"; review_required: boolean };
type Shelf = { skus: string[]; discount_percent: number; resets_on: string; note?: string };
type Wallet = { tokens: number; lifetime_earned: number; owned: Array<{ sku: string; equipped: boolean; source: string }>; payments_enabled: boolean; token_note: string };
type Catalog = { items: StoreItem[]; sponsor_packs: SponsorPack[]; rules: string[]; drops?: Drop[]; guarantee?: Guarantee; shelf?: Shelf };
type Campaign = {
  id: string; area: string; title: string; status: string; live: boolean;
  impressions: number; clicks: number; ctr: number;
};

const api = process.env.NEXT_PUBLIC_API_BASE_URL;
const auth = (accessToken?: string): Record<string, string> => accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
const naira = (kobo: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(kobo / 100);

function errorMessage(payload: unknown, fallback: string) {
  return typeof payload === "object" && payload && "detail" in payload && typeof payload.detail === "string" ? payload.detail : fallback;
}

export function GameStore({ accessToken, open, onClose, onEquip }: { accessToken?: string; open: boolean; onClose: () => void; onEquip?: (sku: string) => void }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [checkoutSku, setCheckoutSku] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [sponsorOpen, setSponsorOpen] = useState(false);

  const owned = useMemo(() => new Map(wallet?.owned.map((item) => [item.sku, item]) ?? []), [wallet]);

  const applyWallet = (next: Wallet) => {
    setWallet(next);
    // Equipment slots are independent: loading the locker must restore both the
    // equipped trail and the equipped runner, rather than whichever happens to
    // be returned first by the API.
    const equippedTrail = next.owned.find((item) => item.equipped && item.sku.startsWith("trail_"));
    const equippedAvatar = next.owned.find((item) => item.equipped && item.sku.startsWith("runner_"));
    if (equippedTrail) {
      saveCosmetic("trail", equippedTrail.sku);
      onEquip?.(equippedTrail.sku);
    }
    if (equippedAvatar) {
      saveCosmetic("avatar", equippedAvatar.sku);
      onEquip?.(equippedAvatar.sku);
    }
  };

  const load = async () => {
    if (!api) return setNotice("The city service is not connected yet.");
    const [catalogResponse, walletResponse, campaignResponse] = await Promise.all([
      fetch(`${api}/api/store/catalog`),
      accessToken ? fetch(`${api}/api/store/me`, { headers: auth(accessToken) }) : Promise.resolve(null),
      accessToken ? fetch(`${api}/api/sponsors/campaigns`, { headers: auth(accessToken) }) : Promise.resolve(null),
    ]);
    if (catalogResponse.ok) setCatalog(await catalogResponse.json() as Catalog);
    if (walletResponse?.ok) applyWallet(await walletResponse.json() as Wallet);
    if (campaignResponse?.ok) setCampaigns(await campaignResponse.json() as Campaign[]);
  };

  useEffect(() => {
    if (open) void load().catch(() => setNotice("The locker is taking a breather. Try again shortly."));
  }, [accessToken, open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || !accessToken || !api) return;
    const reference = new URLSearchParams(window.location.search).get("payment");
    if (!reference) return;
    setBusy("verify");
    fetch(`${api}/api/store/verify/${encodeURIComponent(reference)}`, { method: "POST", headers: auth(accessToken) })
      .then(async (response) => ({ ok: response.ok, body: await response.json().catch(() => ({})) }))
      .then(({ ok, body }) => {
        if (!ok) throw new Error(errorMessage(body, "We could not verify that payment yet."));
        if (body.status === "completed") {
          applyWallet(body.wallet as Wallet);
          setNotice(body.sponsor_pending ? "Beacon paid for. It is waiting for a human review before it appears." : "Locker unlocked. Your new look is equipped.");
          void load();
          window.history.replaceState({}, "", window.location.pathname);
        } else setNotice("Payment is still pending. We will only unlock it after verification.");
      })
      .catch((error: Error) => setNotice(error.message))
      .finally(() => setBusy(null));
  }, [accessToken, open]); // eslint-disable-line react-hooks/exhaustive-deps

  async function redeem(item: StoreItem) {
    if (!accessToken || !api) return setNotice("Create your runner before opening the locker.");
    setBusy(item.sku);
    try {
      const response = await fetch(`${api}/api/store/redeem`, { method: "POST", headers: { "Content-Type": "application/json", ...auth(accessToken) }, body: JSON.stringify({ sku: item.sku }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(errorMessage(body, "Could not unlock that item."));
      applyWallet(body.wallet as Wallet); setNotice(body.status === "already_owned" ? "Already in your locker—and equipped." : `${item.name} unlocked. Look at you.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not unlock that item."); } finally { setBusy(null); }
  }

  async function equip(item: StoreItem) {
    if (!accessToken || !api) return;
    setBusy(item.sku);
    try {
      const response = await fetch(`${api}/api/store/equip`, { method: "POST", headers: { "Content-Type": "application/json", ...auth(accessToken) }, body: JSON.stringify({ sku: item.sku }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(errorMessage(body, "Could not equip that item."));
      applyWallet(body.wallet as Wallet); setNotice(`${item.name} equipped.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not equip that item."); } finally { setBusy(null); }
  }

  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkoutSku || !accessToken || !api) return;
    setBusy(checkoutSku);
    try {
      const response = await fetch(`${api}/api/store/checkout`, { method: "POST", headers: { "Content-Type": "application/json", ...auth(accessToken) }, body: JSON.stringify({ sku: checkoutSku, email, age_confirmed: ageConfirmed }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(errorMessage(body, "Could not start checkout."));
      window.location.assign(body.checkout_url as string);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not start checkout."); setBusy(null); }
  }

  async function sponsor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || !api) return;
    const form = new FormData(event.currentTarget);
    const sku = String(form.get("sku") ?? "beacon_local_7");
    setBusy("sponsor");
    try {
      const response = await fetch(`${api}/api/sponsors/checkout`, { method: "POST", headers: { "Content-Type": "application/json", ...auth(accessToken) }, body: JSON.stringify({
        sku, email, age_confirmed: ageConfirmed, area: form.get("area"), title: form.get("title"), tagline: form.get("tagline"), landing_url: form.get("landing_url"), image_url: form.get("image_url") || undefined,
      }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(errorMessage(body, "Could not start beacon checkout."));
      window.location.assign(body.checkout_url as string);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not start beacon checkout."); setBusy(null); }
  }

  if (!open) return null;
  return <aside className="game-store" aria-label="Locker and city beacons">
    <button className="close" onClick={onClose} aria-label="Close locker"><X size={17} strokeWidth={2.2} /></button>
    <header className="store-hero">
      <div className="store-hero__runner"><img src="/assets/kenney-toon-characters/Female%20person/PNG/Poses/character_femalePerson_cheer0.png" alt="" /></div>
      <div><p className="kicker">THE LOCKER · NO PAY-TO-WIN</p><h2>Make your run look loud.</h2><small>Everything here is visual. Your feet still do the claiming.</small></div>
    </header>
    {!accessToken ? <p className="hub-notice">Create your runner to earn Scout Tokens and open the locker.</p> : <><section className="token-bank"><span><Coins size={19} strokeWidth={2.1} /></span><div><small>SCOUT TOKENS</small><b>{wallet?.tokens ?? "—"}</b><p>Earned by verified movement. Not cash. Not transferable.</p></div><strong>{wallet?.lifetime_earned ?? 0} earned</strong></section>
      {(catalog?.shelf?.skus.length ?? 0) > 0 && <p className="store-shelf" aria-live="polite"><b>ON THE SHELF THIS WEEK</b><small>{shelfTurnover(catalog?.shelf?.resets_on, new Date())} · {catalog?.shelf?.discount_percent}% off these two</small></p>}
      <section className="store-grid">{catalog?.items.map((item) => {
        const ownership = owned.get(item.sku); const isEquipped = Boolean(ownership?.equipped);
        const quote = shelfBadge(item);
        return <article className={`store-card${item.featured ? " store-card--shelf" : ""}`} key={item.sku} style={{ "--item-accent": item.accent } as CSSProperties}>
          <div className="store-card__art">{item.asset ? <img src={item.asset} alt="" /> : item.kind === "trail" ? <span className="trail-swatch"><Route size={46} strokeWidth={1.6} /></span> : <span><Sparkles size={34} strokeWidth={1.6} /></span>}{quote && <em className="store-card__shelf">{quote.label}</em>}</div>
          <p>{item.kind}</p><h3>{item.name}</h3><small>{item.description}</small>
          {quote && <p className="store-card__price"><b>{quote.now}</b><s>{quote.was}</s></p>}
          <footer>{ownership ? <button disabled={busy === item.sku || isEquipped} onClick={() => void equip(item)}>{isEquipped ? "Equipped" : busy === item.sku ? "Equipping" : "Equip"}</button> : item.currency === "TOKENS" ? <button disabled={busy === item.sku} onClick={() => void redeem(item)}>{busy === item.sku ? "Unlocking" : `${item.shelf_price ?? item.price} ✦`}</button> : <button disabled={!wallet?.payments_enabled || busy === item.sku} onClick={() => setCheckoutSku(item.sku)}>{wallet?.payments_enabled ? naira(item.price) : "Soon"}</button>}</footer>
        </article>;
      })}</section>
      <section className="store-rules"><b>Fair-play promise</b>{catalog?.rules.map((rule) => <small key={rule}>• {rule}</small>)}</section>
      {(catalog?.drops?.length ?? 0) > 0 && <section className="store-drops"><b>Mystery drop · published odds</b>{dropTableLines(catalog?.drops ?? []).map((line) => <small key={line}>• {line}</small>)}<small className="store-drops__guarantee">{guaranteeLine(catalog?.guarantee ?? null)}</small></section>}
      {campaigns.length > 0 && <section className="campaign-report"><header><p className="kicker">YOUR CITY BEACONS</p><h3>What runners actually did.</h3></header>{campaigns.slice(0, 4).map((campaign) => <article key={campaign.id}><div><b>{campaign.title}</b><small>{campaign.area} · {campaignStateLabel(campaign)}</small></div><span>{campaignPerformance(campaign)}</span></article>)}<small className="campaign-report__note">Counted once per runner per day while the beacon is live.</small></section>}
      <section className="beacon-pitch"><span><Megaphone size={19} strokeWidth={2.1} /></span><div><p className="kicker">FOR LOCAL BRANDS</p><h3>Put a beacon on the city board.</h3><small>Broad area only. Human review before it appears.</small></div><button disabled={!wallet?.payments_enabled} onClick={() => setSponsorOpen((value) => !value)}>{wallet?.payments_enabled ? "Book a beacon" : "Beacons soon"}</button></section>
      {checkoutSku && <form className="checkout-card" onSubmit={checkout}><button type="button" className="close" onClick={() => setCheckoutSku(null)} aria-label="Close checkout">×</button><p className="kicker">SECURE HOSTED CHECKOUT</p><h3>One last thing.</h3><small>Paystack needs an email for the receipt. It does not become your TerraRun sign-in.</small><input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="Receipt email" required/><label><input type="checkbox" checked={ageConfirmed} onChange={(event) => setAgeConfirmed(event.target.checked)}/> I am 18+ and understand this is a real-money cosmetic purchase.</label><button className="primary-action" disabled={busy === checkoutSku}>{busy === checkoutSku ? "Opening checkout" : "Continue to Paystack"}</button></form>}
      {sponsorOpen && <form className="checkout-card sponsor-form" onSubmit={sponsor}><button type="button" className="close" onClick={() => setSponsorOpen(false)} aria-label="Close city beacon form">×</button><p className="kicker">SPONSORED CITY BEACON</p><h3>Show your brand with the run.</h3><select name="sku">{catalog?.sponsor_packs.map((pack) => <option value={pack.sku} key={pack.sku}>{pack.name} · {naira(pack.amount_kobo)}</option>)}</select><select name="area"><option>Citywide</option><option>Yaba</option><option>Lekki</option><option>Surulere</option><option>Wuse</option><option>GRA</option></select><input name="title" maxLength={60} required placeholder="Beacon title"/><input name="tagline" maxLength={120} required placeholder="Short, friendly line"/><input name="landing_url" type="url" required placeholder="https://your-site.com"/><input name="image_url" type="url" placeholder="Optional https image URL"/><input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="Receipt email" required/><label><input type="checkbox" checked={ageConfirmed} onChange={(event) => setAgeConfirmed(event.target.checked)}/> I am 18+ and own the content I am submitting.</label><small>Payment reserves the beacon. A person reviews content before it is shown.</small><button className="primary-action" disabled={busy === "sponsor"}>{busy === "sponsor" ? "Opening checkout" : "Pay and submit for review"}</button></form>}
    </>}
    {notice && <p className="hub-notice" aria-live="polite">{notice}</p>}
    {busy === "verify" && <p className="hub-notice">Checking your payment safely…</p>}
  </aside>;
}
