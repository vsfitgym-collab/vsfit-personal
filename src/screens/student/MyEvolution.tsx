import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Avatar, Btn, Card, Empty, Kicker, Row, Screen, Select } from '../../components/ui';
import { useApp } from '../../state/appStore';
import { C, F, R, S, T, alpha } from '../../theme';
import { ProgressPhoto } from '../../domain/types';
import {
  MetricKey, METRICS, buildAchievements, buildTimeline, dateLabel, daysBetween,
  defaultPhotoPair, measurementsFor, motivationFor, photosAscending, photosFor, poseMeta,
  seriesFor,
} from '../../domain/evolution';
import { TrendLine } from '../../components/evolution/TrendLine';
import { TransformComparator } from '../../components/evolution/TransformComparator';
import { PhotoViewerModal } from '../../components/evolution/PhotoViewerModal';
import {
  AchievementList, AssessmentHistory, EvolutionSummaryGrid, GoalProgressCard, MetricSummaryGrid,
  MotivationBanner, TimelineList,
} from '../../components/evolution/EvolutionParts';

export default function MyEvolution() {
  const nav = useNavigation<any>();
  const { students, activeStudentId, sessions, progressMeasurements, progressPhotos, coach } = useApp();

  const student = students.find((item) => item.id === activeStudentId) ?? students[0];
  const studentId = student?.id ?? '';

  const [chartMetric, setChartMetric] = React.useState<MetricKey>('weightKg');
  const [viewerPhoto, setViewerPhoto] = React.useState<ProgressPhoto | null>(null);
  const [compareStartId, setCompareStartId] = React.useState('');
  const [compareEndId, setCompareEndId] = React.useState('');
  const [compareOpen, setCompareOpen] = React.useState(false);
  const [chartBox, setChartBox] = React.useState(0);

  const measurements = React.useMemo(
    () => measurementsFor(progressMeasurements, studentId),
    [progressMeasurements, studentId],
  );
  // O aluno só enxerga registros aprovados. Nada pendente/recusado substitui
  // o registro oficial mostrado aqui.
  const photos = React.useMemo(
    () => photosFor(progressPhotos, studentId).filter((photo) =>
      photo.approvalStatus === undefined || photo.approvalStatus === 'approved'),
    [progressPhotos, studentId],
  );
  const mySessions = React.useMemo(
    () => sessions.filter((session) => session.studentId === studentId),
    [sessions, studentId],
  );

  const availableMetrics = React.useMemo(
    () => METRICS.filter((metric) => measurements.some((entry) => entry[metric.key] != null)),
    [measurements],
  );
  React.useEffect(() => {
    if (!availableMetrics.some((metric) => metric.key === chartMetric)) {
      setChartMetric(availableMetrics[0]?.key ?? 'weightKg');
    }
  }, [availableMetrics, chartMetric]);

  const chartMetricDef = availableMetrics.find((metric) => metric.key === chartMetric) ?? availableMetrics[0];
  const chartPoints = React.useMemo(
    () => (chartMetricDef ? seriesFor(measurements, chartMetricDef.key).map((point) => ({
      value: point.value,
      label: dateLabel(point.date),
    })) : []),
    [measurements, chartMetricDef],
  );

  const timeline = React.useMemo(() => buildTimeline(measurements, photos), [measurements, photos]);
  const achievements = React.useMemo(
    () => buildAchievements(measurements, photos, mySessions),
    [measurements, photos, mySessions],
  );
  const motivation = React.useMemo(
    () => motivationFor(measurements, photos, mySessions),
    [measurements, photos, mySessions],
  );

  const comparePair = React.useMemo(() => ({
    start: photos.find((photo) => photo.id === compareStartId) ?? defaultPhotoPair(photos).start,
    end: photos.find((photo) => photo.id === compareEndId) ?? defaultPhotoPair(photos).end,
  }), [photos, compareStartId, compareEndId]);


  if (!student) {
    return (
      <Screen>
        <Card style={{ marginTop: S.lg }}>
          <Empty icon="person-outline" title="Perfil ainda não vinculado" body="Peça ao seu personal um convite para começar a acompanhar sua evolução." />
        </Card>
      </Screen>
    );
  }

  const hasRecords = measurements.length > 0 || photos.length > 0;
  const compareStart = comparePair.start;
  const compareEnd = comparePair.end;
  const photoOptions = photosAscending(photos).map((photo) => ({
    value: photo.id,
    label: `${dateLabel(photo.measuredOn)} · ${poseMeta(photo.pose).label}`,
  }));

  const pickStart = (id: string) => {
    if (compareEnd?.id === id && compareStart?.id) setCompareEndId(compareStart.id);
    setCompareStartId(id);
  };
  const pickEnd = (id: string) => {
    if (compareStart?.id === id && compareEnd?.id) setCompareStartId(compareEnd.id);
    setCompareEndId(id);
  };
  const swapPhotos = () => {
    if (!compareStart || !compareEnd) return;
    setCompareStartId(compareEnd.id);
    setCompareEndId(compareStart.id);
  };

  const transformation = () => {
    if (!compareStart || !compareEnd) {
      return (
        <Card>
          <Empty
            icon="images-outline"
            title="Sua transformação em fotos"
            body="Seu personal registra e aprova as fotos de evolução. Com o primeiro registro aprovado, seu comparador aparece aqui."
          />
        </Card>
      );
    }

    return (
      <>
        <TransformComparator
          start={compareStart}
          end={compareEnd}
          startLabel="INÍCIO"
          endLabel="ATUAL"
        />

        <Row gap={8} style={st.transformActions}>
          <Btn
            label={compareOpen ? 'Fechar comparação' : 'Comparar Transformação'}
            icon="git-compare-outline"
            size="sm"
            variant="secondary"
            onPress={() => setCompareOpen((value) => !value)}
            style={{ justifyContent: 'center' }}
          />
        </Row>

        {compareOpen && (
          <>
            <View style={st.compareSelects}>
              <View style={st.compareSelect}>
                <Text style={st.compareLabel}>INÍCIO</Text>
                <Select value={compareStart.id} options={photoOptions} onChange={pickStart} placeholder="Escolher foto" />
              </View>
              <Pressable
                onPress={swapPhotos}
                accessibilityRole="button"
                accessibilityLabel="Inverter fotos do comparador"
                style={({ pressed }) => [st.swap, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="swap-horizontal" size={18} color={C.tx} />
              </Pressable>
              <View style={st.compareSelect}>
                <Text style={st.compareLabel}>ATUAL</Text>
                <Select value={compareEnd.id} options={photoOptions} onChange={pickEnd} placeholder="Escolher foto" />
              </View>
            </View>
            <View style={st.daysPill}>
              <Ionicons name="calendar-outline" size={12} color={C.mut} />
              <Text style={st.daysText}>{daysBetween(compareStart.measuredOn, compareEnd.measuredOn)} dias de transformação</Text>
            </View>
          </>
        )}

        <View style={st.stripHead}>
          <Text style={st.stripTitle}>Registros visuais</Text>
          <Text style={st.stripHint}>
            {photos.length} {photos.length === 1 ? 'foto aprovada' : 'fotos aprovadas'}
          </Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={st.photoStrip}
          style={{ marginTop: 8 }}
        >
          {photosAscending(photos).map((photo) => {
            const meta = poseMeta(photo.pose);
            return (
              <Pressable
                key={photo.id}
                onPress={() => setViewerPhoto(photo)}
                accessibilityRole="button"
                accessibilityLabel={`Abrir foto de ${dateLabel(photo.measuredOn)}, ${meta.label}`}
                style={({ pressed }) => [st.photoThumbWrap, pressed && { opacity: 0.85 }]}
              >
                <View style={st.photoThumbFrame}>
                  <Image source={{ uri: photo.imageUrl }} resizeMode="cover" style={st.photoThumbImage} />
                  <View style={st.photoThumbPose}>
                    <Ionicons name={meta.icon} size={10} color={C.tx} />
                  </View>
                </View>
                <Text style={st.photoThumbDate} numberOfLines={1}>{dateLabel(photo.measuredOn)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </>
    );
  };

  return (
    <Screen>
      <View style={st.page}>
        <Kicker>minha evolução</Kicker>

        <Card style={st.headerCard}>
          <Row gap={11}>
            {student.avatarUrl ? (
              <Image source={{ uri: student.avatarUrl }} resizeMode="cover" style={st.avatar} />
            ) : (
              <Avatar name={student.name} id={student.id} size={48} />
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.headerName} numberOfLines={1}>{student.name}</Text>
              <Text style={st.headerMeta} numberOfLines={1}>
                {student.goal || 'Sua evolução'} · desde {dateLabel(timeline[0]?.date ?? student.since)}
              </Text>
              <Text style={st.headerCoach} numberOfLines={1}>
                com {coach?.brandName || coach?.name || 'seu personal'}
              </Text>
            </View>
          </Row>
        </Card>

        <MotivationBanner body={motivation.body} />

        {hasRecords ? (
          <>
            <SectionTitle icon="git-compare-outline" title="Minha Transformação" />
            {transformation()}

            <SectionTitle icon="stats-chart-outline" title="Resumo da evolução" />
            <EvolutionSummaryGrid
              measurements={measurements}
              achievementsCount={achievements.length}
              latestAchievement={achievements[achievements.length - 1]?.title}
            />

            <SectionTitle icon="analytics-outline" title="Métricas detalhadas" />
            {availableMetrics.length ? (
              <>
                <Text style={st.helper}>Escolha uma medida para ver a curva completa.</Text>
                <MetricChips
                  options={availableMetrics.map((metric) => ({
                    value: metric.key, label: metric.label, short: metric.short, unit: metric.unit,
                  }))}
                  value={chartMetric}
                  onChange={setChartMetric}
                />
                <Card style={{ marginTop: 9, padding: 12 }}>
                  <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text style={[T.body, { fontFamily: F.bodyS, fontSize: 11.5 }]}>
                      {chartMetricDef?.label ?? 'Evolução'}
                    </Text>
                    <Text style={st.chartMeta}>
                      {chartPoints.length} {chartPoints.length === 1 ? 'registro' : 'registros'}
                    </Text>
                  </Row>
                  <View onLayout={(event) => setChartBox(event.nativeEvent.layout.width)}>
                    <TrendLine
                      points={chartPoints}
                      unit={chartMetricDef?.unit ?? ''}
                      width={chartBox || 320}
                    />
                  </View>
                </Card>
                <MetricSummaryGrid measurements={measurements} />
              </>
            ) : (
              <Card>
                <Empty
                  icon="analytics-outline"
                  title="Sem medidas registradas"
                  body="Quando seu personal registrar a primeira avaliação física, o resumo e as métricas detalhadas aparecem aqui."
                />
              </Card>
            )}

            <SectionTitle icon="clipboard-outline" title="Histórico de avaliações" />
            {measurements.length ? (
              <AssessmentHistory measurements={measurements} />
            ) : (
              <Card>
                <Empty
                  icon="clipboard-outline"
                  title="Nenhuma avaliação ainda"
                  body="As avaliações físicas registradas pelo seu personal aparecem aqui em ordem de data."
                />
              </Card>
            )}

            <SectionTitle icon="time-outline" title="Linha do tempo" />
            {timeline.length ? (
              <Card style={{ marginTop: 0, paddingHorizontal: 13, paddingVertical: 4 }}>
                <TimelineList entries={timeline} onOpenPhoto={setViewerPhoto} />
              </Card>
            ) : (
              <Card>
                <Empty
                  icon="sparkles-outline"
                  title="Sua jornada começa em breve"
                  body="Avaliações e fotos aprovadas constroem sua linha do tempo."
                />
              </Card>
            )}

            <GoalProgressCard measurements={measurements} />

            <SectionTitle icon="trophy-outline" title="Suas conquistas" />
            {achievements.length ? (
              <AchievementList achievements={achievements} />
            ) : (
              <Card>
                <Empty
                  icon="trophy-outline"
                  title="Conquistas a caminho"
                  body="Cada avaliação, foto e treino conta. Suas conquistas aparecem conforme a jornada avança."
                />
              </Card>
            )}
          </>
        ) : (
          <Card style={{ marginTop: S.md }}>
            <Empty
              icon="sparkles-outline"
              title="Sua evolução começa aqui"
              body="Seu personal ainda não registrou avaliações ou fotos. Quando registrar, cada detalhe da sua transformação aparece nesta tela."
              action={(
                <Btn
                  label="Falar com meu personal"
                  icon="chatbubble-outline"
                  variant="orange"
                  size="sm"
                  onPress={() => nav.navigate('Messages', { targetUserId: student.coachId })}
                />
              )}
            />
          </Card>
        )}

        <PhotoViewerModal
          photo={viewerPhoto}
          studentName={student.name}
          canManage={false}
          onClose={() => setViewerPhoto(null)}
        />
      </View>
    </Screen>
  );
}

function SectionTitle({ icon, title }: { icon: keyof typeof Ionicons.glyphMap; title: string }) {
  return (
    <Row gap={7} style={st.sectionTitle}>
      <Ionicons name={icon} size={16} color={C.orange} />
      <Text style={[T.h3, { fontSize: 13.5 }]}>{title}</Text>
    </Row>
  );
}

function MetricChips<T extends string>({
  options, value, onChange,
}: {
  options: { value: T; label: string; short: string; unit: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginTop: 9 }}
      contentContainerStyle={st.metricChips}
    >
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={{
              paddingHorizontal: 11, paddingVertical: 6, borderRadius: R.pill,
              backgroundColor: selected ? C.orange : C.s2,
              borderWidth: 1,
              borderColor: selected ? C.orange : C.line2,
            }}
          >
            <Text style={{ color: selected ? '#FFFFFF' : C.mut, fontFamily: F.bodyS, fontSize: 10 }}>{option.short}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { width: '100%', maxWidth: 1120, alignSelf: 'center' },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: C.s2,
    borderWidth: 1,
    borderColor: C.line,
  },
  headerCard: { marginTop: S.md, paddingVertical: 11, paddingHorizontal: 13 },
  headerName: { fontFamily: F.disp, fontSize: 18, color: C.tx, letterSpacing: -0.2 },
  headerMeta: { fontFamily: F.body, fontSize: 11.5, color: C.mut, marginTop: 2 },
  headerCoach: { fontFamily: F.body, fontSize: 10.5, color: C.dim, marginTop: 1 },
  sectionTitle: { marginTop: S.xl, marginBottom: 9 },
  helper: { fontFamily: F.body, fontSize: 10.5, color: C.dim },
  metricChips: { flexDirection: 'row', gap: 6, paddingRight: 4 },
  chartMeta: { fontFamily: F.mono, fontSize: 9, color: C.dim },
  transformActions: { marginTop: 9, flexWrap: 'wrap' },
  compareSelects: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginTop: S.md,
  },
  compareSelect: { flex: 1, minWidth: 0 },
  compareLabel: {
    fontFamily: F.monoB,
    fontSize: 9,
    letterSpacing: 1,
    color: C.dim,
    marginBottom: 5,
  },
  swap: {
    width: 44,
    height: 44,
    borderRadius: R.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.input,
    borderWidth: 1,
    borderColor: C.line,
  },
  daysPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    marginTop: 9,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: R.pill,
    backgroundColor: C.s1,
    borderWidth: 1,
    borderColor: C.line,
  },
  daysText: { fontFamily: F.body, fontSize: 10, color: C.mut },
  stripHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: S.lg,
  },
  stripTitle: { fontFamily: F.bodyS, fontSize: 11.5, color: C.tx },
  stripHint: { fontFamily: F.mono, fontSize: 9, color: C.dim },
  photoStrip: { flexDirection: 'row', gap: 8, paddingRight: 4 },
  photoThumbWrap: { width: 86 },
  photoThumbFrame: {
    width: 86,
    height: 108,
    borderRadius: 11,
    overflow: 'hidden',
    backgroundColor: C.s2,
    borderWidth: 1,
    borderColor: C.line2,
  },
  photoThumbImage: { width: '100%', height: '100%' },
  photoThumbPose: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 20,
    height: 20,
    borderRadius: R.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(5,6,15,0.68)',
    borderWidth: 1,
    borderColor: alpha(C.tx, 0.16),
  },
  photoThumbDate: {
    fontFamily: F.bodyS,
    fontSize: 9.5,
    color: C.mut,
    marginTop: 4,
    textAlign: 'center',
  },
});
