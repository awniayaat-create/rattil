/**
 * Billing seam. The domain asks only "is this user pro?". Production wires a
 * RevenueCat (or StoreKit 2 / Play Billing) implementation; development uses
 * the local provider, toggled from Settings.
 */
export interface EntitlementProvider {
  isPro(): Promise<boolean>;
  purchase(productId: 'pro_monthly' | 'pro_annual'): Promise<boolean>;
  restore(): Promise<boolean>;
}

export class LocalEntitlementProvider implements EntitlementProvider {
  constructor(private getFlag: () => boolean, private setFlag: (v: boolean) => void) {}
  async isPro() {
    return this.getFlag();
  }
  async purchase() {
    this.setFlag(true);
    return true;
  }
  async restore() {
    return this.getFlag();
  }
}
