import { Program, Session, Student, Workout, WORKOUT_DAYS } from './types';

/**
 * Métricas compartilhadas entre o Dashboard mobile e o desktop.
 *
 * O gráfico de consistência mostra a participação diária dos alunos ativos.
 * A adesão média usa a mesma fonte (sessões reais), porém em uma janela de
 * 30 dias — assim os dois indicadores nunca se contradizem.
 */

const DAY_MS = 864e5;
const ADHERENCE_WINDOW_DAYS = 30;
const WEEK_LABELS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

export interface ConsistencyPoint {
  label: string;
  pct: number;
  isToday: boolean;
  isFuture: boolean;
}

function dayKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function validDayKey(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** Aceita 92 ou 0.92 e devolve sempre 0-100. Zero/ inválido vira null. */
export function normalizeAdherence(value?: number | null): number | null {
  if (value == null) return null;
  const pct = value <= 1 ? value * 100 : value;
  if (!Number.isFinite(pct) || pct <= 0) return null;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

/**
 * % de treinos previstos concluídos nos últimos 30 dias.
 * Usa a agenda real (dayOfWeek + programa) e as sessões registradas. Quando o
 * aluno não tem agenda com dia da semana, usa a frequência real de treinos.
 */
export function computeStudentAdherence(
  student: Student,
  sessions: Session[],
  workouts: Workout[],
  programs: Program[] = [],
  now = Date.now(),
): number | null {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const sinceKey = validDayKey(student.since) ? student.since : null;
  const programsById = new Map(programs.map((program) => [program.id, program]));
  const studentSessions = sessions.filter((session) => session.studentId === student.id);
  const sessionDates = new Map<string, Set<string>>();

  studentSessions.forEach((session) => {
    const key = `${session.studentId}\u0000${session.workoutId}`;
    const dates = sessionDates.get(key) ?? new Set<string>();
    dates.add(session.date);
    sessionDates.set(key, dates);
  });

  let expected = 0;
  let completed = 0;

  workouts
    .filter((workout) => workout.studentId === student.id && !!workout.dayOfWeek)
    .forEach((workout) => {
      const weekday = WORKOUT_DAYS.findIndex((day) => day.value === workout.dayOfWeek);
      if (weekday < 0) return;

      const program = workout.programId ? programsById.get(workout.programId) : undefined;
      if (workout.programId && !program) return;
      if (program?.studentId && program.studentId !== student.id) return;

      const updatedKey = Number.isFinite(workout.updatedAt) && workout.updatedAt > 0
        ? dayKey(new Date(workout.updatedAt))
        : null;
      const completedDates = sessionDates.get(`${student.id}\u0000${workout.id}`);

      for (let offset = 1; offset <= ADHERENCE_WINDOW_DAYS; offset += 1) {
        const date = new Date(today);
        date.setDate(today.getDate() - offset);
        const key = dayKey(date);
        const expectedWeekday = (date.getDay() + 6) % 7;
        if (expectedWeekday !== weekday) continue;
        if (sinceKey && key < sinceKey) continue;
        if (updatedKey && key <= updatedKey) continue;
        if (program && (
          !validDayKey(program.startDate)
          || !validDayKey(program.endDate)
          || key < program.startDate
          || key > program.endDate
        )) continue;

        expected += 1;
        if (completedDates?.has(key)) completed += 1;
      }
    });

  if (expected > 0) return Math.round((completed / expected) * 100);
  if (!studentSessions.length) return null;

  // Sem agenda por dia da semana: mede a frequência real de dias treinados.
  const trainedDays = new Set(
    studentSessions
      .filter((session) => {
        if (!validDayKey(session.date)) return false;
        const diff = Math.round((today.getTime() - new Date(`${session.date}T00:00:00`).getTime()) / DAY_MS);
        return diff >= 0 && diff < ADHERENCE_WINDOW_DAYS;
      })
      .map((session) => session.date),
  ).size;

  return Math.round(Math.min(100, (trainedDays / ADHERENCE_WINDOW_DAYS) * 100));
}

/** Adesão salva no perfil quando confiável; senão, calculada pelas sessões. */
export function studentAdherence(
  student: Student,
  sessions: Session[],
  workouts: Workout[],
  programs: Program[] = [],
  now = Date.now(),
): number | null {
  return normalizeAdherence(student.adherence)
    ?? computeStudentAdherence(student, sessions, workouts, programs, now);
}

/** Média de adesão dos alunos ativos (janela de 30 dias). */
export function averageAdherence(
  students: Student[],
  sessions: Session[],
  workouts: Workout[],
  programs: Program[] = [],
  now = Date.now(),
): number {
  const values = students
    .filter((student) => student.status === 'ativo')
    .map((student) => studentAdherence(student, sessions, workouts, programs, now))
    .filter((value): value is number => value != null);

  if (!values.length) return 0;
  return Math.round(values.reduce((acc, value) => acc + value, 0) / values.length);
}

/** Consistência diária da semana atual (domingo a sábado). */
export function buildWeekConsistency(
  students: Student[],
  sessions: Session[],
  now = new Date(),
): ConsistencyPoint[] {
  const activeIds = new Set(
    students.filter((student) => student.status === 'ativo').map((student) => student.id),
  );
  const activeCount = activeIds.size;
  const trainedByDay = new Map<string, Set<string>>();

  sessions.forEach((session) => {
    if (!activeIds.has(session.studentId)) return;
    const trained = trainedByDay.get(session.date) ?? new Set<string>();
    trained.add(session.studentId);
    trainedByDay.set(session.date, trained);
  });

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const todayDay = today.getDay();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - todayDay);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(startOfWeek);
    date.setDate(startOfWeek.getDate() + index);
    const trained = trainedByDay.get(dayKey(date))?.size ?? 0;
    return {
      label: WEEK_LABELS[index],
      pct: activeCount ? Math.round((trained / activeCount) * 100) : 0,
      isToday: index === todayDay,
      isFuture: index > todayDay,
    };
  });
}

/** Média apenas dos dias já decorridos da semana (ignora dias futuros). */
export function averageConsistency(days: ConsistencyPoint[]): number {
  const measured = days.filter((day) => !day.isFuture);
  if (!measured.length) return 0;
  return Math.round(measured.reduce((acc, day) => acc + day.pct, 0) / measured.length);
}
