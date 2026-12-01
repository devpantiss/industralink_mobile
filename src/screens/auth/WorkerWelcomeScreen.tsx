import { CustomTradeInput } from '../../components/domain/OtherInput';
import { customTradeError, tradeFields } from '../../lib/customTrade';
import { errorText, isValidPhone } from '../../lib/errors';
import { LinearGradient } from 'expo-linear-gradient';
import { gradients } from '../../theme/effects';
import { Chip } from '../../components/ui/Chip';
import { TRADE_ICON } from '../../lib/tradeIcons';
import type { AppIcon } from '../../components/ui/icons';
import { KeyboardScrollView } from '../../components/ui/KeyboardScrollView';
import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { ArrowRight, ChevronLeft } from '../../components/ui/icons';
import { Text } from '../../components/ui/Text';
import { Screen } from '../../components/layout/Screen';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useUiStore } from '../../store/uiStore';
import { useAuthStore } from '../../store/authStore';
import { workerApi } from '../../api/workerApi';
import { accountApi } from '../../api/accountApi';
import { queryKeys } from '../../api/keys';
import { TRADE_LABEL, EXPERIENCE_LABEL, AVAILABILITY_LABEL, INDIA_STATES } from '../../lib/labels';
import { joinDob, ageOf, MIN_AGE } from '../../lib/dob';
import { t } from '../../lib/i18n';
import type { Trade, ExperienceBand, Availability, WorkerProfile } from '../../types';

type StepKind = 'phone' | 'work' | 'details' | 'start';

/**
 * Three short screens. Nothing is pre-selected; every answer is saved to the worker profile.
 * After "Sign up with Google" there is no mobile number yet, so a first screen asks for it
 * (companies call it after shortlisting; the server needs it before finishing or applying).
 */
export const WorkerWelcomeScreen: React.FC = () => {
  const colors = useUiStore((s) => s.colors);
  const theme = useUiStore((s) => s.theme);
  const showToast = useUiStore((s) => s.showToast);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);
  const updateUser = useAuthStore((s) => s.updateUser);
  // Decided once: the phone screen stays in the list after the number is saved, so Back works.
  const [kinds] = useState<StepKind[]>(() =>
    useAuthStore.getState().user?.phone ? ['work', 'details', 'start'] : ['phone', 'work', 'details', 'start'],
  );
  const STEPS = kinds.length;
  const qc = useQueryClient();

  const [step, setStep] = useState(0);
  const kind = kinds[step]!;
  const [phone, setPhone] = useState('');
  const [trade, setTrade] = useState<Trade | undefined>();
  const [customTrade, setCustomTrade] = useState('');
  const [tradeError, setTradeError] = useState<string | undefined>();
  const [experience, setExperience] = useState<ExperienceBand | undefined>();
  const [dob, setDob] = useState({ d: '', m: '', y: '' });
  const [city, setCity] = useState('');
  const [state, setState] = useState<string | undefined>();
  const [availability, setAvailability] = useState<Availability | undefined>();
  const [pay, setPay] = useState('');
  const [error, setError] = useState<string | undefined>();

  const savePhone = useMutation({
    mutationFn: (number: string) => accountApi.savePhone(number),
    onSuccess: (user) => {
      updateUser({ phone: user.phone });
      setStep(step + 1);
    },
    onError: (e) => setError(errorText(e, 'Could not save. Check your connection and try again.')),
  });

  const save = useMutation({
    mutationFn: async (changes: Partial<WorkerProfile>) => {
      await workerApi.updateProfile(changes);
      await completeOnboarding({ trade: changes.trade, city: changes.location?.city });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.worker.all });
      showToast(t('Your profile is ready.'), 'success');
    },
    onError: (e) => showToast(errorText(e, 'Could not save. Check your connection and try again.'), 'error'),
  });

  const validate = (): string | undefined => {
    if (kind === 'phone' && !isValidPhone(phone)) {
      return t('Enter a 10-digit mobile number that starts with 6, 7, 8 or 9.');
    }
    if (kind === 'work') {
      if (!trade) return t('Choose your trade.');
      if (!experience) return t('Choose how much experience you have.');
    }
    if (kind === 'details') {
      const iso = joinDob(dob);
      if (!iso) return t('Enter your date of birth.');
      if (iso === 'invalid') return t('Enter a real date, like 15 / 08 / 1998.');
      if (ageOf(iso) < MIN_AGE) return t('You must be at least 18 years old.');
      if (city.trim().length < 2) return t('Enter your city or district.');
      if (!state) return t('Choose your state.');
    }
    if (kind === 'start') {
      if (!availability) return t('Choose when you can join.');
      const p = pay.trim() ? Number(pay) : undefined;
      if (p !== undefined && (p < 1000 || p > 500000)) return t('Enter the monthly pay in rupees, like 25000.');
    }
    return undefined;
  };

  const next = () => {
    const e = validate();
    const otherError = kind === 'work' && trade === 'other' ? customTradeError(customTrade) : undefined;
    setError(e);
    setTradeError(otherError);
    if (e || otherError) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (kind === 'phone') return savePhone.mutate(phone);
    if (step < STEPS - 1) return setStep(step + 1);
    const iso = joinDob(dob);
    save.mutate({
      ...tradeFields(trade, customTrade),
      experience,
      dob: iso === 'invalid' ? undefined : iso,
      location: { city: city.trim(), state: state! },
      availability,
      expectedPay: pay.trim() ? Number(pay) : undefined,
    });
  };

  const back = () => {
    setError(undefined);
    setStep(step - 1);
  };

  const titles: Record<StepKind, string> = {
    phone: t('Your mobile number'),
    work: t('What work do you do?'),
    details: t('A few details about you'),
    start: t('When can you start?'),
  };
  const hints: Record<StepKind, string> = {
    phone: t('Companies call this number when they shortlist you. We never show it publicly.'),
    work: t('Employers search by trade and experience.'),
    details: t('We need this to match you with jobs near you.'),
    start: t('You can change all of this later in your profile.'),
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.top}>
        {step > 0 ? (
          <Pressable onPress={back} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('Back')} style={styles.back}>
            <ChevronLeft size={24} color={colors.ink} />
          </Pressable>
        ) : (
          <View style={styles.back} />
        )}
        <View style={styles.dots} accessibilityLabel={`${t('Step')} ${step + 1} / ${STEPS}`}>
          {Array.from({ length: STEPS }).map((_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: colors.border }]}>
              {i <= step && (
                <LinearGradient colors={gradients[theme].brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
              )}
            </View>
          ))}
        </View>
        <View style={styles.back} />
      </View>

      <KeyboardScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: colors.ink }]}>{titles[kind]}</Text>
        <Text style={[styles.hint, { color: colors.inkSecondary }]}>{hints[kind]}</Text>

        {kind === 'phone' && (
          <Input
            label={t('Mobile number')}
            value={phone}
            onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))}
            leftIcon={<Text style={[styles.prefix, { color: colors.ink }]}>+91</Text>}
            placeholder="98765 43210"
            keyboardType="phone-pad"
            autoComplete="tel-national"
            textContentType="telephoneNumber"
            maxLength={10}
            autoFocus
            returnKeyType="next"
            onSubmitEditing={next}
          />
        )}

        {kind === 'work' && (
          <>
            <Label text={t('Your trade')} />
            <Chips
              options={(Object.keys(TRADE_LABEL) as Trade[]).map((k) => ({ key: k, label: t(TRADE_LABEL[k]), icon: TRADE_ICON[k] }))}
              value={trade}
              onPick={(k) => {
                setTrade(k as Trade);
                setTradeError(undefined);
                setError(undefined);
              }}
            />
            {trade === 'other' && (
              <CustomTradeInput
                value={customTrade}
                onChange={(v) => {
                  setCustomTrade(v);
                  setTradeError(undefined);
                }}
                error={tradeError}
                // Not when coming back to this screen with the text already written.
                autoFocus={!customTrade}
              />
            )}
            <Label text={t('Experience')} />
            <Chips
              options={(Object.keys(EXPERIENCE_LABEL) as ExperienceBand[]).map((k) => ({ key: k, label: t(EXPERIENCE_LABEL[k]) }))}
              value={experience}
              onPick={(k) => setExperience(k as ExperienceBand)}
            />
          </>
        )}

        {kind === 'details' && (
          <>
            <Label text={t('Date of birth')} />
            <View style={styles.dobRow}>
              <Input
                containerStyle={styles.dobSmall}
                value={dob.d}
                onChangeText={(v) => setDob({ ...dob, d: v.replace(/\D/g, '').slice(0, 2) })}
                placeholder={t('Day')}
                keyboardType="number-pad"
                maxLength={2}
              />
              <Input
                containerStyle={styles.dobSmall}
                value={dob.m}
                onChangeText={(v) => setDob({ ...dob, m: v.replace(/\D/g, '').slice(0, 2) })}
                placeholder={t('Month')}
                keyboardType="number-pad"
                maxLength={2}
              />
              <Input
                containerStyle={styles.dobYear}
                value={dob.y}
                onChangeText={(v) => setDob({ ...dob, y: v.replace(/\D/g, '').slice(0, 4) })}
                placeholder={t('Year')}
                keyboardType="number-pad"
                maxLength={4}
              />
            </View>
            <Input label={t('City or district')} value={city} onChangeText={setCity} placeholder={t('Where you live now')} />
            <Label text={t('State')} />
            <Chips options={INDIA_STATES.map((k) => ({ key: k, label: k }))} value={state} onPick={setState} />
          </>
        )}

        {kind === 'start' && (
          <>
            <Label text={t('I can join')} />
            <Chips
              options={(Object.keys(AVAILABILITY_LABEL) as Availability[]).map((k) => ({ key: k, label: t(AVAILABILITY_LABEL[k]) }))}
              value={availability}
              onPick={(k) => setAvailability(k as Availability)}
            />
            <Input
              label={t('Expected pay (₹ per month), optional')}
              value={pay}
              onChangeText={(v) => setPay(v.replace(/\D/g, ''))}
              keyboardType="number-pad"
              placeholder="25000"
            />
          </>
        )}

        {error ? <Text style={[styles.error, { color: colors.dangerFg }]}>{error}</Text> : null}
      </KeyboardScrollView>

      <View style={styles.footer}>
        <Button
          label={step === STEPS - 1 ? t('Finish') : t('Continue')}
          icon={step === STEPS - 1 ? undefined : <ArrowRight size={18} color="#FFFFFF" />}
          iconPosition="right"
          onPress={next}
          loading={save.isPending || savePhone.isPending}
        />
      </View>
    </Screen>
  );
};

const Label: React.FC<{ text: string }> = ({ text }) => {
  const colors = useUiStore((s) => s.colors);
  return <Text style={[styles.label, { color: colors.inkSecondary }]}>{text}</Text>;
};

const Chips: React.FC<{
  options: { key: string; label: string; icon?: AppIcon }[];
  value?: string;
  onPick: (key: string) => void;
}> = ({ options, value, onPick }) => (
  <View style={styles.chips}>
    {options.map((o) => (
      <Chip key={o.key} label={o.label} icon={o.icon} selected={value === o.key} onPress={() => onPick(o.key)} style={styles.chipBig} />
    ))}
  </View>
);

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 28, height: 5, borderRadius: 3, overflow: 'hidden' },
  chipBig: { minHeight: 44, paddingHorizontal: 16 },
  scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 },
  title: { fontSize: 26, fontWeight: '700', marginBottom: 6 },
  hint: { fontSize: 15, lineHeight: 22, marginBottom: 20 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, justifyContent: 'center' },
  dobRow: { flexDirection: 'row', gap: 8 },
  dobSmall: { flex: 1 },
  dobYear: { flex: 1.5 },
  error: { fontSize: 14, marginTop: 8 },
  prefix: { fontSize: 16, fontWeight: '700' },
  footer: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
});
