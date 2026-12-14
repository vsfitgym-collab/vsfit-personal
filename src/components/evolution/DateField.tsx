import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R, TOUCH_TARGET } from '../../theme';
import { Field, Input } from '../ui';
import DatePickerModal from '../DatePickerModal';
import { fromISODate, parseBRDate, todayISO, toBRDate, toISODate } from '../../domain/evolution';

/**
 * Campo de data com calendário nativo e digitação opcional no web.
 * O valor circula como texto `dd/mm/aaaa`, então vazio/inválido é detectável
 * na hora de salvar — o componente nunca inventa uma data.
 */
export function DateField({
  label = 'Data da avaliação',
  value,
  onChange,
  error,
  maximumDate,
  hint,
  selectionRequired = false,
}: {
  label?: string;
  value: string;
  onChange: (text: string) => void;
  error?: string;
  maximumDate?: Date;
  hint?: string;
  selectionRequired?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const iso = parseBRDate(value);
  const pickerValue = iso ? fromISODate(iso) : new Date();

  return (
    <Field label={label} error={error} hint={hint}>
      {Platform.OS === 'web' && selectionRequired ? (
        <View style={[st.dateButton, error ? { borderColor: C.danger } : undefined]}>
          <Ionicons name="calendar-outline" size={16} color={C.orange} />
          <input
            type="date"
            value={iso ?? ''}
            max={toISODate(maximumDate ?? new Date())}
            onChange={(event) => {
              const selected = event.currentTarget.value;
              onChange(selected ? toBRDate(selected) : '');
            }}
            aria-label={label}
            style={{
              flex: 1,
              minWidth: 0,
              height: TOUCH_TARGET - 2,
              color: C.tx,
              colorScheme: 'dark',
              backgroundColor: 'transparent',
              border: 0,
              outline: 'none',
              fontFamily: F.body,
              fontSize: 14,
            }}
          />
        </View>
      ) : Platform.OS === 'web' ? (
        <Input
          value={value}
          onChangeText={onChange}
          placeholder="DD/MM/AAAA"
          keyboardType="numbers-and-punctuation"
          accessibilityLabel={label}
        />
      ) : (
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value || 'não informada'}`}
          style={({ pressed }) => [st.dateButton, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="calendar-outline" size={16} color={C.orange} />
          <Text style={[st.dateText, !value && { color: C.muted }]}>{value || 'DD/MM/AAAA'}</Text>
          <Ionicons name="chevron-down" size={14} color={C.mut} />
        </Pressable>
      )}
      <DatePickerModal
        visible={open}
        value={pickerValue}
        maximumDate={maximumDate ?? new Date()}
        title={label}
        onClose={() => setOpen(false)}
        onChange={(date) => onChange(date.toLocaleDateString('pt-BR'))}
      />
    </Field>
  );
}

/** Data ISO de hoje já no formato de texto do campo. */
export const todayField = () => toBRDate(todayISO());

const st = StyleSheet.create({
  dateButton: {
    minHeight: TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.input,
  },
  dateText: {
    flex: 1,
    color: C.tx,
    fontFamily: F.body,
    fontSize: Platform.OS === 'web' ? 16 : 14,
  },
});

export default DateField;
