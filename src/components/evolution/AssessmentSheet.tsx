import React from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R, S, alpha } from '../../theme';
import { ProgressMeasurement } from '../../domain/types';
import {
  MetricKey, todayISO, parseBRDate, parseDecimalInput, todayField,
} from '../../domain/evolution';
import { Btn, Field, Input, Row } from '../ui';
import { DateField } from './DateField';

type ExtraKey = 'heightCm' | 'targetWeightKg';
type FieldKey = MetricKey | ExtraKey;

export type AssessmentValues = Omit<ProgressMeasurement, 'id' | 'studentId'>;

interface FieldDef {
  key: FieldKey;
  label: string;
  unit: string;
  max: number;
  placeholder: string;
}

const COMPOSITION: FieldDef[] = [
  { key: 'weightKg', label: 'Peso', unit: 'kg', max: 500, placeholder: 'Ex.: 78,4' },
  { key: 'heightCm', label: 'Altura', unit: 'cm', max: 260, placeholder: 'Ex.: 176' },
  { key: 'bodyFatPct', label: 'Gordura corporal', unit: '%', max: 100, placeholder: 'Ex.: 18,5' },
  { key: 'targetWeightKg', label: 'Meta de peso', unit: 'kg', max: 500, placeholder: 'Opcional' },
];

const CIRCUMFERENCES: FieldDef[] = [
  { key: 'waistCm', label: 'Cintura', unit: 'cm', max: 300, placeholder: 'Ex.: 84' },
  { key: 'abdomenCm', label: 'Abdômen', unit: 'cm', max: 300, placeholder: 'Ex.: 90' },
  { key: 'hipCm', label: 'Quadril', unit: 'cm', max: 300, placeholder: 'Ex.: 102' },
  { key: 'chestCm', label: 'Tórax', unit: 'cm', max: 300, placeholder: 'Ex.: 101' },
  { key: 'armRightCm', label: 'Braço direito', unit: 'cm', max: 300, placeholder: 'Ex.: 36' },
  { key: 'armLeftCm', label: 'Braço esquerdo', unit: 'cm', max: 300, placeholder: 'Ex.: 35,5' },
  { key: 'forearmRightCm', label: 'Antebraço direito', unit: 'cm', max: 300, placeholder: 'Ex.: 30' },
  { key: 'forearmLeftCm', label: 'Antebraço esquerdo', unit: 'cm', max: 300, placeholder: 'Ex.: 29,5' },
  { key: 'thighRightCm', label: 'Coxa direita', unit: 'cm', max: 300, placeholder: 'Ex.: 59' },
  { key: 'thighLeftCm', label: 'Coxa esquerda', unit: 'cm', max: 300, placeholder: 'Ex.: 58,5' },
  { key: 'calfRightCm', label: 'Panturrilha direita', unit: 'cm', max: 300, placeholder: 'Ex.: 38' },
  { key: 'calfLeftCm', label: 'Panturrilha esquerda', unit: 'cm', max: 300, placeholder: 'Ex.: 37,5' },
];

const ALL_FIELDS = [...COMPOSITION, ...CIRCUMFERENCES];

const blankForm = () => {
  const values = {} as Record<FieldKey, string>;
  ALL_FIELDS.forEach((field) => { values[field.key] = ''; });
  return values;
};

/**
 * Avaliação física completa, sempre como um NOVO registro.
 * Não existe edição destrutiva de avaliações antigas: o histórico é append-only.
 */
export function AssessmentSheet({
  visible,
  studentName,
  saving,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  studentName?: string;
  saving: boolean;
  onClose: () => void;
  onSubmit: (values: AssessmentValues) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const columns = width >= 900 ? 3 : 2;
  const basis = columns === 3 ? '31.5%' : '47%';

  const [dateText, setDateText] = React.useState(todayField());
  const [form, setForm] = React.useState<Record<FieldKey, string>>(blankForm);
  const [notes, setNotes] = React.useState('');
  const [recommendations, setRecommendations] = React.useState('');
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    if (!visible) return;
    setDateText(todayField());
    setForm(blankForm());
    setNotes('');
    setRecommendations('');
    setErrors({});
  }, [visible]);

  const setField = (key: FieldKey, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key] && !current.form) return current;
      const next = { ...current };
      delete next[key];
      delete next.form;
      return next;
    });
  };

  const submit = () => {
    const nextErrors: Record<string, string> = {};
    const parsed: Partial<Record<FieldKey, number | null>> = {};

    ALL_FIELDS.forEach((field) => {
      const result = parseDecimalInput(form[field.key], { max: field.max });
      parsed[field.key] = result.value;
      if (result.error) nextErrors[field.key] = result.error;
    });

    const iso = parseBRDate(dateText);
    if (!iso) nextErrors.date = 'Informe uma data válida no formato DD/MM/AAAA.';
    else if (iso > todayISO()) nextErrors.date = 'A data da avaliação não pode estar no futuro.';

    if (!ALL_FIELDS.some((field) => parsed[field.key] != null)) {
      nextErrors.form = 'Preencha pelo menos uma medida. Campos vazios não são gravados; zero é um valor válido.';
    }

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    onSubmit({
      measuredOn: iso as string,
      weightKg: parsed.weightKg ?? null,
      waistCm: parsed.waistCm ?? null,
      hipCm: parsed.hipCm ?? null,
      targetWeightKg: parsed.targetWeightKg ?? null,
      heightCm: parsed.heightCm ?? null,
      bodyFatPct: parsed.bodyFatPct ?? null,
      abdomenCm: parsed.abdomenCm ?? null,
      chestCm: parsed.chestCm ?? null,
      armRightCm: parsed.armRightCm ?? null,
      armLeftCm: parsed.armLeftCm ?? null,
      forearmRightCm: parsed.forearmRightCm ?? null,
      forearmLeftCm: parsed.forearmLeftCm ?? null,
      thighRightCm: parsed.thighRightCm ?? null,
      thighLeftCm: parsed.thighLeftCm ?? null,
      calfRightCm: parsed.calfRightCm ?? null,
      calfLeftCm: parsed.calfLeftCm ?? null,
      notes: notes.trim() || null,
      recommendations: recommendations.trim() || null,
    });
  };

  const isWide = width >= 760;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={st.root}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[st.shell, isWide && st.shellWide]}
        >
          <View style={[st.header, { paddingTop: insets.top + (isWide ? 14 : 8) }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.kicker}>novo registro do histórico</Text>
              <Text style={st.title} numberOfLines={1}>Avaliação física</Text>
              {!!studentName && <Text style={st.subtitle} numberOfLines={1}>{studentName}</Text>}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Fechar avaliação"
              style={({ pressed }) => [st.close, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name="close" size={22} color={C.tx} />
            </Pressable>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: S.lg, paddingBottom: S.xxl }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={st.notice}>
              <Ionicons name="information-circle-outline" size={16} color={C.orange} />
              <Text style={st.noticeText}>
                Cada avaliação é um novo registro — nada do histórico anterior é sobrescrito.
                Deixe em branco o que não foi medido; digite 0 quando a medida for zero.
              </Text>
            </View>

            <View style={{ maxWidth: 380 }}>
              <DateField
                value={dateText}
                onChange={(text) => { setDateText(text); setErrors((current) => ({ ...current, date: '' })); }}
                error={errors.date || undefined}
              />
            </View>

            <Section icon="body-outline" title="Composição corporal" />
            <View style={st.grid}>
              {COMPOSITION.map((field) => (
                <View key={field.key} style={[st.cell, { flexBasis: basis }]}>
                  <Field label={`${field.label} (${field.unit})`} error={errors[field.key]}>
                    <Input
                      value={form[field.key]}
                      onChangeText={(value) => setField(field.key, value)}
                      keyboardType="decimal-pad"
                      placeholder={field.placeholder}
                      accessibilityLabel={`${field.label} em ${field.unit}`}
                    />
                  </Field>
                </View>
              ))}
            </View>

            <Section icon="resize-outline" title="Circunferências" />
            <View style={st.grid}>
              {CIRCUMFERENCES.map((field) => (
                <View key={field.key} style={[st.cell, { flexBasis: basis }]}>
                  <Field label={`${field.label} (${field.unit})`} error={errors[field.key]}>
                    <Input
                      value={form[field.key]}
                      onChangeText={(value) => setField(field.key, value)}
                      keyboardType="decimal-pad"
                      placeholder={field.placeholder}
                      accessibilityLabel={`${field.label} em ${field.unit}`}
                    />
                  </Field>
                </View>
              ))}
            </View>

            <Section icon="create-outline" title="Observações e recomendações" />
            <View style={{ gap: 12 }}>
              <Field label="Observações da avaliação">
                <Input
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Como o aluno está se sentindo, aderência, restrições..."
                  multiline
                  numberOfLines={3}
                  style={st.textArea}
                />
              </Field>
              <Field label="Recomendações">
                <Input
                  value={recommendations}
                  onChangeText={setRecommendations}
                  placeholder="Próximos passos, ajustes de treino e acompanhamento..."
                  multiline
                  numberOfLines={3}
                  style={st.textArea}
                />
              </Field>
            </View>

            {!!errors.form && (
              <View style={st.formError}>
                <Ionicons name="alert-circle-outline" size={15} color={C.danger} />
                <Text style={st.formErrorText}>{errors.form}</Text>
              </View>
            )}
          </ScrollView>

          <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <Btn label="Cancelar" variant="quiet" size="sm" disabled={saving} onPress={onClose} />
            <Btn
              label={saving ? 'Salvando...' : 'Salvar avaliação'}
              icon="checkmark"
              variant="orange"
              disabled={saving}
              onPress={submit}
            />
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function Section({ icon, title }: { icon: keyof typeof Ionicons.glyphMap; title: string }) {
  return (
    <Row gap={7} style={{ marginTop: S.xl, marginBottom: S.md }}>
      <Ionicons name={icon} size={16} color={C.orange} />
      <Text style={[st.section, { fontFamily: F.disp }]}>{title}</Text>
    </Row>
  );
}

const st = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shell: {
    width: '100%',
    height: '100%',
    backgroundColor: C.background,
  },
  shellWide: {
    maxWidth: 980,
    height: '92%',
    borderRadius: R.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.line,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: S.lg,
    paddingBottom: S.md,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    backgroundColor: C.s1,
  },
  kicker: {
    fontFamily: F.monoB,
    fontSize: 9.5,
    letterSpacing: 1.2,
    color: C.orange,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: F.disp,
    fontSize: 20,
    color: C.tx,
    marginTop: 1,
  },
  subtitle: {
    fontFamily: F.body,
    fontSize: 11.5,
    color: C.mut,
    marginTop: 1,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.s3,
  },
  notice: {
    flexDirection: 'row',
    gap: 8,
    padding: 11,
    borderRadius: R.md,
    backgroundColor: alpha(C.orange, 0.08),
    borderWidth: 1,
    borderColor: alpha(C.orange, 0.24),
    marginBottom: S.lg,
  },
  noticeText: {
    flex: 1,
    fontFamily: F.body,
    fontSize: 11.5,
    lineHeight: 17,
    color: C.mut,
  },
  section: {
    fontSize: 14,
    color: C.tx,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  cell: {
    flexGrow: 1,
    minWidth: 132,
    maxWidth: 320,
  },
  textArea: {
    minHeight: 78,
    paddingTop: 11,
    textAlignVertical: 'top',
  },
  formError: {
    flexDirection: 'row',
    gap: 7,
    alignItems: 'flex-start',
    marginTop: S.lg,
    padding: 11,
    borderRadius: R.md,
    backgroundColor: alpha(C.danger, 0.1),
    borderWidth: 1,
    borderColor: alpha(C.danger, 0.3),
  },
  formErrorText: {
    flex: 1,
    fontFamily: F.body,
    fontSize: 12,
    lineHeight: 17,
    color: C.danger,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: S.lg,
    paddingTop: S.md,
    borderTopWidth: 1,
    borderTopColor: C.line,
    backgroundColor: C.s1,
  },
});

export default AssessmentSheet;
