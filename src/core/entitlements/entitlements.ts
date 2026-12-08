/**
 * Freemium policy. Kept in the domain layer so it is unit-testable and so the
 * billing SDK (RevenueCat) only has to report which entitlements are active.
 */
export type Tier = 'free' | 'pro' | 'family';

export type Feature =
  | 'unlimited-feedback'
  | 'all-reciters'
  | 'detailed-history'
  | 'together-online'
  | 'offline-audio'
  | 'family-sharing'
  | 'teacher-tools';

export interface Plan {
  pro: boolean;
  tier?: Tier;
}

export const FREE_DAILY_FEEDBACK = 15;

const FEATURES: Record<Tier, readonly Feature[]> = {
  free: [],
  pro: ['unlimited-feedback', 'all-reciters', 'detailed-history', 'together-online', 'offline-audio', 'teacher-tools'],
  family: ['unlimited-feedback', 'all-reciters', 'detailed-history', 'together-online', 'offline-audio', 'teacher-tools', 'family-sharing'],
};

export function tierOf(plan: Plan): Tier {
  return plan.tier ?? (plan.pro ? 'pro' : 'free');
}

export function hasFeature(plan: Plan, feature: Feature): boolean {
  return FEATURES[tierOf(plan)].includes(feature);
}

export function canRequestFeedback(plan: Plan, usedToday: number): boolean {
  return hasFeature(plan, 'unlimited-feedback') || usedToday < FREE_DAILY_FEEDBACK;
}

export function remainingFeedback(plan: Plan, usedToday: number): number | 'unlimited' {
  return hasFeature(plan, 'unlimited-feedback') ? 'unlimited' : Math.max(0, FREE_DAILY_FEEDBACK - usedToday);
}

/** RevenueCat entitlement identifiers → tier (family wins over pro). */
export const ENTITLEMENT_IDS = { pro: 'pro', family: 'family' } as const;

export function tierFromEntitlements(active: readonly string[]): Tier {
  if (active.includes(ENTITLEMENT_IDS.family)) return 'family';
  if (active.includes(ENTITLEMENT_IDS.pro)) return 'pro';
  return 'free';
}

/** Store product ids; prices shown come from the store at runtime, these are fallbacks for local mode. */
export const PRODUCTS = [
  { id: 'rattil_pro_monthly', tier: 'pro', period: 'month', fallbackPrice: 2.99 },
  { id: 'rattil_pro_annual', tier: 'pro', period: 'year', fallbackPrice: 24.99 },
  { id: 'rattil_family_annual', tier: 'family', period: 'year', fallbackPrice: 39.99 },
] as const;
export type ProductId = (typeof PRODUCTS)[number]['id'];

/** Percentage saved by the annual plan versus 12 monthly payments. */
export function annualSavingsPercent(monthly: number, annual: number): number {
  if (!(monthly > 0) || !(annual > 0)) return 0;
  return Math.max(0, Math.round((1 - annual / (monthly * 12)) * 100));
}
