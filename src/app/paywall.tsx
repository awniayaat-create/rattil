import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { annualSavingsPercent, FREE_DAILY_FEEDBACK, type ProductId } from '../core';
import { useServices } from '../container';
import { useT } from '../i18n';
import { useSettings } from '../state/settings';
import { Body, Button, Card, ErrorView, Loading, Row, Screen, Title } from '../ui/components';
import { useTheme } from '../ui/theme';

export default function Paywall() {
  const s = useT();
  const t = useTheme();
  const { billing } = useServices();
  const tier = useSettings((st) => st.tier);
  const setTier = useSettings((st) => st.setTier);
  const offers = useQuery({ queryKey: ['offers'], queryFn: () => billing.offers() });
  const buy = useMutation({ mutationFn: (id: ProductId) => billing.purchase(id), onSuccess: (t2) => { setTier(t2); if (t2 !== 'free') router.back(); } });
  const restore = useMutation({ mutationFn: () => billing.restore(), onSuccess: setTier });

  const monthly = offers.data?.find((o) => o.tier === 'pro' && o.period === 'month');
  const annual = offers.data?.find((o) => o.tier === 'pro' && o.period === 'year');
  const savings = monthly && annual ? annualSavingsPercent(monthly.price, annual.price) : 0;

  const perks = [s.paywall.perkFeedback, s.paywall.perkReciters, s.paywall.perkOffline, s.paywall.perkTogether, s.paywall.perkTeacher];

  return (
    <Screen>
      <Card style={{ backgroundColor: t.colors.primary }}>
        <Text style={{ color: t.colors.accent, fontSize: 26, fontWeight: '800' }}>{s.settings.pro}</Text>
        {perks.map((p) => (
          <Text key={p} style={{ color: t.colors.primaryText }}>{`✓ ${p}`}</Text>
        ))}
        <Text style={{ color: t.colors.primaryText, opacity: 0.8, fontSize: 12 }}>{`${s.paywall.freeIncludes} ${FREE_DAILY_FEEDBACK}`}</Text>
      </Card>

      {tier !== 'free' ? <Body center>{`✓ ${s.settings.active} (${s.paywall.tiers[tier]})`}</Body> : null}
      {offers.isLoading ? <Loading /> : null}
      {offers.isError ? <ErrorView onRetry={() => offers.refetch()} /> : null}

      {offers.data?.map((o) => (
        <Card key={o.productId} style={o.productId === annual?.productId ? { borderColor: t.colors.accent, borderWidth: 2 } : undefined}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ gap: 2, flex: 1 }}>
              <Title style={{ fontSize: 17 }}>{`${s.paywall.tiers[o.tier]} · ${o.period === 'month' ? s.paywall.monthly : s.paywall.annual}`}</Title>
              {o.tier === 'family' ? <Body muted>{s.paywall.familyDesc}</Body> : null}
              {o.productId === annual?.productId && savings > 0 ? <Body muted>{`${s.paywall.save} ${savings}%`}</Body> : null}
            </View>
            <Button label={o.priceString} onPress={() => buy.mutate(o.productId)} disabled={buy.isPending} />
          </Row>
        </Card>
      ))}
      {buy.isError ? <Body muted center>{s.common.error}</Body> : null}

      <Button kind="secondary" label={s.paywall.restore} onPress={() => restore.mutate()} disabled={restore.isPending} />
      <Body muted center style={{ fontSize: 12 }}>
        {billing.kind === 'local' ? s.paywall.localMode : s.paywall.legal}
      </Body>
    </Screen>
  );
}
