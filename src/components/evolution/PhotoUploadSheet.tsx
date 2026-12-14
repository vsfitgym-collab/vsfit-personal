import React from 'react';
import {
  Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R, S, alpha } from '../../theme';
import { ProgressPhotoPose } from '../../domain/types';
import { POSES, parseBRDate, todayISO, todayField } from '../../domain/evolution';
import { Btn, Field, Input, Row } from '../ui';
import { DateField } from './DateField';
import { toast } from '../../state/uiStore';

export interface PhotoUploadValues {
  localUri: string;
  mimeType: string;
  pose: ProgressPhotoPose;
  measuredOn: string;
  notes: string | null;
}

export function PhotoUploadSheet({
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
  onSubmit: (values: PhotoUploadValues) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isWide = width >= 760;

  const [localUri, setLocalUri] = React.useState('');
  const [mimeType, setMimeType] = React.useState('image/jpeg');
  const [pose, setPose] = React.useState<ProgressPhotoPose>('front');
  const [dateText, setDateText] = React.useState(todayField());
  const [notes, setNotes] = React.useState('');
  const [picking, setPicking] = React.useState(false);
  const [error, setError] = React.useState('');
  const [dateError, setDateError] = React.useState('');

  React.useEffect(() => {
    if (!visible) return;
    setLocalUri('');
    setMimeType('image/jpeg');
    setPose('front');
    setDateText(todayField());
    setNotes('');
    setError('');
    setDateError('');
    setPicking(false);
  }, [visible]);

  const pick = async () => {
    if (picking || saving) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        toast('Autorize o acesso às fotos para escolher uma imagem de evolução.', 'err');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
        exif: false,
      });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      if (asset.fileSize != null && asset.fileSize > 30 * 1024 * 1024) {
        toast('A imagem original deve ter no máximo 30 MB.', 'err');
        return;
      }
      setPicking(true);
      const optimized = await ImageManipulator.manipulateAsync(
        asset.uri,
        asset.width > 1600 ? [{ resize: { width: 1600 } }] : [],
        { compress: 0.78, format: ImageManipulator.SaveFormat.JPEG },
      );
      setLocalUri(optimized.uri);
      setMimeType('image/jpeg');
      setError('');
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Não foi possível abrir a imagem.', 'err');
    } finally {
      setPicking(false);
    }
  };

  const submit = () => {
    if (!localUri) {
      setError('Escolha uma imagem antes de salvar a foto.');
      return;
    }
    const iso = parseBRDate(dateText);
    if (!iso) {
      setDateError('Informe uma data válida no formato DD/MM/AAAA.');
      return;
    }
    if (iso > todayISO()) {
      setDateError('A data da foto não pode estar no futuro.');
      return;
    }
    setDateError('');
    onSubmit({ localUri, mimeType, pose, measuredOn: iso, notes: notes.trim() || null });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={st.root}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[st.shell, isWide && st.shellWide]}
        >
          <View style={[st.header, { paddingTop: insets.top + (isWide ? 14 : 8) }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.kicker}>registro visual</Text>
              <Text style={st.title} numberOfLines={1}>Foto de evolução</Text>
              {!!studentName && <Text style={st.subtitle} numberOfLines={1}>{studentName}</Text>}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Fechar envio de foto"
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
              <Ionicons name="lock-closed-outline" size={15} color={C.green} />
              <Text style={st.noticeText}>
                A foto fica privada no bucket de evolução. Só você e este aluno acessam,
                por links assinados com validade temporária.
              </Text>
            </View>

            <Pressable
              onPress={() => { void pick(); }}
              disabled={picking || saving}
              accessibilityRole="button"
              accessibilityLabel={localUri ? 'Trocar imagem escolhida' : 'Escolher imagem da galeria'}
              style={({ pressed }) => [st.picker, pressed && { opacity: 0.85 }, !!error && { borderColor: C.danger }]}
            >
              {localUri ? (
                <Image source={{ uri: localUri }} resizeMode="cover" style={st.preview} />
              ) : (
                <View style={st.pickerEmpty}>
                  <View style={st.pickerIcon}>
                    <Ionicons name={picking ? 'hourglass-outline' : 'images-outline'} size={24} color={C.orange} />
                  </View>
                  <Text style={st.pickerTitle}>{picking ? 'Preparando imagem...' : 'Escolher foto da galeria'}</Text>
                  <Text style={st.pickerHint}>JPG, PNG ou WebP · otimizada automaticamente</Text>
                </View>
              )}
              {localUri ? (
                <View style={st.changeTag}>
                  <Ionicons name="swap-horizontal-outline" size={13} color={C.tx} />
                  <Text style={st.changeText}>Trocar</Text>
                </View>
              ) : null}
            </Pressable>
            {!!error && <Text style={st.error}>{error}</Text>}

            <Text style={st.label}>Enquadramento</Text>
            <View style={st.poseRow}>
              {POSES.map((option) => {
                const selected = pose === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => setPose(option.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[st.pose, selected && st.poseActive]}
                  >
                    <Ionicons name={option.icon} size={16} color={selected ? '#FFFFFF' : C.mut} />
                    <Text style={[st.poseLabel, selected && { color: '#FFFFFF' }]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ marginTop: S.lg, maxWidth: 380 }}>
              <DateField
                label="Data da foto"
                value={dateText}
                onChange={(text) => { setDateText(text); setDateError(''); }}
                error={dateError || undefined}
                selectionRequired
              />
            </View>

            <View style={{ marginTop: S.lg }}>
              <Field label="Observações (opcional)">
                <Input
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Ex.: jejum, mesma iluminação, pós-treino..."
                  multiline
                  numberOfLines={3}
                  style={st.textArea}
                />
              </Field>
            </View>
          </ScrollView>

          <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <Btn label="Cancelar" variant="quiet" size="sm" disabled={saving} onPress={onClose} />
            <Btn
              label={saving ? 'Enviando foto...' : 'Salvar foto'}
              icon="cloud-upload-outline"
              variant="orange"
              disabled={saving || picking}
              onPress={submit}
            />
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shell: { width: '100%', height: '100%', backgroundColor: C.background },
  shellWide: {
    maxWidth: 760,
    height: '90%',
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
  title: { fontFamily: F.disp, fontSize: 20, color: C.tx, marginTop: 1 },
  subtitle: { fontFamily: F.body, fontSize: 11.5, color: C.mut, marginTop: 1 },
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
    backgroundColor: alpha(C.green, 0.08),
    borderWidth: 1,
    borderColor: alpha(C.green, 0.24),
    marginBottom: S.lg,
  },
  noticeText: { flex: 1, fontFamily: F.body, fontSize: 11.5, lineHeight: 17, color: C.mut },
  picker: {
    width: '100%',
    aspectRatio: 4 / 5,
    maxHeight: 380,
    borderRadius: R.lg,
    overflow: 'hidden',
    backgroundColor: C.s1,
    borderWidth: 1,
    borderColor: C.line2,
    borderStyle: 'dashed',
  },
  preview: { width: '100%', height: '100%' },
  pickerEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 7 },
  pickerIcon: {
    width: 54,
    height: 54,
    borderRadius: R.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: alpha(C.orange, 0.12),
    borderWidth: 1,
    borderColor: alpha(C.orange, 0.28),
    marginBottom: 2,
  },
  pickerTitle: { fontFamily: F.bodyS, fontSize: 14, color: C.tx },
  pickerHint: { fontFamily: F.body, fontSize: 10.5, color: C.dim, textAlign: 'center' },
  changeTag: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: R.pill,
    backgroundColor: 'rgba(5,6,15,0.78)',
    borderWidth: 1,
    borderColor: alpha(C.tx, 0.2),
  },
  changeText: { fontFamily: F.bodyS, fontSize: 10.5, color: C.tx },
  error: { fontFamily: F.body, fontSize: 11, color: C.danger, marginTop: 6 },
  label: {
    fontFamily: F.monoB,
    fontSize: 10,
    letterSpacing: 1.1,
    color: C.dim,
    textTransform: 'uppercase',
    marginTop: S.xl,
    marginBottom: 7,
  },
  poseRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  pose: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.line2,
    backgroundColor: C.s1,
  },
  poseActive: { backgroundColor: C.orange, borderColor: C.orange },
  poseLabel: { fontFamily: F.bodyS, fontSize: 11.5, color: C.mut },
  textArea: { minHeight: 78, paddingTop: 11, textAlignVertical: 'top' },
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

export default PhotoUploadSheet;
