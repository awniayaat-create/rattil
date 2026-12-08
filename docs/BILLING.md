# Subscriptions setup (RevenueCat)

| Product id | Type | Suggested price | Entitlement |
|---|---|---|---|
| `rattil_pro_monthly` | auto-renewing, 1 month | $2.99 | `pro` |
| `rattil_pro_annual` | auto-renewing, 1 year | $24.99 (30% off) | `pro` |
| `rattil_family_annual` | auto-renewing, 1 year, **Family Sharing on** (App Store) | $39.99 | `family` |

1. Create the products in App Store Connect and Google Play Console. On iOS, enable Family Sharing for `rattil_family_annual`.
2. In RevenueCat, create the entitlements `pro` and `family`, attach the products, and put all three packages in the **current** offering.
3. Set `EXPO_PUBLIC_RC_IOS_KEY` and `EXPO_PUBLIC_RC_ANDROID_KEY` (public SDK keys), then build with EAS. `react-native-purchases` is a native module, so it does not work in Expo Go.
4. When the Supabase backend is enabled, the RevenueCat app user id is the Supabase user id, so a subscription follows the account across devices.

Without keys the app uses `LocalEntitlementProvider`, which simulates purchases for development and demos and labels the paywall as demo mode.

Tier rules live in `src/core/entitlements` and are unit-tested. `family` includes everything in `pro`. The free tier keeps reading, listening, vocabulary, on-device feedback, and 15 server feedback runs a day.
