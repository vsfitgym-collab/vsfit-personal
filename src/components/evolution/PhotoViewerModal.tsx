import React from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R, S, alpha } from '../../theme';
import { ProgressApprovalStatus, ProgressPhoto } from '../../domain/types';
import { approvalLabel, dateFull, poseMeta } from '../../domain/evolution';
import { Btn, Row } from '../ui';

export function PhotoViewerModal({
  photo,
  studentName,
  canManage = false,
  busy = false,
  onClose,
  onDelete,
  onApproval,
}: {
  photo: ProgressPhoto | null;
  studentName?: string;
  canManage?: boolean;
  busy?: boolean;
  onClose: () => void;
  onDelete?: (photo: ProgressPhoto) => void;
  onApproval?: (photo: ProgressPhoto, status: ProgressApprovalStatus) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isWide = width >= 900;
  const visible = photo != null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={st.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar foto" />
        {photo && (
          <View style={[st.card, { paddingTop: insets.top + 8, maxWidth: isWide ? 900 : width }]}>
            <View style={st.head}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={st.kicker}>{studentName ? studentName : 'Foto de evolução'}</Text>
                <Text style={st.title}>{dateFull(photo.measuredOn)}</Text>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                style={({ pressed }) => [st.close, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name="close" size={22} color={C.tx} />
              </Pressable>
            </View>

            <ScrollView
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ paddingBottom: 6 }}
              showsVerticalScrollIndicator={false}
            >
              <View style={[st.imageWrap, { height: Math.min(isWide ? height * 0.62 : height * 0.56, 620) }]}>
                <Image source={{ uri: photo.imageUrl }} resizeMode="contain" style={st.image} />
              </View>

              <Row gap={6} style={st.chips}>
                <Chip icon={poseMeta(photo.pose).icon} label={poseMeta(photo.pose).label} />
                <Chip
                  icon={photo.approvalStatus === 'approved' || photo.approvalStatus == null ? 'shield-checkmark-outline' : 'time-outline'}
                  label={approvalLabel(photo)}
                  tone={photo.approvalStatus === 'approved' || photo.approvalStatus == null ? 'ok' : photo.approvalStatus === 'pending' ? 'warn' : 'bad'}
                />
              </Row>

              {!!photo.notes?.trim() && (
                <View style={st.notes}>
                  <Text style={st.notesLabel}>Observações</Text>
                  <Text style={st.notesBody}>{photo.notes}</Text>
                </View>
              )}
            </ScrollView>

            <View style={[st.actions, { paddingBottom: Math.max(insets.bottom, 8) }]}>
              {canManage && photo.approvalStatus === 'pending' && onApproval && (
                <Row gap={8} style={{ flexWrap: 'wrap' }}>
                  <Btn
                    label="Aprovar"
                    icon="checkmark-circle-outline"
                    variant="green"
                    size="sm"
                    disabled={busy}
                    onPress={() => onApproval(photo, 'approved')}
                  />
                  <Btn
                    label="Recusar"
                    icon="close-circle-outline"
                    variant="danger"
                    size="sm"
                    disabled={busy}
                    onPress={() => onApproval(photo, 'rejected')}
                  />
                </Row>
              )}
              {canManage && photo.approvalStatus === 'rejected' && onApproval && (
                <Btn
                  label="Aprovar novamente"
                  icon="checkmark-circle-outline"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onPress={() => onApproval(photo, 'approved')}
                />
              )}
              {canManage && onDelete && (
                <Btn
                  label={busy ? 'Removendo...' : 'Excluir foto'}
                  icon="trash-outline"
                  variant="danger"
                  size="sm"
                  disabled={busy}
                  onPress={() => onDelete(photo)}
                />
              )}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

function Chip({
  icon, label, tone = 'neutral',
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  tone?: 'neutral' | 'ok' | 'warn' | 'bad';
}) {
  const color = tone === 'ok' ? C.green : tone === 'warn' ? C.amber : tone === 'bad' ? C.danger : C.mut;
  return (
    <View style={[st.chip, { borderColor: alpha(color, 0.36), backgroundColor: alpha(color, 0.12) }]}>
      <Ionicons name={icon} size={12} color={color} />
      <Text style={[st.chipText, { color }]}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: C.s1,
    borderTopLeftRadius: R.xl,
    borderTopRightRadius: R.xl,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: S.lg,
    maxHeight: '100%',
    alignSelf: 'center',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingBottom: 10,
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
    fontSize: 17,
    color: C.tx,
    marginTop: 2,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.s3,
  },
  imageWrap: {
    width: '100%',
    borderRadius: R.md,
    overflow: 'hidden',
    backgroundColor: '#07080B',
    borderWidth: 1,
    borderColor: C.line,
  },
  image: { width: '100%', height: '100%' },
  chips: { flexWrap: 'wrap', marginTop: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: R.pill,
    borderWidth: 1,
  },
  chipText: { fontFamily: F.bodyS, fontSize: 10.5 },
  notes: {
    marginTop: 10,
    padding: 11,
    borderRadius: R.md,
    backgroundColor: C.s2,
    borderWidth: 1,
    borderColor: C.line,
  },
  notesLabel: {
    fontFamily: F.monoB,
    fontSize: 9,
    letterSpacing: 1,
    color: C.dim,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  notesBody: { fontFamily: F.body, fontSize: 12.5, lineHeight: 18, color: C.mut },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
    paddingTop: 12,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: C.line,
    minHeight: 56,
  },
});

export default PhotoViewerModal;
