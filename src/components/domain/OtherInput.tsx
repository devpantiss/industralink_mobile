import React from 'react';
import { StyleSheet, View } from 'react-native';
import { TYPED_NAME_MAX } from '../../lib/typedName';
import { t } from '../../lib/i18n';
import { Input } from '../ui/Input';

interface Props {
  value: string;
  onChange: (text: string) => void;
  error?: string;
  autoFocus?: boolean;
}

/** Shown after choosing "Other" in a list: the person types the name. */
const OtherInput: React.FC<Props & Record<'label' | 'hint' | 'placeholder', string>> = ({ value, onChange, error, autoFocus, label, hint, placeholder }) => (
  <View style={styles.box}>
    <Input
      label={t(label)}
      value={value}
      onChangeText={onChange}
      placeholder={t(placeholder)}
      accessibilityLabel={t(label)}
      accessibilityHint={t(hint)}
      maxLength={TYPED_NAME_MAX}
      autoCapitalize="sentences"
      autoComplete="off"
      autoFocus={autoFocus}
      returnKeyType="done"
      error={error}
    />
  </View>
);

export const CustomTradeInput: React.FC<Props> = (props) => (
  <OtherInput {...props} label="Your work" hint="Companies will see this on your profile." placeholder="e.g. Plumber, painter, mason" />
);

export const CustomSectorInput: React.FC<Props> = (props) => (
  <OtherInput {...props} label="Your industry" hint="Workers will see this on your company and jobs." placeholder="e.g. Textiles, cement, food processing" />
);

const styles = StyleSheet.create({
  box: { marginTop: 4 },
});
