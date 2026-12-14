import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Avatar, Btn, Card, Empty, Kicker, Row, Screen, Select } from '../../components/ui';
import { useApp } from '../../state/appStore';
import { C, F, S, T, R, alpha } from '../../theme';
import { ProgressPhoto } from '../../domain/types';
import {
  MetricKey, METRICS, buildAchievements, buildTimeline, dateLabel, daysBetween,
  defaultPhotoPair, formatMetric, measurementsFor, metricByKey, motivationFor,
  photosAscending, photosFor, poseMeta, seriesFor, summaryFor,
} from '../../domain/evolution';
import { TrendLine } from '../../components/evolution/TrendLine';
import { TransformComparator } from '../../components/evolution/TransformComparator';
import { PhotoViewerModal } from '../../components/evolution/PhotoViewerModal';
import {
  AchievementList, GoalProgressCard, MetricSummaryGrid, MotivationCard, TimelineList,
} from '../../components/evolution/EvolutionParts';

type Tab = 'journey' | 'photos' | 'compare' | 'achievements';

const TABS: { key: Tab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'journey', label: 'Jornada', icon: 'pulse-outline' },
  { key: 'photos', label: 'Fotos', icon: 'images-outline' },
  { key: 'compare', label: 'Comparar', icon: 'git-compare-outline' },
  { key: 'achievements', label: 'Conquistas', icon: 'trophy-outline' },
];

export default function MyEvolution() {
  const nav = useNavigation<any>();
  const { width: screenWidth } = useWindowDimensions();
  const { students, activeStudentId, sessions, progressMeasurements, progressPhotos, coach } = useApp();

  const student = students.find((item) => item.id === activeStudentId) ?? students[0];
  const studentId = student?.id ?? '';

  const [tab, setTab] = React.useState<Tab>('journey');
  const [chartMetric, setChartMetric] = React.useState<MetricKey>('weightKg');
  const [viewerPhoto, setViewerPhoto] = React.useState<ProgressPhoto | null>(null);
  const [compareStartId, setCompareStartId] = React.useState('');
  const [compareEndId, setCompareEndId] = React.useState('');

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

  const weight = summaryFor(measurements, metricByKey('weightKg'));
  const fat = summaryFor(measurements, metricByKey('bodyFatPct'));
  const waist = summaryFor(measurements, metricByKey('waistCm'));
  const comparePair = React.useMemo(() => ({
    start: photos.find((photo) => photo.id === compareStartId) ?? defaultPhotoPair(photos).start,
    end: photos.find((photo) => photo.id === compareEndId) ?? defaultPhotoPair(photos).end,
  }), [photos, compareStartId, compareEndId]);

  const chartWidth = Math.max(220, Math.min(screenWidth - 68, 720));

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

  const renderTabs = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[st.tabRow, { minWidth: '100%' }]}
      style={{ marginTop: S.md }}
    >
      {TABS.map((item) => {
        const selected = tab === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => setTab(item.key)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[st.tab, selected && st.tabActive]}
          >
            <Ionicons name={item.icon} size={14} color={selected ? '#FFFFFF' : C.mut} />
            <Text style={[st.tabLabel, selected && { color: '#FFFFFF' }]} numberOfLines={1}>{item.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  const journey = () => (
    <>
      <MotivationCard title={motivation.title} body={motivation.body} />

      <Row gap={9} style={{ marginTop: S.md, flexWrap: 'wrap' }}>
        <JourneyStat
          label="Peso atual"
          value={weight ? formatMetric(weight.current, 'kg') : '—'}
          hint={weight ? `desde ${dateLabel(weight.firstDate)}` : 'sem registro'}
          icon="body-outline"
        />
        <JourneyStat
          label="Gordura"
          value={fat ? formatMetric(fat.current, '%') : '—'}
          hint={fat ? `desde ${dateLabel(fat.firstDate)}` : 'sem registro'}
          icon="flame-outline"
        />
        <JourneyStat
          label="Cintura"
          value={waist ? formatMetric(waist.current, 'cm') : '—'}
          hint={waist ? `desde ${dateLabel(waist.firstDate)}` : 'sem registro'}
          icon="resize-outline"
        />
        <JourneyStat
          label="Fotos"
          value={String(photos.length)}
          hint={photos.length ? 'registros visuais' : 'nenhuma ainda'}
          icon="images-outline"
        />
      </Row>

      {availableMetrics.length ? (
        <>
          <SectionTitle icon="analytics-outline" title="Sua evolução em números" />
          <MetricChips
            options={availableMetrics.map((metric) => ({ value: metric.key, label: metric.label, short: metric.short, unit: metric.unit }))}
            value={chartMetric}
            onChange={setChartMetric}
          />
          <Card style={{ marginTop: 9, padding: 12 }}>
            <Text style={[T.body, { fontFamily: F.bodyS, fontSize: 11.5, marginBottom: 8 }]}>
              {chartMetricDef?.label ?? 'Evolução'}
            </Text>
            <TrendLine points={chartPoints} unit={chartMetricDef?.unit ?? ''} width={chartWidth} />
          </Card>
          <MetricSummaryGrid measurements={measurements} />
          <GoalProgressCard measurements={measurements} />
        </>
      ) : null}

      <SectionTitle icon="time-outline" title="Sua linha do tempo" />
      {timeline.length ? (
        <Card style={{ marginTop: 0, paddingHorizontal: 13, paddingVertical: 4 }}>
          <TimelineList entries={timeline} onOpenPhoto={setViewerPhoto} />
        </Card>
      ) : (
        <Card>
          <Empty
            icon="sparkles-outline"
            title="Sua jornada começa em breve"
            body="Quando seu personal registrar a primeira avaliação e as fotos, sua evolução aparece aqui."
          />
        </Card>
      )}
    </>
  );

  const photosTab = () => {
    const columns = screenWidth >= 1100 ? 4 : screenWidth >= 720 ? 3 : 2;
    return (
      <>
        <SectionTitle icon="images-outline" title="Suas fotos" />
        {photos.length ? (
          <>
            <Text style={st.helper}>Fotos aprovadas pelo seu personal. Toque para ampliar.</Text>
            <View style={[st.photoGrid, { marginTop: S.md }]}>
              {photos.map((photo) => {
                const meta = poseMeta(photo.pose);
                return (
                  <Pressable
                    key={photo.id}
                    onPress={() => setViewerPhoto(photo)}
                    accessibilityRole="button"
                    accessibilityLabel={`Abrir foto de ${dateLabel(photo.measuredOn)}, ${meta.label}`}
                    style={({ pressed }) => [{ flexBasis: `${100 / columns - 2}%`, flexGrow: 1, minWidth: 130 }, pressed && { opacity: 0.85 }]}
                  >
                    <View style={st.photoFrame}>
                      <Image source={{ uri: photo.imageUrl }} resizeMode="cover" style={st.photoImage} />
                      <View style={st.photoPose}>
                        <Ionicons name={meta.icon} size={11} color={C.tx} />
                        <Text style={st.photoPoseText}>{meta.label}</Text>
                      </View>
                    </View>
                    <Text style={st.photoDate}>{dateLabel(photo.measuredOn)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : (
          <Card style={{ marginTop: S.md }}>
            <Empty
              icon="camera-outline"
              title="Nenhuma foto aprovada ainda"
              body="Seu personal registra e aprova as fotos de evolução. Elas aparecem aqui assim que estiverem prontas."
            />
          </Card>
        )}
      </>
    );
  };

  const compare = () => {
    if (photos.length < 2) {
      return (
        <Card style={{ marginTop: S.lg }}>
          <Empty
            icon="git-compare-outline"
            title="Sua transformação em duas fotos"
            body="Assim que houver pelo menos duas fotos aprovadas, você poderá comparar o antes e o depois arrastando o divisor."
          />
        </Card>
      );
    }
    const start = comparePair.start;
    const end = comparePair.end;
    const options = photosAscending(photos).map((photo) => ({
      value: photo.id,
      label: `${dateLabel(photo.measuredOn)} · ${poseMeta(photo.pose).label}`,
    }));

    const pickStart = (id: string) => {
      if (end?.id === id && start?.id) setCompareEndId(start.id);
      setCompareStartId(id);
    };
    const pickEnd = (id: string) => {
      if (start?.id === id && end?.id) setCompareStartId(end.id);
      setCompareEndId(id);
    };

    return (
      <>
        <SectionTitle icon="git-compare-outline" title="Antes e depois" />
        <View style={st.compareSelects}>
          <View style={st.compareSelect}>
            <Text style={st.compareLabel}>ANTES</Text>
            <Select value={start?.id ?? ''} options={options} onChange={pickStart} placeholder="Escolher foto" />
          </View>
          <Pressable
            onPress={() => {
              if (!start || !end) return;
              setCompareStartId(end.id);
              setCompareEndId(start.id);
            }}
            accessibilityRole="button"
            accessibilityLabel="Inverter fotos do comparador"
            style={({ pressed }) => [st.swap, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="swap-horizontal" size={18} color={C.tx} />
          </Pressable>
          <View style={st.compareSelect}>
            <Text style={st.compareLabel}>DEPOIS</Text>
            <Select value={end?.id ?? ''} options={options} onChange={pickEnd} placeholder="Escolher foto" />
          </View>
        </View>

        {start && end ? (
          <>
            <View style={{ marginTop: S.md }}>
              <TransformComparator start={start} end={end} />
            </View>
            <View style={st.daysPill}>
              <Ionicons name="calendar-outline" size={12} color={C.mut} />
              <Text style={st.daysText}>{daysBetween(start.measuredOn, end.measuredOn)} dias de transformação</Text>
            </View>
          </>
        ) : null}
      </>
    );
  };

  const achievementsTab = () => (
    <>
      <SectionTitle icon="trophy-outline" title="Suas conquistas" />
      {achievements.length ? (
        <AchievementList achievements={achievements} />
      ) : (
        <Card style={{ marginTop: S.md }}>
          <Empty
            icon="trophy-outline"
            title="Conquistas a caminho"
            body="Cada avaliação, foto e treino conta. Suas conquistas aparecem conforme a jornada avança."
          />
        </Card>
      )}
      <MotivationCard title={motivation.title} body={motivation.body} />
    </>
  );

  return (
    <Screen>
      <Kicker>sua transformação</Kicker>

      <Card style={{ marginTop: S.md, padding: 14 }}>
        <Row gap={12}>
          {student.avatarUrl ? (
            <Image source={{ uri: student.avatarUrl }} resizeMode="cover" style={st.avatar} />
          ) : (
            <Avatar name={student.name} id={student.id} size={56} />
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.h2, { fontSize: 18 }]} numberOfLines={1}>{student.name}</Text>
            <Text style={[T.tiny, { marginTop: 2 }]} numberOfLines={1}>
              {student.goal || 'Sua evolução'} · com {coach?.brandName || coach?.name || 'seu personal'} desde {dateLabel(student.since)}
            </Text>
          </View>
        </Row>
      </Card>

      {hasRecords ? (
        <>
          {renderTabs()}
          {tab === 'journey' ? journey()
            : tab === 'photos' ? photosTab()
              : tab === 'compare' ? compare()
                : achievementsTab()}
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
    </Screen>
  );
}

function JourneyStat({ label, value, hint, icon }: {
  label: string; value: string; hint: string; icon: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={st.stat}>
      <Row gap={6}>
        <Ionicons name={icon} size={13} color={C.orange} />
        <Text style={st.statLabel}>{label}</Text>
      </Row>
      <Text style={st.statValue} numberOfLines={1}>{value}</Text>
      <Text style={st.statHint} numberOfLines={1}>{hint}</Text>
    </View>
  );
}

function SectionTitle({ icon, title }: { icon: keyof typeof Ionicons.glyphMap; title: string }) {
  return (
    <Row gap={7} style={{ marginTop: S.xl, marginBottom: 9 }}>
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
    <Row gap={5} style={{ marginTop: 9, flexWrap: 'wrap' }}>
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
    </Row>
  );
}

const st = StyleSheet.create({
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 17,
    backgroundColor: C.s2,
    borderWidth: 1,
    borderColor: C.line,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 5,
    padding: 4,
    borderRadius: 14,
    backgroundColor: C.s1,
    borderWidth: 1,
    borderColor: C.line,
  },
  tab: {
    minHeight: 38,
    minWidth: 80,
    flexGrow: 1,
    paddingHorizontal: 10,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabActive: { backgroundColor: C.orange },
  tabLabel: { color: C.mut, fontFamily: F.bodyS, fontSize: 10.5 },
  stat: {
    flex: 1,
    minWidth: 132,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.s1,
    padding: 11,
  },
  statLabel: {
    fontFamily: F.monoB,
    fontSize: 8.5,
    letterSpacing: 0.7,
    color: C.dim,
    textTransform: 'uppercase',
  },
  statValue: { fontFamily: F.dispX, fontSize: 22, color: C.tx, marginTop: 5 },
  statHint: { fontFamily: F.body, fontSize: 9.5, color: C.dim, marginTop: 2 },
  helper: { fontFamily: F.body, fontSize: 10.5, color: C.dim },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoFrame: {
    width: '100%',
    aspectRatio: 0.8,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: C.s2,
    borderWidth: 1,
    borderColor: C.line2,
  },
  photoImage: { width: '100%', height: '100%' },
  photoPose: {
    position: 'absolute',
    top: 7,
    left: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: R.pill,
    backgroundColor: 'rgba(5,6,15,0.72)',
    borderWidth: 1,
    borderColor: alpha(C.tx, 0.18),
  },
  photoPoseText: { fontFamily: F.bodyS, fontSize: 9, color: C.tx },
  photoDate: { fontFamily: F.bodyS, fontSize: 11, color: C.tx, marginTop: 5, textAlign: 'center' },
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
    marginTop: S.md,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: R.pill,
    backgroundColor: C.s1,
    borderWidth: 1,
    borderColor: C.line,
  },
  daysText: { fontFamily: F.body, fontSize: 10, color: C.mut },
});
