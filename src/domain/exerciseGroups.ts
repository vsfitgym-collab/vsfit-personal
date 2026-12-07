import type { Exercise } from './types';

export const GROUPS = [
  'Todos', 'Peito', 'Costas', 'Pernas', 'Ombros', 'Braços', 'Core',
  'Cardio', 'Corpo inteiro', 'Mobilidade', 'Pescoço',
];

const GROUP_RULES: Array<[string, RegExp]> = [
  ['Core', /abdom|prancha|crunch|\bcore\b|obliqu|tesoura|roda abdominal|sit.?up|russian twist|hollow|dead bug|leg raise|elevacao de joelhos|elevacao de pernas|pallof|rotacao de tronco|bird dog|l.?sit|bandeira do dragao|dragonfly|mountain climber|canivete|toes to bar/],
  ['Braços', /biceps|triceps|rosca|\bcurl\b|kickback|skull crusher|extensao de cotovelo|extensao de punho|tate press|jm press|paralelas nas argolas|paralelas com enfase no triceps/],
  ['Ombros', /ombro|shoulder|desenvolvimento|elevacao lateral(?! da perna)|elevacao frontal|elevacao em y|elevacao escapular|encolhimento|crucifixo inverso|face pull|upright row|pull apart|volta ao mundo|halo com kettlebell|elevacao de anilha acima da cabeca|elevacao nas argolas/],
  ['Peito', /peito|supino|crucifixo|crossover|peck.?deck|voador|flexao|chest|push.?up|bench press|svend press|pullover|press under|paralelas.*peito/],
  ['Pernas', /perna|agach|leg press|quadriceps|extensora|flexora|panturrilha|stiff|levantamento terra|deadlift|afundo|passada|lunge|gluteo|abdutora|adutora|hamstring|hip thrust|elevacao pelvica|abducao de quadril|aducao de quadril|glute ham|pull through|good morning|sissy|ponte de gluteos|frog pumps|swing com kettlebell|subida no banco/],
  ['Costas', /costas|remada|puxada|lat\b|pulldown|barra fixa|\bremo\b|\brow\b|hiperextensao|extensao lombar|front lever|super.?homem|landmine|muscle.?up/],
  ['Cardio', /cardio|aerob|bicicleta|ciclismo|eliptico|esteira|corrida|boxe|boxing|skipping|hiit|corda naval|salto|pular|polichinelos|spinning|esqui|treno|natacao|caminhada|patinacao|simulador de escadas|aquecimento|burpee|ski erg/],
  ['Corpo inteiro', /clean|jerk|hang clean|marcha do urso|bear crawl|farmer|arremesso|lancamento|thruster|push press|snatch|homem aranha/],
  ['Mobilidade', /yoga|alongamento|cao de cabeca para baixo|mobilidade|stretch|pilates/],
  ['Pescoço', /pescoco|neck/],
];

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function inferExerciseGroup(name: string): string | null {
  const source = normalize(name);
  return GROUP_RULES.find(([, pattern]) => pattern.test(source))?.[0] ?? null;
}

export function normalizeExerciseGroup(group: string): string {
  const value = group.trim();
  const normalized = normalize(value);

  if (['biceps', 'triceps', 'biceps e triceps', 'bracos'].includes(normalized)) return 'Braços';
  if (normalized === 'ombro' || normalized === 'ombros') return 'Ombros';

  return GROUPS.find((knownGroup) => normalize(knownGroup) === normalized) ?? value;
}

export function getExerciseGroups(exercises: Pick<Exercise, 'group'>[]): string[] {
  const available = new Set(
    exercises
      .map((exercise) => normalizeExerciseGroup(exercise.group))
      .filter((group) => group && group !== 'Outros'),
  );
  const knownGroups = GROUPS.filter((group) => group !== 'Todos' && available.has(group));
  const additionalGroups = [...available]
    .filter((group) => !GROUPS.includes(group))
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));

  return ['Todos', ...knownGroups, ...additionalGroups];
}
