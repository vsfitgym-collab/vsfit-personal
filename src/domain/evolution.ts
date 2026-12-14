import { Ionicons } from '@expo/vector-icons';
import {
  ProgressMeasurement, ProgressPhoto, ProgressPhotoPose, Session, Student,
} from './types';

/* -------------------------------------------------------------------------- */
/* Métricas                                                                     */
/* -------------------------------------------------------------------------- */

export type MetricKey =
  | 'weightKg'
  | 'bodyFatPct'
  | 'waistCm'
  | 'abdomenCm'
  | 'hipCm'
  | 'chestCm'
  | 'armRightCm'
  | 'armLeftCm'
  | 'forearmRightCm'
  | 'forearmLeftCm'
  | 'thighRightCm'
  | 'thighLeftCm'
  | 'calfRightCm'
  | 'calfLeftCm';

export interface MetricDefinition {
  key: MetricKey;
  label: string;
  short: string;
  unit: string;
  group: 'general' | 'circumference';
  /**
   * Sentido que costuma indicar progresso. `null` = neutro: o app mostra a
   * variação sem afirmar que aumentar ou reduzir é melhor (ex.: peso, que
   * depende do objetivo do aluno).
   */
  positiveTrend: 'down' | 'up' | null;
}

export const METRICS: MetricDefinition[] = [
  { key: 'weightKg', label: 'Peso corporal', short: 'Peso', unit: 'kg', group: 'general', positiveTrend: null },
  { key: 'bodyFatPct', label: 'Percentual de gordura', short: 'Gordura', unit: '%', group: 'general', positiveTrend: 'down' },
  { key: 'waistCm', label: 'Cintura', short: 'Cintura', unit: 'cm', group: 'circumference', positiveTrend: 'down' },
  { key: 'abdomenCm', label: 'Abdômen', short: 'Abdômen', unit: 'cm', group: 'circumference', positiveTrend: 'down' },
  { key: 'hipCm', label: 'Quadril', short: 'Quadril', unit: 'cm', group: 'circumference', positiveTrend: null },
  { key: 'chestCm', label: 'Tórax', short: 'Tórax', unit: 'cm', group: 'circumference', positiveTrend: null },
  { key: 'armRightCm', label: 'Braço direito', short: 'Braço D', unit: 'cm', group: 'circumference', positiveTrend: null },
  { key: 'armLeftCm', label: 'Braço esquerdo', short: 'Braço E', unit: 'cm', group: 'circumference', positiveTrend: null },
  { key: 'forearmRightCm', label: 'Antebraço direito', short: 'Antebraço D', unit: 'cm', group: 'circumference', positiveTrend: null },
  { key: 'forearmLeftCm', label: 'Antebraço esquerdo', short: 'Antebraço E', unit: 'cm', group: 'circumference', positiveTrend: null },
  { key: 'thighRightCm', label: 'Coxa direita', short: 'Coxa D', unit: 'cm', group: 'circumference', positiveTrend: null },
  { key: 'thighLeftCm', label: 'Coxa esquerda', short: 'Coxa E', unit: 'cm', group: 'circumference', positiveTrend: null },
  { key: 'calfRightCm', label: 'Panturrilha direita', short: 'Panturrilha D', unit: 'cm', group: 'circumference', positiveTrend: null },
  { key: 'calfLeftCm', label: 'Panturrilha esquerda', short: 'Panturrilha E', unit: 'cm', group: 'circumference', positiveTrend: null },
];

export function metricByKey(key: MetricKey): MetricDefinition {
  return METRICS.find((metric) => metric.key === key) ?? METRICS[0];
}

/* -------------------------------------------------------------------------- */
/* Fotos                                                                        */
/* -------------------------------------------------------------------------- */

export const POSES: { value: ProgressPhotoPose; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'front', label: 'Frente', icon: 'body-outline' },
  { value: 'side', label: 'Lateral', icon: 'accessibility-outline' },
  { value: 'back', label: 'Costas', icon: 'person-outline' },
  { value: 'free', label: 'Livre', icon: 'camera-outline' },
];

export function poseMeta(pose?: ProgressPhotoPose) {
  return POSES.find((item) => item.value === pose) ?? POSES[3];
}

export function approvalLabel(photo: ProgressPhoto) {
  if (photo.approvalStatus === 'pending') return 'Aguardando aprovação';
  if (photo.approvalStatus === 'rejected') return 'Não aprovada';
  return 'Registro oficial';
}

/* -------------------------------------------------------------------------- */
/* Datas e números                                                              */
/* -------------------------------------------------------------------------- */

export const todayISO = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export const toISODate = (date: Date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export const fromISODate = (iso: string) => new Date(`${iso}T12:00:00`);

export function dateLabel(iso: string) {
  if (!iso) return '—';
  const date = fromISODate(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('pt-BR');
}

export function dateFull(iso: string) {
  if (!iso) return '—';
  const date = fromISODate(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function shortDate(iso: string) {
  if (!iso) return '—';
  const date = fromISODate(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function formatNumber(value: number | null | undefined, decimals = 1) {
  if (value == null || Number.isNaN(value)) return '—';
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function formatMetric(value: number | null | undefined, unit: string, decimals = 1) {
  if (value == null) return '—';
  return `${formatNumber(value, decimals)} ${unit}`;
}

export const fmtNum = formatNumber;

export function formatSigned(value: number | null | undefined, unit: string, decimals = 1) {
  if (value == null) return '—';
  const sign = value > 0 ? '+' : '';
  const normalized = Object.is(value, -0) ? 0 : value;
  return `${sign}${formatNumber(normalized, decimals)} ${unit}`;
}

export function isFutureDate(iso: string) {
  return !!iso && iso > todayISO();
}

export function daysBetween(from: string, to: string) {
  const a = fromISODate(from).getTime();
  const b = fromISODate(to).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((b - a) / 864e5));
}

/** `2026-12-14` -> `14/12/2026` (texto do campo de data). */
export function toBRDate(iso: string): string {
  const date = fromISODate(iso);
  if (!iso || Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('pt-BR');
}

/** Aceita `dd/mm/aaaa` e `aaaa-mm-dd`; retorna ISO ou null. */
export function parseBRDate(text: string): string | null {
  const raw = text.trim();
  if (!raw) return null;
  const br = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let year = 0;
  let month = 0;
  let day = 0;
  if (br) {
    day = Number(br[1]);
    month = Number(br[2]);
    year = Number(br[3]);
  } else if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else {
    return null;
  }
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return toISODate(date);
}

/** Data ISO de hoje já no formato de texto do campo. */
export const todayField = () => toBRDate(todayISO());

/** Campo vazio vira `null`; zero digitado continua zero. */
export function parseDecimalInput(text: string, options: { max?: number } = {}): { value: number | null; error: string | null } {
  const raw = text.trim();
  if (!raw) return { value: null, error: null };
  const normalized = raw.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return { value: null, error: 'Use apenas números, com vírgula ou ponto para decimais.' };
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) {
    return { value: null, error: 'O valor não pode ser negativo.' };
  }
  if (options.max != null && value > options.max) {
    return { value: null, error: `O valor deve ser no máximo ${options.max}.` };
  }
  return { value, error: null };
}

/* -------------------------------------------------------------------------- */
/* Séries e comparações                                                         */
/* -------------------------------------------------------------------------- */

export function measurementsFor(measurements: ProgressMeasurement[], studentId?: string | null) {
  return measurements
    .filter((entry) => !studentId || entry.studentId === studentId)
    .slice()
    .sort((a, b) => a.measuredOn.localeCompare(b.measuredOn) || a.id.localeCompare(b.id));
}

export function photosFor(photos: ProgressPhoto[], studentId?: string | null) {
  return photos
    .filter((photo) => !studentId || photo.studentId === studentId)
    .slice()
    .sort((a, b) => b.measuredOn.localeCompare(a.measuredOn) || b.id.localeCompare(a.id));
}

export function photosAscending(photos: ProgressPhoto[]) {
  return photos.slice().sort((a, b) => a.measuredOn.localeCompare(b.measuredOn) || a.id.localeCompare(b.id));
}

export function seriesFor(measurements: ProgressMeasurement[], key: MetricKey) {
  return measurements.flatMap((entry) => {
    const value = entry[key];
    return value == null ? [] : [{ value: Number(value), date: entry.measuredOn, id: entry.id }];
  });
}

export interface MetricSummary {
  metric: MetricDefinition;
  first: number;
  current: number;
  firstDate: string;
  currentDate: string;
  delta: number;
  pct: number | null;
  trend: 'positive' | 'negative' | 'neutral' | 'flat';
  points: number;
}

export function summaryFor(measurements: ProgressMeasurement[], metric: MetricDefinition): MetricSummary | null {
  const points = seriesFor(measurements, metric.key);
  if (!points.length) return null;
  const first = points[0];
  const current = points[points.length - 1];
  const delta = current.value - first.value;
  const pct = first.value === 0 ? null : (delta / first.value) * 100;
  let trend: MetricSummary['trend'] = 'neutral';
  if (Math.abs(delta) < 0.05) trend = 'flat';
  else if (metric.positiveTrend === 'down') trend = delta < 0 ? 'positive' : 'negative';
  else if (metric.positiveTrend === 'up') trend = delta > 0 ? 'positive' : 'negative';
  return {
    metric,
    first: first.value,
    current: current.value,
    firstDate: first.date,
    currentDate: current.date,
    delta,
    pct,
    trend,
    points: points.length,
  };
}

export function summariesFor(measurements: ProgressMeasurement[]) {
  return METRICS.flatMap((metric) => {
    const summary = summaryFor(measurements, metric);
    return summary ? [summary] : [];
  });
}

/** Par inicial/atual padrão para o comparador de fotos. */
export function defaultPhotoPair(photos: ProgressPhoto[]) {
  const ascending = photosAscending(photos);
  if (!ascending.length) return { start: null as ProgressPhoto | null, end: null as ProgressPhoto | null };
  return { start: ascending[0], end: ascending[ascending.length - 1] };
}

export function photoLabel(photo: ProgressPhoto) {
  return `${dateLabel(photo.measuredOn)} · ${poseMeta(photo.pose).label}`;
}

/* -------------------------------------------------------------------------- */
/* Linha do tempo                                                              */
/* -------------------------------------------------------------------------- */

export type TimelineEntry =
  | { id: string; kind: 'photo'; date: string; photo: ProgressPhoto; title: string; detail: string; milestone: string }
  | { id: string; kind: 'assessment'; date: string; measurement: ProgressMeasurement; title: string; detail: string; milestone: string };

export function buildTimeline(measurements: ProgressMeasurement[], photos: ProgressPhoto[]): TimelineEntry[] {
  const ascMeasurements = measurementsFor(measurements);
  const ascPhotos = photosAscending(photos);
  const entries: TimelineEntry[] = [];
  const totalPhotos = ascPhotos.length;

  ascPhotos.forEach((photo, index) => {
    entries.push({
      id: `photo-${photo.id}`,
      kind: 'photo',
      date: photo.measuredOn,
      photo,
      title: `Foto · ${poseMeta(photo.pose).label}`,
      detail: approvalLabel(photo),
      milestone: index === 0 ? 'Início' : index === totalPhotos - 1 ? 'Atual' : `Registro ${index + 1}`,
    });
  });

  ascMeasurements.forEach((measurement, index) => {
    const filled = METRICS.filter((metric) => measurement[metric.key] != null);
    entries.push({
      id: `assessment-${measurement.id}`,
      kind: 'assessment',
      date: measurement.measuredOn,
      measurement,
      title: 'Avaliação física',
      detail: filled.slice(0, 3).map((metric) => `${metric.short} ${formatNumber(measurement[metric.key] as number)}${metric.unit}`).join(' · ')
        || 'Sem medidas preenchidas',
      milestone: index === 0 ? 'Início' : index === ascMeasurements.length - 1 ? 'Atual' : `Avaliação ${index + 1}`,
    });
  });

  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

/* -------------------------------------------------------------------------- */
/* Conquistas e motivação (derivadas de dados reais)                           */
/* -------------------------------------------------------------------------- */

export interface Achievement {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
}

export function buildAchievements(
  measurements: ProgressMeasurement[],
  photos: ProgressPhoto[],
  sessions: Session[],
): Achievement[] {
  const sorted = measurementsFor(measurements);
  const achievements: Achievement[] = [];

  if (photos.length) {
    achievements.push({
      id: 'first-photo',
      icon: 'camera-outline',
      title: 'Primeira foto registrada',
      detail: `${photos.length} ${photos.length === 1 ? 'registro visual' : 'registros visuais'} na jornada.`,
    });
  }

  if (sorted.length) {
    achievements.push({
      id: 'first-assessment',
      icon: 'clipboard-outline',
      title: 'Primeira avaliação física',
      detail: `Acompanhamento iniciado em ${dateLabel(sorted[0].measuredOn)}.`,
    });
  }

  if (sorted.length >= 3) {
    achievements.push({
      id: 'consistent-history',
      icon: 'analytics-outline',
      title: 'Histórico consistente',
      detail: `${sorted.length} avaliações registradas.`,
    });
  }

  if (sessions.length >= 10) {
    achievements.push({
      id: 'ten-sessions',
      icon: 'barbell-outline',
      title: '10 treinos concluídos',
      detail: `${sessions.length} sessões registradas no app.`,
    });
  }

  const waist = summaryFor(sorted, metricByKey('waistCm'));
  if (waist && waist.delta < -0.5) {
    achievements.push({
      id: 'waist-down',
      icon: 'trending-down-outline',
      title: `Cintura ${formatSigned(waist.delta, 'cm')}`,
      detail: `De ${formatMetric(waist.first, 'cm')} para ${formatMetric(waist.current, 'cm')}.`,
    });
  }

  const fat = summaryFor(sorted, metricByKey('bodyFatPct'));
  if (fat && fat.delta < -0.2) {
    achievements.push({
      id: 'fat-down',
      icon: 'flame-outline',
      title: 'Gordura corporal em queda',
      detail: `De ${formatMetric(fat.first, '%')} para ${formatMetric(fat.current, '%')}.`,
    });
  }

  const weight = summaryFor(sorted, metricByKey('weightKg'));
  const target = sorted.map((entry) => entry.targetWeightKg).filter((value): value is number => value != null).pop();
  if (weight && target != null) {
    const startDistance = Math.abs(weight.first - target);
    const currentDistance = Math.abs(weight.current - target);
    if (startDistance > 0 && currentDistance < startDistance) {
      achievements.push({
        id: 'goal-direction',
        icon: 'locate-outline',
        title: 'Mais perto da meta de peso',
        detail: `${formatMetric(weight.current, 'kg')} de ${formatMetric(target, 'kg')}.`,
      });
    }
  }

  return achievements;
}

export function motivationFor(measurements: ProgressMeasurement[], photos: ProgressPhoto[], sessions: Session[]) {
  const sorted = measurementsFor(measurements);
  const waist = summaryFor(sorted, metricByKey('waistCm'));
  if (waist && waist.delta < -0.5) {
    return {
      title: 'Você evoluiu!',
      body: `Sua cintura reduziu ${formatNumber(Math.abs(waist.delta), 1)} cm desde ${dateLabel(waist.firstDate)}. Continue firme — sua dedicação traz resultados.`,
    };
  }
  const fat = summaryFor(sorted, metricByKey('bodyFatPct'));
  if (fat && fat.delta < -0.2) {
    return {
      title: 'Você evoluiu!',
      body: `Seu percentual de gordura caiu ${formatNumber(Math.abs(fat.delta), 1)} pontos desde ${dateLabel(fat.firstDate)}. Continue firme — sua dedicação traz resultados.`,
    };
  }
  if (sorted.length || photos.length || sessions.length) {
    return {
      title: 'Sua jornada está registrada',
      body: `${sorted.length} ${sorted.length === 1 ? 'avaliação' : 'avaliações'}, ${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'} e ${sessions.length} ${sessions.length === 1 ? 'treino' : 'treinos'}. Cada registro é parte da sua evolução.`,
    };
  }
  return {
    title: 'Sua jornada começa aqui',
    body: 'Seu personal vai registrar sua primeira avaliação e suas fotos. A partir daí, cada evolução aparece nesta tela.',
  };
}

/* -------------------------------------------------------------------------- */
/* Seleção do comparador                                                       */
/* -------------------------------------------------------------------------- */

export function resolvePhotoPair(photos: ProgressPhoto[], startId?: string | null, endId?: string | null) {
  const ascending = photosAscending(photos);
  const fallback = defaultPhotoPair(photos);
  const start = ascending.find((photo) => photo.id === startId) ?? fallback.start;
  const end = ascending.find((photo) => photo.id === endId) ?? fallback.end;
  return { start, end };
}
