import React from 'react';
import {
  Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoute } from '@react-navigation/native';
import { Avatar, Btn, Card, Empty, Kicker, Row, Screen, Select } from '../components/ui';
import { useApp } from '../state/appStore';
import { C, F, S, T, R, alpha } from '../theme';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { openModal, toast } from '../state/uiStore';
import { daysAgo, fmtVol, weekday } from '../domain/library';
import { ProgressMeasurement, ProgressPhoto } from '../domain/types';
import {
  MetricKey, METRICS, buildAchievements, buildTimeline, dateFull, dateLabel,
  defaultPhotoPair, formatMetric, formatNumber, formatSigned, measurementsFor,
  metricByKey, motivationFor, photosAscending, photosFor, poseMeta, seriesFor,
  summaryFor, approvalLabel, daysBetween,
} from '../domain/evolution';
import { TrendLine } from '../components/evolution/TrendLine';
import { TransformComparator } from '../components/evolution/TransformComparator';
import { PhotoViewerModal } from '../components/evolution/PhotoViewerModal';
import { AssessmentSheet, AssessmentValues } from '../components/evolution/AssessmentSheet';
import { PhotoUploadSheet, PhotoUploadValues } from '../components/evolution/PhotoUploadSheet';
import {
  AchievementList, AssessmentHistory, GoalProgressCard, MetricSummaryGrid,
  MotivationCard, TimelineList,
} from '../components/evolution/EvolutionParts';

type Tab = 'overview' | 'assessments' | 'photos' | 'compare' | 'performance';
type PerformanceMetric = 'load' | 'volume';

const TAB_DEFS: { key: Tab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'overview', label: 'Resumo', icon: 'pulse-outline' },
  { key: 'assessments', label: 'Avaliações', icon: 'clipboard-outline' },
  { key: 'photos', label: 'Fotos', icon: 'images-outline' },
  { key: 'compare', label: 'Comparar', icon: 'git-compare-outline' },
  { key: 'performance', label: 'Performance', icon: 'stats-chart-outline' },
];

export default function Progress() {
  const route = useRoute<any>();
  const isDesktop = useIsDesktop();
  const { width: screenWidth } = useWindowDimensions();

  const {
    role, students, sessions, progressMeasurements, progressPhotos, activeStudentId,
    addProgressMeasurement, addProgressPhoto, removeProgressPhoto, setProgressPhotoApproval,
  } = useApp();
  const subscriptionTier = useApp((s) => s.coach.subscriptionTier);
  const canSeeLoadHistory = subscriptionTier === 'pro' || subscriptionTier === 'premium';

  const [selectedId, setSelectedId] = React.useState(
    route.params?.studentId ?? activeStudentId ?? students[0]?.id ?? '',
  );
  const [tab, setTab] = React.useState<Tab>('overview');
  const [chartMetric, setChartMetric] = React.useState<MetricKey>('weightKg');
  const [performanceMetric, setPerformanceMetric] = React.useState<PerformanceMetric>('load');
  const [exerciseId, setExerciseId] = React.useState('');
  const [showHistory, setShowHistory] = React.useState(false);

  const [assessmentOpen, setAssessmentOpen] = React.useState(false);
  const [savingAssessment, setSavingAssessment] = React.useState(false);
  const [photoUploadOpen, setPhotoUploadOpen] = React.useState(false);
  const [savingPhoto, setSavingPhoto] = React.useState(false);
  const [viewerPhoto, setViewerPhoto] = React.useState<ProgressPhoto | null>(null);
  const [photoBusy, setPhotoBusy] = React.useState(false);

  const [compareStartId, setCompareStartId] = React.useState('');
  const [compareEndId, setCompareEndId] = React.useState('');

  React.useEffect(() => {
    if (role === 'coach' && !students.some((student) => student.id === selectedId)) {
      setSelectedId(students[0]?.id ?? '');
    }
  }, [role, selectedId, students]);

  const studentId = role === 'student' ? (activeStudentId ?? '') : selectedId;
  const student = students.find((item) => item.id === studentId);

  const measurements = React.useMemo(
    () => measurementsFor(progressMeasurements, studentId),
    [progressMeasurements, studentId],
  );
  const allPhotos = React.useMemo(
    () => photosFor(progressPhotos, studentId),
    [progressPhotos, studentId],
  );
  const photos = React.useMemo(
    () => (role === 'student'
      // O aluno só enxerga o registro oficial aprovado pelo personal.
      ? allPhotos.filter((photo) => photo.approvalStatus == null || photo.approvalStatus === 'approved')
      : allPhotos),
    [allPhotos, role],
  );
  const pendingPhotos = photos.filter((photo) => photo.approvalStatus === 'pending');
  const rejectedPhotos = photos.filter((photo) => photo.approvalStatus === 'rejected');
  const officialPhotos = React.useMemo(
    () => photos.filter((photo) => photo.approvalStatus == null || photo.approvalStatus === 'approved'),
    [photos],
  );

  const latest = measurements[measurements.length - 1];
  const previous = measurements.length > 1 ? measurements[measurements.length - 2] : undefined;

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

  const timeline = React.useMemo(
    () => buildTimeline(measurements, officialPhotos),
    [measurements, officialPhotos],
  );
  const achievements = React.useMemo(
    () => buildAchievements(measurements, officialPhotos, sessions.filter((session) => session.studentId === studentId)),
    [measurements, officialPhotos, sessions, studentId],
  );
  const motivation = React.useMemo(
    () => motivationFor(measurements, officialPhotos, sessions.filter((session) => session.studentId === studentId)),
    [measurements, officialPhotos, sessions, studentId],
  );

  const comparePair = React.useMemo(
    () => defaultPairWithSelection(officialPhotos, compareStartId, compareEndId),
    [officialPhotos, compareStartId, compareEndId],
  );

  const mine = React.useMemo(
    () => sessions
      .filter((session) => session.studentId === studentId)
      .slice()
      .sort((a, b) => a.ts - b.ts),
    [sessions, studentId],
  );
  const exerciseOptions = React.useMemo(() => Array.from(new Map(
    mine.flatMap((session) => session.logs.map((log) => [log.exId, log.exName] as const)),
  )).map(([id, name]) => ({ value: id, label: name })), [mine]);

  React.useEffect(() => {
    if (exerciseId && !exerciseOptions.some((option) => option.value === exerciseId)) setExerciseId('');
  }, [exerciseId, exerciseOptions]);

  const selectedExercise = exerciseId || exerciseOptions[0]?.value || '';
  const selectedLogs = mine.flatMap((session) => {
    const logs = session.logs.filter((log) => log.exId === selectedExercise);
    if (!logs.length) return [];
    return [{
      id: session.id,
      date: session.date,
      title: session.title,
      load: Math.max(...logs.map((log) => log.load)),
      volume: logs.reduce((sum, log) => sum + log.load * log.reps, 0),
    }];
  });
  const totalVolume = mine.reduce((sum, session) => sum + session.volume, 0);
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    return {
      date,
      count: sessions.filter((session) => session.studentId === studentId && session.date === daysAgo(6 - index)).length,
    };
  });
  const maxWeek = Math.max(1, ...week.map((entry) => entry.count));

  const chartWidth = Math.max(
    220,
    Math.min(
      isDesktop ? screenWidth - 760 : screenWidth - 64,
      760,
    ),
  );

  const saveAssessment = async (values: AssessmentValues) => {
    if (!studentId) {
      toast('Selecione um aluno antes de salvar.', 'err');
      return;
    }
    setSavingAssessment(true);
    try {
      const result = await addProgressMeasurement({ studentId, ...values });
      setAssessmentOpen(false);
      setTab('assessments');
      toast(
        result.partial
          ? 'Avaliação salva com os campos compatíveis. Aplique a migração de evolução para registrar altura, gordura e circunferências.'
          : 'Avaliação física registrada no histórico.',
        result.partial ? 'warn' : 'ok',
      );
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível registrar a avaliação.', 'err');
    } finally {
      setSavingAssessment(false);
    }
  };

  const uploadPhoto = async (values: PhotoUploadValues) => {
    if (!studentId) {
      toast('Selecione um aluno antes de enviar a foto.', 'err');
      return;
    }
    setSavingPhoto(true);
    try {
      const result = await addProgressPhoto(studentId, values.localUri, values.mimeType, {
        measuredOn: values.measuredOn,
        pose: values.pose,
        notes: values.notes,
      });
      setPhotoUploadOpen(false);
      setTab('photos');
      toast(
        result.partial
          ? 'Foto salva, mas pose e observações precisam da migração de evolução. Nenhuma imagem foi perdida.'
          : 'Foto de evolução adicionada ao histórico.',
        result.partial ? 'warn' : 'ok',
      );
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível salvar a foto.', 'err');
    } finally {
      setSavingPhoto(false);
    }
  };

  const deletePhoto = async (photo: ProgressPhoto) => {
    setPhotoBusy(true);
    try {
      await removeProgressPhoto(photo);
      setViewerPhoto(null);
      toast('Foto removida do histórico.', 'ok');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível remover a foto.', 'err');
    } finally {
      setPhotoBusy(false);
    }
  };

  const askDeletePhoto = (photo: ProgressPhoto) => {
    openModal({
      type: 'confirm',
      title: 'Excluir esta foto?',
      body: 'A imagem é removida do histórico e do armazenamento privado. Essa ação não pode ser desfeita.',
      confirmLabel: 'Excluir foto',
      danger: true,
      onConfirm: () => { void deletePhoto(photo); },
    });
  };

  const changeApproval = async (photo: ProgressPhoto, status: 'approved' | 'pending' | 'rejected') => {
    setPhotoBusy(true);
    try {
      await setProgressPhotoApproval(photo.id, status);
      setViewerPhoto((current) => current && current.id === photo.id ? { ...current, approvalStatus: status } : current);
      toast(status === 'approved' ? 'Foto aprovada e visível para o aluno.' : 'Foto recusada: continua no histórico do personal.', 'ok');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível atualizar a aprovação.', 'err');
    } finally {
      setPhotoBusy(false);
    }
  };

  const selectTab = (next: Tab) => {
    if (next === 'performance' && !canSeeLoadHistory) {
      openModal({ type: 'loadHistoryPaywall' });
      return;
    }
    setTab(next);
  };

  const renderProfileCard = () => {
    if (!student) return null;
    const weight = summaryFor(measurements, metricByKey('weightKg'));
    const fat = summaryFor(measurements, metricByKey('bodyFatPct'));
    const waist = summaryFor(measurements, metricByKey('waistCm'));
    return (
      <Card style={{ marginTop: S.md, padding: 13 }}>
        <Row gap={11}>
          {student.avatarUrl ? (
            <Image key={student.avatarUrl} source={{ uri: student.avatarUrl }} style={st.avatar} resizeMode="cover" />
          ) : (
            <Avatar name={student.name} id={student.id} size={58} />
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Row gap={6}>
              <Text style={[T.h3, { flexShrink: 1 }]} numberOfLines={1}>{student.name}</Text>
              <View style={[st.statusDot, { backgroundColor: student.status === 'ativo' ? C.green : C.dim }]} />
            </Row>
            <Text style={[T.tiny, { marginTop: 2 }]} numberOfLines={1}>
              {student.goal || 'Objetivo não informado'} · aluno desde {dateLabel(student.since)}
            </Text>
            <Row gap={12} style={{ marginTop: 10, flexWrap: 'wrap' }}>
              <MiniStat label="Peso" value={weight ? formatMetric(weight.current, 'kg') : '—'} />
              <MiniStat label="Gordura" value={fat ? formatMetric(fat.current, '%') : '—'} />
              <MiniStat label="Cintura" value={waist ? formatMetric(waist.current, 'cm') : '—'} />
            </Row>
          </View>
        </Row>

        {role !== 'student' && (
          <Row
            gap={8}
            style={{
              marginTop: 13,
              flexWrap: 'wrap',
              justifyContent: 'center',
            }}
          >
            <Btn
              label="Nova avaliação"
              icon="add"
              variant="orange"
              size="sm"
              onPress={() => setAssessmentOpen(true)}
              style={{ flexGrow: 0, justifyContent: 'center' }}
            />
            <Btn
              label="Adicionar foto"
              icon="camera-outline"
              variant="secondary"
              size="sm"
              onPress={() => setPhotoUploadOpen(true)}
              style={{ flexGrow: 0, justifyContent: 'center' }}
            />
          </Row>
        )}
      </Card>
    );
  };

  const renderTabs = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[st.tabRow, { minWidth: '100%' }]}
      style={{ marginTop: S.md }}
    >
      {TAB_DEFS.map((item) => {
        const locked = item.key === 'performance' && !canSeeLoadHistory;
        const selected = tab === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => selectTab(item.key)}
            accessibilityRole="button"
            accessibilityLabel={locked ? `${item.label}, exclusivo do Pro` : item.label}
            accessibilityState={{ selected }}
            style={[st.tab, selected && st.tabActive]}
          >
            <Ionicons
              name={locked ? 'lock-closed' : item.icon}
              size={14}
              color={selected ? '#FFFFFF' : locked ? C.brand : C.mut}
            />
            <Text style={[st.tabLabel, selected && { color: '#FFFFFF' }]} numberOfLines={1}>{item.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  const overview = () => (
    <>
      <MotivationCard title={motivation.title} body={motivation.body} />

      {availableMetrics.length ? (
        <>
          <SectionTitle icon="analytics-outline" title="Resumo corporal" />
          <MetricChips
            options={availableMetrics.map((metric) => ({ value: metric.key, label: metric.label, short: metric.short, unit: metric.unit }))}
            value={chartMetric}
            onChange={setChartMetric}
          />
          <Card style={{ marginTop: 9, padding: 12 }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={{ fontFamily: F.bodyS, fontSize: 11.5, color: C.tx }}>
                {chartMetricDef?.label ?? 'Evolução'}
              </Text>
              <Text style={st.chartHint}>histórico de avaliações</Text>
            </Row>
            <TrendLine points={chartPoints} unit={chartMetricDef?.unit ?? ''} width={chartWidth} />
          </Card>
          <MetricSummaryGrid measurements={measurements} />
          <GoalProgressCard measurements={measurements} />
          <Row gap={8} style={{ marginTop: S.md, flexWrap: 'wrap' }}>
            {role !== 'student' && (
              <Btn
                label="Nova avaliação"
                icon="add"
                size="sm"
                variant="secondary"
                onPress={() => setAssessmentOpen(true)}
                style={{ justifyContent: 'center' }}
              />
            )}
            {officialPhotos.length >= 2 && (
              <Btn label="Comparar transformação" icon="git-compare-outline" size="sm" variant="quiet" onPress={() => setTab('compare')} />
            )}
          </Row>
        </>
      ) : (
        <Card style={{ marginTop: S.md }}>
          <Empty
            icon="body-outline"
            title="A evolução começa com o primeiro registro"
            body="Registre a primeira avaliação física para acompanhar peso, gordura, circunferências e a transformação visual."
            action={role !== 'student'
              ? <Btn label="Registrar avaliação" icon="add" variant="orange" size="sm" onPress={() => setAssessmentOpen(true)} />
              : undefined}
          />
        </Card>
      )}

      <SectionTitle icon="time-outline" title="Linha do tempo" />
      {timeline.length ? (
        <Card style={{ marginTop: 0, paddingHorizontal: 13, paddingVertical: 4 }}>
          <TimelineList
            entries={timeline}
            onOpenPhoto={setViewerPhoto}
            onOpenAssessment={() => setTab('assessments')}
          />
        </Card>
      ) : (
        <Card><Empty icon="time-outline" title="Nenhum registro ainda" body="Avaliações e fotos aprovadas aparecem aqui em ordem cronológica." /></Card>
      )}

      <SectionTitle icon="trophy-outline" title="Conquistas" />
      {achievements.length
        ? <AchievementList achievements={achievements} />
        : <Card><Empty icon="trophy-outline" title="Conquistas a caminho" body="Elas nascem dos registros reais de treino e evolução." /></Card>}
    </>
  );

  const assessments = () => (
    <>
      <Row style={{ justifyContent: 'space-between', marginTop: S.lg, marginBottom: 4, flexWrap: 'wrap', gap: 8 }}>
        <Row gap={7}>
          <Ionicons name="clipboard-outline" size={17} color={C.orange} />
          <Text style={[T.h3, { fontSize: 13.5 }]}>Histórico de avaliações</Text>
        </Row>
        {role !== 'student' && (
          <Btn label="Nova avaliação" icon="add" size="sm" variant="orange" onPress={() => setAssessmentOpen(true)} />
        )}
      </Row>

      {latest && (
        <Text style={[st.helper, { marginTop: 2 }]}>
          {measurements.length} {measurements.length === 1 ? 'registro' : 'registros'} · mais recente em {dateLabel(latest.measuredOn)}
          {' '}· registros antigos nunca são sobrescritos.
        </Text>
      )}

      {measurements.length ? (
        <>
          <MetricSummaryGrid measurements={measurements} />
          <AssessmentHistory measurements={measurements} />
        </>
      ) : (
        <Card style={{ marginTop: S.md }}>
          <Empty
            icon="clipboard-outline"
            title="Nenhuma avaliação registrada"
            body="A primeira avaliação cria a base de comparação para peso, composição e circunferências."
            action={role !== 'student'
              ? <Btn label="Registrar primeira avaliação" icon="add" variant="orange" size="sm" onPress={() => setAssessmentOpen(true)} />
              : undefined}
          />
        </Card>
      )}
    </>
  );

  const photoGridColumns = screenWidth >= 1100 ? 4 : screenWidth >= 720 ? 3 : 2;
  const photoGridBasis = `${100 / photoGridColumns - 2}%` as `${number}%`;

  const photosTab = () => (
    <>
      <Row style={{ justifyContent: 'space-between', marginTop: S.lg, marginBottom: 4, flexWrap: 'wrap', gap: 8 }}>
        <Row gap={7}>
          <Ionicons name="images-outline" size={17} color={C.orange} />
          <Text style={[T.h3, { fontSize: 13.5 }]}>Fotos de evolução</Text>
        </Row>
        {role !== 'student' && (
          <Btn label="Adicionar foto" icon="camera-outline" size="sm" variant="orange" onPress={() => setPhotoUploadOpen(true)} />
        )}
      </Row>

      {pendingPhotos.length > 0 && (
        <View style={st.pendingBanner}>
          <Ionicons name="time-outline" size={15} color={C.amber} />
          <Text style={st.pendingText}>
            {pendingPhotos.length} {pendingPhotos.length === 1 ? 'foto aguarda' : 'fotos aguardam'} aprovação.
            Só as aprovadas aparecem para o aluno como registro oficial.
          </Text>
        </View>
      )}

      {rejectedPhotos.length > 0 && (
        <View style={[st.pendingBanner, { borderColor: alpha(C.danger, 0.3), backgroundColor: alpha(C.danger, 0.08) }]}>
          <Ionicons name="close-circle-outline" size={15} color={C.danger} />
          <Text style={[st.pendingText, { color: C.danger }]}>
            {rejectedPhotos.length} {rejectedPhotos.length === 1 ? 'foto recusada' : 'fotos recusadas'}.
            Elas permanecem privadas no seu histórico e podem ser aprovadas novamente.
          </Text>
        </View>
      )}

      {photos.length ? (
        <View style={[st.photoGrid, { marginTop: S.md }]}>
          {photos.map((photo) => {
            const meta = poseMeta(photo.pose);
            const pending = photo.approvalStatus === 'pending';
            const rejected = photo.approvalStatus === 'rejected';
            return (
              <Pressable
                key={photo.id}
                onPress={() => setViewerPhoto(photo)}
                accessibilityRole="button"
                accessibilityLabel={`Abrir foto de ${dateFull(photo.measuredOn)}, ${meta.label}`}
                style={({ pressed }) => ({ flexBasis: photoGridBasis, flexGrow: 1, minWidth: 130, opacity: pressed ? 0.85 : 1 })}
              >
                <View style={st.photoFrame}>
                  <Image source={{ uri: photo.imageUrl }} resizeMode="cover" style={st.photoImage} />
                  <View style={st.photoPose}>
                    <Ionicons name={meta.icon} size={11} color={C.tx} />
                    <Text style={st.photoPoseText}>{meta.label}</Text>
                  </View>
                  {pending && (
                    <View style={[st.photoStatus, { backgroundColor: alpha(C.amber, 0.9) }]}>
                      <Ionicons name="time-outline" size={11} color={C.bg} />
                      <Text style={[st.photoStatusText, { color: C.bg }]}>PENDENTE</Text>
                    </View>
                  )}
                  {rejected && (
                    <View style={[st.photoStatus, { backgroundColor: alpha(C.danger, 0.9) }]}>
                      <Ionicons name="close-outline" size={11} color={C.bg} />
                      <Text style={[st.photoStatusText, { color: C.bg }]}>RECUSADA</Text>
                    </View>
                  )}
                </View>
                <Text style={st.photoDate} numberOfLines={1}>{dateLabel(photo.measuredOn)}</Text>
                <Text style={st.photoMeta} numberOfLines={1}>
                  {pending ? 'Aguardando aprovação' : approvalLabel(photo)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Card style={{ marginTop: S.md }}>
          <Empty
            icon="camera-outline"
            title="Nenhuma foto registrada"
            body="As fotos são privadas e servem para comparar a transformação ao longo do acompanhamento."
            action={role !== 'student'
              ? <Btn label="Adicionar primeira foto" icon="camera-outline" variant="orange" size="sm" onPress={() => setPhotoUploadOpen(true)} style={{ alignSelf: 'center' }} />
              : undefined}
          />
        </Card>
      )}
    </>
  );

  const compare = () => {
    if (officialPhotos.length < 2) {
      return (
        <Card style={{ marginTop: S.lg }}>
          <Empty
            icon="git-compare-outline"
            title="Compare a transformação"
            body="Adicione pelo menos duas fotos aprovadas para comparar o antes e o depois com o divisor arrastável."
            action={role !== 'student'
              ? <Btn label="Adicionar foto" icon="camera-outline" variant="orange" size="sm" onPress={() => setPhotoUploadOpen(true)} />
              : undefined}
          />
        </Card>
      );
    }

    const start = comparePair.start;
    const end = comparePair.end;
    const options = photosAscending(officialPhotos).map((photo) => ({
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
        <Row style={{ justifyContent: 'space-between', marginTop: S.lg, marginBottom: 4, flexWrap: 'wrap', gap: 8 }}>
          <Row gap={7}>
            <Ionicons name="git-compare-outline" size={17} color={C.orange} />
            <Text style={[T.h3, { fontSize: 13.5 }]}>Comparar transformação</Text>
          </Row>
          <Text style={st.chartHint}>arraste o divisor</Text>
        </Row>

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
            <Row gap={8} style={{ marginTop: S.md, flexWrap: 'wrap' }}>
              <InfoPill
                icon="calendar-outline"
                label={`${daysBetween(start.measuredOn, end.measuredOn)} dias entre as fotos`}
              />
              <InfoPill icon={poseMeta(start.pose).icon} label={`Antes: ${poseMeta(start.pose).label}`} />
              <InfoPill icon={poseMeta(end.pose).icon} label={`Depois: ${poseMeta(end.pose).label}`} />
            </Row>
            <Row gap={8} style={{ marginTop: 10, flexWrap: 'wrap' }}>
              <Btn label="Ver foto anterior" size="sm" variant="quiet" icon="expand-outline" onPress={() => setViewerPhoto(start)} />
              <Btn label="Ver foto atual" size="sm" variant="quiet" icon="expand-outline" onPress={() => setViewerPhoto(end)} />
            </Row>
          </>
        ) : null}
      </>
    );
  };

  const performance = () => (
    <>
      <SectionTitle icon="bar-chart-outline" title="Performance nos treinos" />
      <Row gap={9} style={{ flexWrap: 'wrap' }}>
        <SummaryCard label="Sessões" value={String(mine.length)} icon="barbell-outline" />
        <SummaryCard label="Volume total" value={`${fmtVol(totalVolume)} kg`} icon="trending-up-outline" />
      </Row>

      <Card style={{ marginTop: 9 }}>
        <Text style={T.h3}>Frequência · últimos 7 dias</Text>
        <Row gap={6} style={{ height: 122, alignItems: 'flex-end', marginTop: 15 }}>
          {week.map(({ date, count }, index) => (
            <View key={date.toISOString()} style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
              <Text style={[T.mono, { fontSize: 9, color: C.mut }]}>{count || ''}</Text>
              <View style={{
                width: '100%', maxWidth: 34, minHeight: 4, height: `${Math.max(4, (count / maxWeek) * 100)}%`,
                borderRadius: 6, backgroundColor: count ? C.orange : C.s3,
              }} />
              <Text style={[T.label, { fontSize: 8, color: index === 6 ? C.orange : C.dim }]}>{weekday(date)}</Text>
            </View>
          ))}
        </Row>
      </Card>

      {exerciseOptions.length > 0 ? (
        <Card style={{ marginTop: 9 }}>
          <Text style={T.h3}>Progressão por exercício</Text>
          <View style={{ marginTop: 10 }}>
            <Select value={selectedExercise} onChange={setExerciseId} options={exerciseOptions} placeholder="Selecione um exercício" />
          </View>
          <MetricChips
            options={[
              { value: 'load' as const, label: 'Carga', short: 'Carga', unit: 'kg' },
              { value: 'volume' as const, label: 'Volume', short: 'Volume', unit: 'kg' },
            ]}
            value={performanceMetric}
            onChange={setPerformanceMetric}
          />
          <TrendLine
            points={selectedLogs.map((entry) => ({ value: entry[performanceMetric], label: dateLabel(entry.date) }))}
            unit="kg"
            width={chartWidth}
          />
        </Card>
      ) : (
        <Card style={{ marginTop: 9 }}>
          <Empty icon="barbell-outline" title="Ainda sem dados de carga" body="A progressão dos exercícios aparecerá quando houver sessões registradas." />
        </Card>
      )}

      <Btn
        label={showHistory ? 'Ocultar histórico de treinos' : 'Ver histórico completo de treinos'}
        icon={showHistory ? 'chevron-up' : 'calendar-outline'}
        variant="secondary"
        size="sm"
        onPress={() => setShowHistory((value) => !value)}
        style={{ marginTop: S.md }}
      />
      {showHistory && (
        <Card style={{ marginTop: S.md }}>
          <Text style={T.h3}>Histórico de treinos</Text>
          {mine.length ? mine.slice().reverse().map((session) => (
            <Row key={session.id} style={{ justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={[T.body, { fontSize: 12 }]} numberOfLines={1}>{session.title}</Text>
                <Text style={T.tiny}>{dateLabel(session.date)}</Text>
              </View>
              <Text style={[T.monoB, { fontSize: 11 }]}>{fmtVol(session.volume)} kg</Text>
            </Row>
          )) : <Text style={[T.small, { marginTop: 10 }]}>Nenhuma sessão registrada.</Text>}
        </Card>
      )}
    </>
  );

  const content = tab === 'overview' ? overview()
    : tab === 'assessments' ? assessments()
      : tab === 'photos' ? photosTab()
        : tab === 'compare' ? compare()
          : performance();

  return (
    <Screen>
      <Kicker>evolução e transformação corporal</Kicker>

      {role === 'coach' && students.length > 0 && (
        <View style={{ marginTop: S.md }}>
          <Select
            value={selectedId}
            onChange={(value) => {
              setSelectedId(value);
              setExerciseId('');
              setShowHistory(false);
              setCompareStartId('');
              setCompareEndId('');
            }}
            options={students.map((item) => ({ value: item.id, label: item.name }))}
            placeholder="Selecione um aluno"
          />
        </View>
      )}

      {student ? (
        isDesktop && role === 'coach' ? (
          <View style={st.desktop}>
            <View style={st.sidebar}>
              {renderProfileCard()}
              {!!latest && (
                <Card style={{ marginTop: S.md, padding: 13 }}>
                  <Row gap={7} style={{ marginBottom: 6 }}>
                    <Ionicons name="git-compare-outline" size={15} color={C.orange} />
                    <Text style={[T.h3, { fontSize: 13 }]}>Última avaliação</Text>
                  </Row>
                  <Text style={st.sidebarDate}>{dateLabel(latest.measuredOn)}</Text>
                  <LatestStats latest={latest} previous={previous} />
                </Card>
              )}
            </View>
            <View style={st.main}>
              {renderTabs()}
              {content}
            </View>
          </View>
        ) : (
          <>
            {renderProfileCard()}
            {renderTabs()}
            {content}
          </>
        )
      ) : (
        <Card style={{ marginTop: S.lg }}>
          <Empty icon="people-outline" title="Nenhum aluno disponível" body="Adicione ou vincule um aluno para acompanhar a evolução." />
        </Card>
      )}

      <AssessmentSheet
        visible={assessmentOpen}
        studentName={student?.name}
        saving={savingAssessment}
        onClose={() => { if (!savingAssessment) setAssessmentOpen(false); }}
        onSubmit={(values) => { void saveAssessment(values); }}
      />
      <PhotoUploadSheet
        visible={photoUploadOpen}
        studentName={student?.name}
        saving={savingPhoto}
        onClose={() => { if (!savingPhoto) setPhotoUploadOpen(false); }}
        onSubmit={(values) => { void uploadPhoto(values); }}
      />
      <PhotoViewerModal
        photo={viewerPhoto}
        studentName={student?.name}
        canManage={role === 'coach'}
        busy={photoBusy}
        onClose={() => { if (!photoBusy) setViewerPhoto(null); }}
        onDelete={askDeletePhoto}
        onApproval={(photo, status) => { void changeApproval(photo, status); }}
      />
    </Screen>
  );
}

/* -------------------------------------------------------------------------- */

/** Evita repetir o default quando um dos selects ainda não foi tocado. */
function defaultPairWithSelection(photos: ProgressPhoto[], startId: string, endId: string) {
  const fallback = defaultPhotoPair(photos);
  const start = photos.find((photo) => photo.id === startId) ?? fallback.start;
  const end = photos.find((photo) => photo.id === endId) ?? fallback.end;
  return { start, end };
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={st.miniLabel}>{label}</Text>
      <Text style={st.miniValue}>{value}</Text>
    </View>
  );
}

function LatestStats({ latest, previous }: { latest: ProgressMeasurement; previous?: ProgressMeasurement }) {
  const metrics = METRICS.filter((metric) => latest[metric.key] != null).slice(0, 4);
  if (!metrics.length) return <Text style={st.sidebarEmpty}>Sem medidas preenchidas.</Text>;
  return (
    <View style={{ gap: 8, marginTop: 4 }}>
      {metrics.map((metric) => {
        const current = latest[metric.key] as number;
        const before = previous?.[metric.key];
        return (
          <Row key={metric.key} style={{ justifyContent: 'space-between' }}>
            <Text style={st.miniLabel}>{metric.short}</Text>
            <Row gap={6}>
              <Text style={st.miniValue}>{formatNumber(current, 1)} {metric.unit}</Text>
              {typeof before === 'number' && before !== current && (
                <Text style={{
                  fontFamily: F.mono,
                  fontSize: 9,
                  color: metric.positiveTrend === 'down'
                    ? (current < before ? C.green : C.danger)
                    : C.mut,
                }}>
                  {formatSigned(current - before, metric.unit)}
                </Text>
              )}
            </Row>
          </Row>
        );
      })}
    </View>
  );
}

function InfoPill({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View style={st.infoPill}>
      <Ionicons name={icon} size={12} color={C.mut} />
      <Text style={st.infoPillText}>{label}</Text>
    </View>
  );
}

function SectionTitle({ icon, title, compact = false }: { icon: keyof typeof Ionicons.glyphMap; title: string; compact?: boolean }) {
  return (
    <Row gap={7} style={{ marginTop: compact ? S.md : S.xl, marginBottom: compact ? 7 : 9 }}>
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

function SummaryCard({ label, value, icon }: { label: string; value: string; icon: keyof typeof Ionicons.glyphMap }) {
  return (
    <Card style={{ flex: 1, minWidth: 150, padding: 12 }}>
      <Row gap={7}>
        <Ionicons name={icon} size={15} color={C.orange} />
        <Text style={[T.tiny, { flex: 1, color: C.tx }]}>{label}</Text>
      </Row>
      <Text style={{ fontFamily: F.dispX, fontSize: 19, marginTop: 7, color: C.tx }}>{value}</Text>
    </Card>
  );
}

const st = StyleSheet.create({
  desktop: { flexDirection: 'row', alignItems: 'flex-start', gap: S.lg, marginTop: 2 },
  sidebar: { width: 320, flexShrink: 0 },
  main: { flex: 1, minWidth: 0 },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 17,
    backgroundColor: C.s2,
    borderWidth: 1,
    borderColor: C.line,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  miniLabel: {
    fontFamily: F.monoB,
    fontSize: 8,
    letterSpacing: 0.7,
    color: C.dim,
    textTransform: 'uppercase',
  },
  miniValue: { fontFamily: F.bodyS, fontSize: 11.5, color: C.tx, marginTop: 1 },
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
    minWidth: 84,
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
  chartHint: { fontFamily: F.body, fontSize: 9.5, color: C.dim },
  helper: { fontFamily: F.body, fontSize: 10.5, lineHeight: 15, color: C.dim },
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    padding: 10,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: alpha(C.amber, 0.3),
    backgroundColor: alpha(C.amber, 0.08),
    marginTop: S.md,
  },
  pendingText: { flex: 1, fontFamily: F.body, fontSize: 10.5, lineHeight: 15, color: C.amber },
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
  photoStatus: {
    position: 'absolute',
    top: 7,
    right: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: R.pill,
  },
  photoStatusText: { fontFamily: F.monoB, fontSize: 7.5, letterSpacing: 0.4 },
  photoDate: { fontFamily: F.bodyS, fontSize: 11, color: C.tx, marginTop: 5, textAlign: 'center' },
  photoMeta: { fontFamily: F.body, fontSize: 9.5, color: C.dim, textAlign: 'center', marginTop: 1 },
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
  infoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: R.pill,
    backgroundColor: C.s1,
    borderWidth: 1,
    borderColor: C.line,
  },
  infoPillText: { fontFamily: F.body, fontSize: 10, color: C.mut },
  sidebarDate: { fontFamily: F.mono, fontSize: 10, color: C.dim, marginBottom: 4 },
  sidebarEmpty: { fontFamily: F.body, fontSize: 10.5, color: C.dim, marginTop: 6 },
});
