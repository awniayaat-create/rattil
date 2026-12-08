/**
 * Billing seam. The domain asks only "which tier is this user on?".
 * RevenueCat is used when platform keys are configured; otherwise a local
 * provider simulates purchases (development / self-hosted builds).
 */
import { Platform } from 'react-native';
import { PRODUCTS, tierFromEntitlements, type ProductId, type Tier } from '../core';
import { config } from '../data/config';

export interface Offer {
  productId: ProductId;
  tier: Exclude<Tier, 'free'>;
  period: 'month' | 'year';
  priceString: string;
  price: number;
}

export interface EntitlementProvider {
  readonly kind: 'revenuecat' | 'local';
  init(appUserId?: string): Promise<Tier>;
  offers(): Promise<Offer[]>;
  purchase(productId: ProductId): Promise<Tier>;
  restore(): Promise<Tier>;
  onChange(listener: (tier: Tier) => void): () => void;
}

const fallbackOffers = (): Offer[] =>
  PRODUCTS.map((p) => ({ productId: p.id, tier: p.tier, period: p.period, price: p.fallbackPrice, priceString: `$${p.fallbackPrice}` }));

export class LocalEntitlementProvider implements EntitlementProvider {
  readonly kind = 'local' as const;
  private listeners = new Set<(t: Tier) => void>();
  constructor(
    private get: () => Tier,
    private set: (t: Tier) => void,
  ) {}
  async init() {
    return this.get();
  }
  async offers() {
    return fallbackOffers();
  }
  async purchase(productId: ProductId) {
    const tier = PRODUCTS.find((p) => p.id === productId)!.tier;
    this.set(tier);
    this.listeners.forEach((l) => l(tier));
    return tier;
  }
  async restore() {
    return this.get();
  }
  onChange(l: (t: Tier) => void) {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  }
}

type RC = typeof import('react-native-purchases').default;
type InfoListener = (info: { entitlements: { active: Record<string, unknown> } }) => void;

export class RevenueCatEntitlementProvider implements EntitlementProvider {
  readonly kind = 'revenuecat' as const;
  private rc: Promise<RC> | null = null;

  constructor(private apiKey: string) {}

  private sdk(): Promise<RC> {
    // Lazy: the native module is absent in Expo Go.
    this.rc ??= import('react-native-purchases').then((m) => m.default);
    return this.rc;
  }

  async init(appUserId?: string): Promise<Tier> {
    const rc = await this.sdk();
    if (!(await rc.isConfigured())) rc.configure({ apiKey: this.apiKey, appUserID: appUserId ?? null });
    else if (appUserId) await rc.logIn(appUserId);
    const info = await rc.getCustomerInfo();
    return tierFromEntitlements(Object.keys(info.entitlements.active));
  }

  async offers(): Promise<Offer[]> {
    const rc = await this.sdk();
    const offerings = await rc.getOfferings();
    const pkgs = offerings.current?.availablePackages ?? [];
    return pkgs
      .map((p) => {
        const meta = PRODUCTS.find((x) => x.id === p.product.identifier);
        return meta ? { productId: meta.id, tier: meta.tier, period: meta.period, price: p.product.price, priceString: p.product.priceString } : null;
      })
      .filter((x): x is Offer => x !== null);
  }

  async purchase(productId: ProductId): Promise<Tier> {
    const rc = await this.sdk();
    const offerings = await rc.getOfferings();
    const pkg = offerings.current?.availablePackages.find((p) => p.product.identifier === productId);
    if (!pkg) throw new Error(`Product not offered: ${productId}`);
    const { customerInfo } = await rc.purchasePackage(pkg);
    return tierFromEntitlements(Object.keys(customerInfo.entitlements.active));
  }

  async restore(): Promise<Tier> {
    const rc = await this.sdk();
    const info = await rc.restorePurchases();
    return tierFromEntitlements(Object.keys(info.entitlements.active));
  }

  onChange(listener: (tier: Tier) => void): () => void {
    const handler: InfoListener = (info) => listener(tierFromEntitlements(Object.keys(info.entitlements.active)));
    let active = true;
    void this.sdk().then((rc) => {
      if (active) rc.addCustomerInfoUpdateListener(handler);
    });
    return () => {
      active = false;
      void this.sdk().then((rc) => rc.removeCustomerInfoUpdateListener(handler));
    };
  }
}

export function createEntitlementProvider(get: () => Tier, set: (t: Tier) => void): EntitlementProvider {
  const key = Platform.OS === 'ios' ? config.revenueCatIosKey : Platform.OS === 'android' ? config.revenueCatAndroidKey : undefined;
  return key ? new RevenueCatEntitlementProvider(key) : new LocalEntitlementProvider(get, set);
}
