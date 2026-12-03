export type CampaignPricingRule = {
  basePrice: number | string | { toNumber(): number };
  durationMultiplier: number | string | { toNumber(): number };
  frequencyMultiplier: number | string | { toNumber(): number };
  zoneMultiplier: number | string | { toNumber(): number };
};

function toNumber(value: number | string | { toNumber(): number }) {
  return typeof value === "object" ? value.toNumber() : Number(value);
}

export function calculateScreenCampaignPrice(
  rule: CampaignPricingRule,
  numberOfDays: number,
  spotDurationSeconds: number,
  frequencyPerLoop: number,
) {
  if (
    numberOfDays <= 0 ||
    spotDurationSeconds <= 0 ||
    frequencyPerLoop <= 0
  ) {
    return 0;
  }

  const baseDailyPrice = toNumber(rule.basePrice);
  const durationMultiplier = toNumber(rule.durationMultiplier);
  const frequencyMultiplier = toNumber(rule.frequencyMultiplier);
  const zoneMultiplier = toNumber(rule.zoneMultiplier);

  // Réductions sur la durée d’engagement proposée
  let commitmentDiscount = 1;

  if (numberOfDays >= 365) {
    commitmentDiscount = 0.6;
  } else if (numberOfDays >= 180) {
    commitmentDiscount = 0.8;
  } else if (numberOfDays >= 90) {
    commitmentDiscount = 0.9;
  }

  const calculatedPrice =
    baseDailyPrice *
    numberOfDays *
    (spotDurationSeconds / 10) *
    frequencyPerLoop *
    durationMultiplier *
    frequencyMultiplier *
    zoneMultiplier *
    commitmentDiscount;

  // Prix minimum proposé pour une campagne courte, par écran
  const minimumCampaignPrice = numberOfDays <= 7 ? 15_000 : 0;

  return Math.round(Math.max(calculatedPrice, minimumCampaignPrice));
}