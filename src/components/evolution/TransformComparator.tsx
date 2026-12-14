import React from 'react';
import {
  Image, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R, S, alpha } from '../../theme';
import { ProgressPhoto } from '../../domain/types';
import { dateFull, poseMeta } from '../../domain/evolution';

/**
 * Comparador antes/depois com divisor arrastável.
 *
 * A imagem "depois" fica no fundo e a "antes" é recortada à esquerda. O
 * recorte usa uma janela com `overflow: hidden` e a imagem com largura fixa,
 * então nenhuma das duas é esticada — só revelada/coberta.
 */
export function TransformComparator({
  start,
  end,
  height,
  startLabel = 'ANTES',
  endLabel = 'DEPOIS',
}: {
  start: ProgressPhoto;
  end: ProgressPhoto;
  height?: number;
  startLabel?: string;
  endLabel?: string;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const [width, setWidth] = React.useState(0);
  const [position, setPosition] = React.useState(0.5);
  const positionRef = React.useRef(0.5);
  const startPoint = React.useRef(0.5);

  const update = React.useCallback((value: number) => {
    const clamped = Math.max(0.02, Math.min(0.98, value));
    positionRef.current = clamped;
    setPosition(clamped);
  }, []);

  React.useEffect(() => {
    update(0.5);
  }, [start.id, end.id, update]);

  const pan = React.useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      startPoint.current = positionRef.current;
    },
    onPanResponderMove: (_event, gesture) => {
      if (!width) return;
      update(startPoint.current + gesture.dx / width);
    },
  }), [update, width]);

  const boxHeight = height ?? Math.max(300, Math.min(560, (Math.min(windowWidth, 900) - 72) * 1.2));
  const dividerX = width * position;
  const startPose = poseMeta(start.pose);
  const endPose = poseMeta(end.pose);

  return (
    <View>
      <View
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={[st.container, { height: boxHeight }]}
        accessibilityRole="adjustable"
        accessibilityLabel="Comparador de fotos antes e depois"
        accessibilityValue={{ text: `${Math.round(position * 100)}% da foto inicial visível` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'increment') update(position + 0.1);
          if (event.nativeEvent.actionName === 'decrement') update(position - 0.1);
        }}
      >
        <Image source={{ uri: end.imageUrl }} resizeMode="contain" style={st.image} />
        <View style={[st.beforeClip, { width: dividerX }]} pointerEvents="none">
          <Image
            source={{ uri: start.imageUrl }}
            resizeMode="contain"
            style={[st.image, width ? { width } : null]}
          />
        </View>

        {!width || position > 0.22 ? (
          <View style={[st.tag, st.tagLeft]} pointerEvents="none">
            <Text style={st.tagKicker}>{startLabel}</Text>
            <Text style={st.tagDate} numberOfLines={1}>{dateFull(start.measuredOn)}</Text>
            <Text style={st.tagPose} numberOfLines={1}>{startPose.label}</Text>
          </View>
        ) : null}
        {!width || position < 0.78 ? (
          <View style={[st.tag, st.tagRight]} pointerEvents="none">
            <Text style={st.tagKicker}>{endLabel}</Text>
            <Text style={st.tagDate} numberOfLines={1}>{dateFull(end.measuredOn)}</Text>
            <Text style={st.tagPose} numberOfLines={1}>{endPose.label}</Text>
          </View>
        ) : null}

        {width > 0 && (
          <View style={[st.dragArea, { left: dividerX - 30 }]} {...pan.panHandlers}>
            <View style={st.dividerLine} />
            <View style={st.handle}>
              <Ionicons name="chevron-back" size={15} color={C.bg} />
              <Ionicons name="chevron-forward" size={15} color={C.bg} />
            </View>
          </View>
        )}
      </View>

      <View style={st.footer}>
        <View style={st.hint}>
          <Ionicons name="move-outline" size={14} color={C.mut} />
          <Text style={st.hintText}>Arraste o divisor para comparar</Text>
        </View>
        <Pressable
          onPress={() => update(0.5)}
          accessibilityRole="button"
          accessibilityLabel="Centralizar o comparador"
          style={({ pressed }) => [st.reset, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="contract-outline" size={13} color={C.mut} />
          <Text style={st.resetText}>Centralizar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: R.lg,
    overflow: 'hidden',
    backgroundColor: '#0B0C10',
    borderWidth: 1,
    borderColor: C.line2,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  beforeClip: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
    backgroundColor: '#0B0C10',
  },
  dragArea: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dividerLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: '#FFFFFF',
    opacity: 0.9,
  },
  handle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  tag: {
    position: 'absolute',
    top: S.md,
    maxWidth: '42%',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: R.md,
    backgroundColor: 'rgba(5,6,15,0.7)',
    borderWidth: 1,
    borderColor: alpha(C.tx, 0.16),
  },
  tagLeft: { left: S.md },
  tagRight: { right: S.md, alignItems: 'flex-end' },
  tagKicker: {
    fontFamily: F.monoB,
    fontSize: 9,
    letterSpacing: 1,
    color: C.orange,
  },
  tagDate: {
    fontFamily: F.bodyS,
    fontSize: 11,
    color: C.tx,
    marginTop: 1,
  },
  tagPose: {
    fontFamily: F.body,
    fontSize: 9.5,
    color: C.mut,
  },
  footer: {
    marginTop: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  hintText: { fontFamily: F.body, fontSize: 10.5, color: C.dim },
  reset: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.line,
  },
  resetText: { fontFamily: F.bodyS, fontSize: 10.5, color: C.mut },
});

export default TransformComparator;
