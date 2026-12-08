/**
 * Freemium policy. Kept in the domain layer so it is unit-testable and so the
 * billing SDK (RevenueCat / StoreKit / Play Billing) only has to answer
 * "is the user pro?" — see src/services/entitlements.ts.
 */
export type Feature =
  | 'unlimited-feedback'
  | 'all-reciters'
  | 'detailed-history'
  | 'together-online'
  | 'offline-audio';

export interface Plan {
  pro: boolean;
}

export const FREE_DAILY_FEEDBACK = 15;

export function hasFeature(plan: Plan, _feature: Feature): boolean {
  return plan.pro;
}

export function canRequestFeedback(plan: Plan, usedToday: number): boolean {
  return plan.pro || usedToday < FREE_DAILY_FEEDBACK;
}

export function remainingFeedback(plan: Plan, usedToday: number): number | 'unlimited' {
  return plan.pro ? 'unlimited' : Math.max(0, FREE_DAILY_FEEDBACK - usedToday);
}
