import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, F, R, S, T, alpha } from '../../theme';
import { ProgressMeasurement, ProgressPhoto } from '../../domain/types';
import {
  Achievement, MetricSummary, TimelineEntry,
  dateLabel, formatMetric, formatNumber, formatSigned, metricByKey, summariesFor, summaryFor,
} from '../../domain/evolution';
import { LinearGradient } from '../LinearGradient';
import { Card, Meter, Row } from '../ui';
import { RightAlignedCoverImage } from '../RightAlignedCoverImage';

/* -------------------------------------------------------------------------- */
/* Motivação                                                                     */
/* -------------------------------------------------------------------------- */

export function MotivationCard({ title, body }: { title: string; body: string }) {
  return (
    <LinearGradient
      colors={[alpha(C.orange, 0.22), alpha(C.orange, 0.05), alpha(C.s1, 0.9)]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={st.motivation}
    >
      <View style={st.motivationIcon}>
        <Ionicons name="flame" size={20} color={C.orange} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={st.motivationTitle}>{title}</Text>
        <Text style={st.motivationBody}>{body}</Text>
      </View>
    </LinearGradient>
  );
}

const ATHLETE_BANNER = require('../../../assets/images/banner/banner-aluno.jpg');

/** Banner compacto da evolução do aluno, com atleta e frase de disciplina. */
export function MotivationBanner({ body }: { body: string }) {
  const { width } = useWindowDimensions();
  const height = width >= 1024 ? 148 : width >= 600 ? 132 : 112;

  return (
    <View style={[st.motivationBanner, { height }]}>
      <RightAlignedCoverImage source={ATHLETE_BANNER} sourceAspectRatio={7 / 4} />
      <LinearGradient
        colors={['rgba(10,11,14,0.96)', 'rgba(10,11,14,0.72)', 'rgba(10,11,14,0.08)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={st.motivationCopy}>
        <Text style={st.motivationKicker}>MOTIVAÇÃO</Text>
        <Text style={st.motivationHeadline} numberOfLines={1}>Disciplina gera resultados!</Text>
        <Text style={st.motivationBannerBody} numberOfLines={2}>{body}</Text>
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Resumo compacto · quatro indicadores                                          */
/* -------------------------------------------------------------------------- */

function summaryTone(summary: MetricSummary | null) {
  if (!summary) return C.mut;
  if (summary.trend === 'positive') return C.green;
  if (summary.trend === 'negative') return C.danger;
  return C.mut;
}

function TrendBadge({ summary }: { summary: MetricSummary }) {
  const tone = summaryTone(summary);
  const flat = summary.trend === 'flat';
  const arrow = flat ? 'remove-outline' : summary.delta > 0 ? 'trending-up-outline' : 'trending-down-outline';

  return (
    <View
      accessibilityLabel={flat ? 'Sem variação desde o primeiro registro' : `Variação de ${formatSigned(summary.delta, summary.metric.unit)}`}
      style={[st.trendBadge, { borderColor: alpha(tone, 0.3), backgroundColor: alpha(tone, 0.1) }]}
    >
      <Ionicons name={arrow as keyof typeof Ionicons.glyphMap} size={10} color={tone} />
      {!flat && (
        <Text style={[st.trendBadgeText, { color: tone }]} numberOfLines={1}>
          {formatSigned(summary.delta, summary.metric.unit)}
        </Text>
      )}
    </View>
  );
}

function SummaryStatCard({
  label, icon, summary, unit, hint,
}: {
  label: string; icon: keyof typeof Ionicons.glyphMap; summary: MetricSummary | null; unit?: string; hint?: string;
}) {
  return (
    <View style={st.summaryCard}>
      <Row gap={5} style={{ alignItems: 'center' }}>
        <Ionicons name={icon} size={12} color={C.orange} />
        <Text style={st.summaryLabel} numberOfLines={1}>{label}</Text>
      </Row>
      <Row gap={4} style={st.summaryValueRow}>
        <Text style={st.summaryValue} numberOfLines={1}>
          {summary ? formatNumber(summary.current, 1) : '—'}
        </Text>
        <Text style={st.summaryUnit}>{summary ? (unit ?? summary.metric.unit) : ''}</Text>
      </Row>
      <Row gap={5} style={st.summaryFooter}>
        {summary ? <TrendBadge summary={summary} /> : null}
        <Text style={st.summaryHint} numberOfLines={1}>
          {summary ? `desde ${dateLabel(summary.firstDate)}` : hint ?? 'sem registro'}
        </Text>
      </Row>
    </View>
  );
}

export function EvolutionSummaryGrid({
  measurements, achievementsCount, latestAchievement,
}: {
  measurements: ProgressMeasurement[];
  achievementsCount: number;
  latestAchievement?: string;
}) {
  const { width } = useWindowDimensions();
  const columns = width >= 900 ? 4 : 2;
  const weight = summaryFor(measurements, metricByKey('weightKg'));
  const fat = summaryFor(measurements, metricByKey('bodyFatPct'));
  const waist = summaryFor(measurements, metricByKey('waistCm'));

  return (
    <View style={st.summaryGrid}>
      <View style={[st.summaryCell, { flexBasis: `${100 / columns - 3}%` }]}>
        <SummaryStatCard label="Peso corporal" icon="body-outline" summary={weight} unit="kg" />
      </View>
      <View style={[st.summaryCell, { flexBasis: `${100 / columns - 3}%` }]}>
        <SummaryStatCard label="Gordura" icon="flame-outline" summary={fat} unit="%" />
      </View>
      <View style={[st.summaryCell, { flexBasis: `${100 / columns - 3}%` }]}>
        <SummaryStatCard label="Cintura" icon="resize-outline" summary={waist} unit="cm" />
      </View>
      <View style={[st.summaryCell, { flexBasis: `${100 / columns - 3}%` }]}>
        <View style={st.summaryCard}>
          <Row gap={5} style={{ alignItems: 'center' }}>
            <Ionicons name="trophy-outline" size={12} color={C.amber} />
            <Text style={st.summaryLabel} numberOfLines={1}>Conquistas</Text>
          </Row>
          <Row gap={4} style={st.summaryValueRow}>
            <Text style={st.summaryValue} numberOfLines={1}>{achievementsCount}</Text>
            <Text style={st.summaryUnit}>{achievementsCount === 1 ? 'marco' : 'marcos'}</Text>
          </Row>
          <Row gap={5} style={st.summaryFooter}>
            <Text style={st.summaryHint} numberOfLines={1}>
              {latestAchievement ?? 'sua jornada em construção'}
            </Text>
          </Row>
        </View>
      </View>
    </View>
  );
}


/* -------------------------------------------------------------------------- */
/* Métricas                                                                      */
/* -------------------------------------------------------------------------- */

export function MetricSummaryCard({ summary }: { summary: MetricSummary }) {
  const tone = summaryTone(summary);
  const flat = summary.trend === 'flat';

  return (
    <View style={st.metricCard}>
      <Text style={st.metricLabel} numberOfLines={1}>{summary.metric.label}</Text>
      <Row gap={4} style={st.metricValueRow}>
        <Text style={st.metricValue} numberOfLines={1}>
          {formatNumber(summary.current, 1)}
        </Text>
        <Text style={st.metricUnit}>{summary.metric.unit}</Text>
      </Row>
      <Row gap={6} style={st.metricFooter}>
        <View
          accessibilityLabel={flat ? 'Sem variação desde o primeiro registro' : `Variação de ${formatSigned(summary.delta, summary.metric.unit)}`}
          style={[st.metricBadge, { borderColor: alpha(tone, 0.3), backgroundColor: alpha(tone, 0.1) }]}
        >
          <Ionicons
            name={(flat ? 'remove-outline' : summary.delta > 0 ? 'trending-up-outline' : 'trending-down-outline') as keyof typeof Ionicons.glyphMap}
            size={10}
            color={tone}
          />
          {!flat && (
            <Text style={[st.metricBadgeText, { color: tone }]} numberOfLines={1}>
              {formatSigned(summary.delta, summary.metric.unit)}
            </Text>
          )}
        </View>
        <Text style={st.metricDate} numberOfLines={1}>{dateLabel(summary.currentDate)}</Text>
      </Row>
    </View>
  );
}

export function MetricSummaryGrid({ measurements }: { measurements: ProgressMeasurement[] }) {
  const { width } = useWindowDimensions();
  const columns = width >= 1180 ? 4 : width >= 720 ? 3 : 2;
  const items = React.useMemo(() => summariesFor(measurements), [measurements]);

  if (!items.length) return null;

  return (
    <View style={st.metricGrid}>
      {items.map((summary) => (
        <View
          key={summary.metric.key}
          style={{
            flexBasis: `${100 / columns - 2}%`,
            flexGrow: 1,
            minWidth: columns === 2 ? 136 : 150,
          }}
        >
          <MetricSummaryCard summary={summary} />
        </View>
      ))}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Meta de peso                                                                   */
/* -------------------------------------------------------------------------- */

export function GoalProgressCard({ measurements, title = 'Meta de peso' }: {
  measurements: ProgressMeasurement[]; title?: string;
}) {
  const weight = React.useMemo(() => summaryFor(measurements, metricByKey('weightKg')), [measurements]);
  const target = React.useMemo(() => {
    return measurements.map((entry) => entry.targetWeightKg).filter((value): value is number => value != null).pop();
  }, [measurements]);

  if (!weight || target == null) return null;

  const progress = weight.first === target ? 100
    : Math.max(0, Math.min(100, ((weight.first - weight.current) / (weight.first - target)) * 100));
  const complete = progress >= 100;

  return (
    <Card style={{ marginTop: S.md, padding: 13 }}>
      <Row gap={8}>
        <Ionicons name="locate-outline" size={17} color={C.orange} />
        <Text style={[T.body, { flex: 1, fontSize: 12.5, fontFamily: F.bodyS }]}>{title}</Text>
        <Text style={[T.tiny, { color: C.mut }]}>{formatMetric(target, 'kg')}</Text>
      </Row>
      <Row gap={9} style={{ marginTop: 9 }}>
        <Meter value={progress} height={5} color={complete ? C.green : C.orange} />
        <Text style={{ color: C.tx, fontFamily: F.bodyS, fontSize: 11 }}>{formatMetric(weight.current, 'kg')}</Text>
      </Row>
      <View style={[st.goalPill, complete && { backgroundColor: alpha(C.green, 0.12) }]}>
        <Text style={[st.goalText, complete && { color: C.green }]}>
          {complete
            ? 'Meta atingida!'
            : `${Math.round(progress)}% do caminho até a meta · saiu de ${formatNumber(weight.first, 1)} kg`}
        </Text>
      </View>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Histórico de avaliações                                                       */
/* -------------------------------------------------------------------------- */

const ASSESSMENT_FIELDS: { label: string; key: keyof ProgressMeasurement; unit: string }[] = [
  { label: 'Altura', key: 'heightCm', unit: 'cm' },
  { label: 'Peso', key: 'weightKg', unit: 'kg' },
  { label: 'Gordura', key: 'bodyFatPct', unit: '%' },
  { label: 'Cintura', key: 'waistCm', unit: 'cm' },
  { label: 'Abdômen', key: 'abdomenCm', unit: 'cm' },
  { label: 'Quadril', key: 'hipCm', unit: 'cm' },
  { label: 'Tórax', key: 'chestCm', unit: 'cm' },
  { label: 'Braço D', key: 'armRightCm', unit: 'cm' },
  { label: 'Braço E', key: 'armLeftCm', unit: 'cm' },
  { label: 'Antebraço D', key: 'forearmRightCm', unit: 'cm' },
  { label: 'Antebraço E', key: 'forearmLeftCm', unit: 'cm' },
  { label: 'Coxa D', key: 'thighRightCm', unit: 'cm' },
  { label: 'Coxa E', key: 'thighLeftCm', unit: 'cm' },
  { label: 'Panturrilha D', key: 'calfRightCm', unit: 'cm' },
  { label: 'Panturrilha E', key: 'calfLeftCm', unit: 'cm' },
];

export function AssessmentCard({
  measurement,
  latest,
}: {
  measurement: ProgressMeasurement;
  latest?: boolean;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const filled = ASSESSMENT_FIELDS.filter((field) => measurement[field.key] != null);
  const preview = filled.slice(0, 4);

  return (
    <View style={st.assessment}>
      <Row gap={9} style={{ alignItems: 'flex-start' }}>
        <View style={st.assessmentIcon}>
          <Ionicons name="clipboard-outline" size={16} color={C.orange} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Text style={st.assessmentTitle}>Avaliação física</Text>
            {latest && <View style={st.latest}><Text style={st.latestText}>MAIS RECENTE</Text></View>}
          </Row>
          <Text style={st.assessmentDate}>{dateLabel(measurement.measuredOn)}</Text>
        </View>
        <Pressable
          onPress={() => setExpanded((value) => !value)}
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Ocultar detalhes da avaliação' : 'Ver detalhes da avaliação'}
          style={({ pressed }) => [st.expand, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={15} color={C.mut} />
        </Pressable>
      </Row>

      <Text style={st.assessmentPreview} numberOfLines={expanded ? 4 : 2}>
        {filled.length
          ? filled.map((field) => `${field.label} ${formatNumber(measurement[field.key] as number, 1)} ${field.unit}`).join(' · ')
          : 'Sem medidas preenchidas neste registro.'}
      </Text>

      {expanded && (
        <>
          <View style={st.assessmentGrid}>
            {filled.map((field) => (
              <View key={String(field.key)} style={st.assessmentField}>
                <Text style={st.fieldLabel}>{field.label}</Text>
                <Text style={st.fieldValue}>
                  {formatNumber(measurement[field.key] as number, 1)}
                  <Text style={st.fieldUnit}> {field.unit}</Text>
                </Text>
              </View>
            ))}
          </View>

          {!!measurement.notes?.trim() && (
            <View style={st.noteBlock}>
              <Text style={st.noteLabel}>Observações</Text>
              <Text style={st.noteBody}>{measurement.notes}</Text>
            </View>
          )}
          {!!measurement.recommendations?.trim() && (
            <View style={st.noteBlock}>
              <Text style={st.noteLabel}>Recomendações</Text>
              <Text style={st.noteBody}>{measurement.recommendations}</Text>
            </View>
          )}
        </>
      )}

      {filled.length > preview.length && !expanded && (
        <Pressable onPress={() => setExpanded(true)} accessibilityRole="button" style={{ marginTop: 8, alignSelf: 'flex-start' }}>
          <Text style={st.moreLink}>Ver todas as {filled.length} medidas</Text>
        </Pressable>
      )}
    </View>
  );
}

export function AssessmentHistory({ measurements }: { measurements: ProgressMeasurement[] }) {
  const descending = measurements.slice().reverse();
  if (!descending.length) return null;
  return (
    <View style={{ gap: 9, marginTop: S.md }}>
      {descending.map((measurement, index) => (
        <AssessmentCard key={measurement.id} measurement={measurement} latest={index === 0} />
      ))}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Linha do tempo                                                                */
/* -------------------------------------------------------------------------- */

function milestoneColor(milestone: string) {
  if (milestone === 'Atual') return C.green;
  if (milestone === 'Início') return C.info;
  return C.mut;
}

export function TimelineList({
  entries,
  onOpenPhoto,
  onOpenAssessment,
  limit = 5,
}: {
  entries: TimelineEntry[];
  onOpenPhoto?: (photo: ProgressPhoto) => void;
  onOpenAssessment?: (measurement: ProgressMeasurement) => void;
  limit?: number;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const descending = entries.slice().reverse();
  const visible = expanded ? descending : descending.slice(0, limit);
  if (!descending.length) return null;

  return (
    <View style={{ marginTop: S.md }}>
      {visible.map((entry, index) => {
        const onPress = entry.kind === 'photo'
          ? () => onOpenPhoto?.(entry.photo)
          : () => onOpenAssessment?.(entry.measurement);
        const canPress = entry.kind === 'photo' ? !!onOpenPhoto : !!onOpenAssessment;
        const milestone = milestoneColor(entry.milestone);
        return (
          <Pressable
            key={entry.id}
            onPress={canPress ? onPress : undefined}
            disabled={!canPress}
            accessibilityRole={canPress ? 'button' : undefined}
            accessibilityLabel={`${entry.title}, ${dateLabel(entry.date)}`}
            style={({ pressed }) => [st.timelineRow, index === visible.length - 1 && { borderBottomWidth: 0 }, pressed && canPress && { opacity: 0.75 }]}
          >
            {entry.kind === 'photo' ? (
              <Image source={{ uri: entry.photo.imageUrl }} resizeMode="cover" style={st.timelineThumb} />
            ) : (
              <View style={st.timelineIcon}>
                <Ionicons name="clipboard-outline" size={18} color={C.orange} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Row gap={6} style={{ flexWrap: 'wrap' }}>
                <Text style={st.timelineTitle} numberOfLines={1}>{entry.title}</Text>
                <View style={[st.milestone, { borderColor: alpha(milestone, 0.3) }]}>
                  <Text style={[st.milestoneText, { color: milestone }]}>{entry.milestone}</Text>
                </View>
              </Row>
              <Text style={st.timelineDetail} numberOfLines={1}>{entry.detail}</Text>
              <Text style={st.timelineDate}>{dateLabel(entry.date)}</Text>
            </View>
            {canPress && <Ionicons name="chevron-forward" size={15} color={C.dim} />}
          </Pressable>
        );
      })}
      {descending.length > limit && (
        <Pressable onPress={() => setExpanded((value) => !value)} accessibilityRole="button" style={st.timelineMore}>
          <Text style={st.moreLink}>{expanded ? 'Mostrar menos' : `Ver os ${descending.length} registros`}</Text>
        </Pressable>
      )}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Conquistas                                                                    */
/* -------------------------------------------------------------------------- */

export function AchievementList({ achievements }: { achievements: Achievement[] }) {
  if (!achievements.length) return null;
  return (
    <View style={{ gap: 9, marginTop: S.md }}>
      {achievements.map((achievement) => (
        <View key={achievement.id} style={st.achievement}>
          <View style={st.achievementIcon}>
            <Ionicons name={achievement.icon} size={18} color={C.amber} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={st.achievementTitle}>{achievement.title}</Text>
            <Text style={st.achievementDetail}>{achievement.detail}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Estilos                                                                       */
/* -------------------------------------------------------------------------- */

const st = StyleSheet.create({
  motivation: {
    flexDirection: 'row',
    gap: 11,
    alignItems: 'flex-start',
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: alpha(C.orange, 0.28),
    padding: S.lg,
    marginTop: S.md,
  },
  motivationIcon: {
    width: 38,
    height: 38,
    borderRadius: R.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: alpha(C.orange, 0.16),
    borderWidth: 1,
    borderColor: alpha(C.orange, 0.3),
  },
  motivationTitle: { fontFamily: F.disp, fontSize: 16, color: C.tx },
  motivationBody: { fontFamily: F.body, fontSize: 12, lineHeight: 18, color: C.mut, marginTop: 3 },
  motivationBanner: {
    marginTop: S.md,
    borderRadius: R.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: alpha(C.orange, 0.24),
    backgroundColor: C.s1,
    justifyContent: 'flex-end',
  },
  motivationCopy: { paddingHorizontal: 14, paddingBottom: 11, paddingTop: 10, maxWidth: '82%' },
  motivationKicker: {
    fontFamily: F.monoB,
    fontSize: 8.5,
    letterSpacing: 1.4,
    color: C.orange,
    textTransform: 'uppercase',
  },
  motivationHeadline: {
    fontFamily: F.disp,
    fontSize: 19,
    color: C.tx,
    marginTop: 2,
    letterSpacing: -0.2,
  },
  motivationBannerBody: {
    fontFamily: F.body,
    fontSize: 10.5,
    lineHeight: 14.5,
    color: C.mut,
    marginTop: 3,
  },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: S.md },
  summaryCell: { flexGrow: 1, minWidth: 132 },
  summaryCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.s1,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  summaryLabel: {
    flexShrink: 1,
    fontFamily: F.monoB,
    fontSize: 8.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: C.dim,
  },
  summaryValueRow: { alignItems: 'baseline', marginTop: 4 },
  summaryValue: { fontFamily: F.dispX, fontSize: 21, color: C.tx, letterSpacing: -0.4 },
  summaryUnit: { fontFamily: F.body, fontSize: 9.5, color: C.mut },
  summaryFooter: { alignItems: 'center', marginTop: 5, flexWrap: 'wrap' },
  summaryHint: { flexShrink: 1, fontFamily: F.body, fontSize: 8.5, color: C.dim },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 1,
    paddingHorizontal: 5,
    borderRadius: R.pill,
    borderWidth: 1,
  },
  trendBadgeText: { fontFamily: F.bodyS, fontSize: 8.5 },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: S.md },
  metricCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.s1,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  metricLabel: {
    fontFamily: F.monoB,
    fontSize: 8.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: C.dim,
  },
  metricValueRow: { alignItems: 'baseline', marginTop: 3 },
  metricValue: { fontFamily: F.dispX, fontSize: 20, color: C.tx, letterSpacing: -0.4 },
  metricUnit: { fontFamily: F.body, fontSize: 9.5, color: C.mut },
  metricFooter: { alignItems: 'center', marginTop: 5, flexWrap: 'wrap' },
  metricBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 1,
    paddingHorizontal: 5,
    borderRadius: R.pill,
    borderWidth: 1,
  },
  metricBadgeText: { fontFamily: F.bodyS, fontSize: 8.5 },
  metricDate: { fontFamily: F.body, fontSize: 8.5, color: C.dim },
  goalPill: {
    marginTop: 9,
    borderRadius: R.sm,
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: alpha(C.orange, 0.1),
    alignItems: 'center',
  },
  goalText: { color: C.orange, fontFamily: F.bodyS, fontSize: 10 },
  assessment: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: R.md,
    backgroundColor: C.s1,
    padding: 12,
  },
  assessmentIcon: {
    width: 36,
    height: 36,
    borderRadius: R.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: alpha(C.orange, 0.12),
    borderWidth: 1,
    borderColor: alpha(C.orange, 0.26),
  },
  assessmentTitle: { fontFamily: F.bodyS, fontSize: 13, color: C.tx },
  assessmentDate: { fontFamily: F.body, fontSize: 10.5, color: C.dim, marginTop: 1 },
  latest: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: R.pill,
    backgroundColor: alpha(C.green, 0.12),
    borderWidth: 1,
    borderColor: alpha(C.green, 0.3),
  },
  latestText: { fontFamily: F.monoB, fontSize: 7.5, letterSpacing: 0.7, color: C.green },
  expand: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.s3,
  },
  assessmentPreview: { fontFamily: F.body, fontSize: 11.5, lineHeight: 17, color: C.mut, marginTop: 9, maxWidth: 780 },
  assessmentGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 11 },
  assessmentField: {
    flexBasis: '30%',
    flexGrow: 1,
    minWidth: 80,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: R.sm,
    backgroundColor: C.s2,
  },
  fieldLabel: {
    fontFamily: F.monoB,
    fontSize: 8,
    letterSpacing: 0.6,
    color: C.dim,
    textTransform: 'uppercase',
  },
  fieldValue: { fontFamily: F.disp, fontSize: 14, color: C.tx, marginTop: 1 },
  fieldUnit: { fontFamily: F.body, fontSize: 8.5, color: C.mut },
  noteBlock: {
    marginTop: 9,
    paddingTop: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.line,
  },
  noteLabel: {
    fontFamily: F.monoB,
    fontSize: 8.5,
    letterSpacing: 0.8,
    color: C.dim,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  noteBody: { fontFamily: F.body, fontSize: 11.5, lineHeight: 17, color: C.mut },
  moreLink: { fontFamily: F.bodyS, fontSize: 11, color: C.orange },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  timelineThumb: {
    width: 48,
    height: 58,
    borderRadius: R.sm,
    backgroundColor: C.s2,
    borderWidth: 1,
    borderColor: C.line,
  },
  timelineIcon: {
    width: 48,
    height: 58,
    borderRadius: R.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: alpha(C.orange, 0.1),
    borderWidth: 1,
    borderColor: alpha(C.orange, 0.22),
  },
  timelineTitle: { fontFamily: F.bodyS, fontSize: 12, color: C.tx, flexShrink: 1 },
  timelineDetail: { fontFamily: F.body, fontSize: 10.5, color: C.mut, marginTop: 2 },
  timelineDate: { fontFamily: F.mono, fontSize: 9, color: C.dim, marginTop: 2 },
  milestone: {
    paddingVertical: 1,
    paddingHorizontal: 5,
    borderRadius: R.pill,
    borderWidth: 1,
  },
  milestoneText: { fontFamily: F.monoB, fontSize: 7.5, letterSpacing: 0.4 },
  timelineMore: { marginTop: 10, alignSelf: 'center', padding: 6 },
  achievement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.s1,
  },
  achievementIcon: {
    width: 36,
    height: 36,
    borderRadius: R.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: alpha(C.amber, 0.12),
    borderWidth: 1,
    borderColor: alpha(C.amber, 0.28),
  },
  achievementTitle: { fontFamily: F.bodyS, fontSize: 12, color: C.tx },
  achievementDetail: { fontFamily: F.body, fontSize: 10.5, color: C.mut, marginTop: 1 },
});
