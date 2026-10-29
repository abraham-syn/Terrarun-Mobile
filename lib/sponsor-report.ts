export type CampaignLike = { status: string; live: boolean };
export type CampaignNumbers = { impressions: number; clicks: number; ctr: number };

export function campaignStateLabel(campaign: CampaignLike): string {
  if (campaign.live) return "Live now";
  if (campaign.status === "PENDING_REVIEW") return "In review";
  if (campaign.status === "REJECTED") return "Not approved";
  if (campaign.status === "ACTIVE") return "Finished";
  return campaign.status;
}

export function campaignPerformance(numbers: CampaignNumbers): string {
  const count = (value: number) => Math.max(0, Math.round(value)).toLocaleString("en-NG");
  return `${count(numbers.impressions)} seen · ${count(numbers.clicks)} opened · ${numbers.ctr}% CTR`;
}