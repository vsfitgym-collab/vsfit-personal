#!/usr/bin/env node
/**
 * Publica a biblioteca "Peso corporal" (BeFit) no Supabase: 72 exercícios novos
 * (0411-0482) com vídeo + thumbnail, sem duplicar o catálogo existente.
 *
 * Precisa de uma chave service_role (a anon do .env não escreve: RLS bloqueia).
 * Ordem de busca: SUPABASE_SERVICE_ROLE_KEY no ambiente, scripts/.env.service,
 * scripts/.env.upload, .env.local, .env.
 *
 * node scripts/publish-bodyweight.mjs                    -> dry-run (só relatório)
 * node scripts/publish-bodyweight.mjs --check            -> confere o que já está publicado
 * node scripts/publish-bodyweight.mjs --upload           -> sobe vídeos e thumbs
 * node scripts/publish-bodyweight.mjs --db               -> insere exercises + exercise_media
 * node scripts/publish-bodyweight.mjs --upload --db      -> tudo
 * Flags: --folder <dir> --bucket exercise-videos --concurrency 4 --no-skip
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes('--' + n);
const opt = (n, d) => {
  const i = argv.indexOf('--' + n);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d;
};

const ROOT = process.cwd();
const MANIFEST = path.resolve(ROOT, opt('manifest', 'scripts/bodyweight-manifest.json'));
const FOLDER = path.resolve(opt('folder', process.env.BODYWEIGHT_MEDIA_DIR || 'C:/Users/lslp3/Videos/Peso Corporal'));
const BUCKET = opt('bucket', 'exercise-videos');
const CONCURRENCY = Math.max(1, Math.min(12, parseInt(opt('concurrency', '4'), 10) || 4));
const DO_UPLOAD = flag('upload');
const DO_DB = flag('db');
const DO_CHECK = flag('check');
const SKIP_EXISTING = !flag('no-skip');
const DRY = !DO_UPLOAD && !DO_DB && !DO_CHECK;

const MIME = { '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };

async function loadEnv() {
  const out = { ...process.env };
  for (const file of ['.env', '.env.local', 'scripts/.env.service', 'scripts/.env.upload']) {
    let txt;
    try {
      txt = await fs.readFile(path.resolve(ROOT, file), 'utf8');
    } catch {
      continue;
    }
    for (const line of txt.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (!m) continue;
      let v = m[2].trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (!out[m[1]]) out[m[1]] = v;
    }
  }
  return out;
}

function jwtRole(token) {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).role;
  } catch {
    return null;
  }
}

async function main() {
  const env = await loadEnv();
  const url = (env.EXPO_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY || '';

  if (!url) throw new Error('EXPO_PUBLIC_SUPABASE_URL não encontrada no .env');
  if (!key) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente. Coloque a chave service_role em scripts/.env.service');
  }
  const role = key.startsWith('sb_secret_') ? 'service_role' : jwtRole(key);
  if (role !== 'service_role') {
    throw new Error(`a chave encontrada tem role="${role}", não "service_role" — o Storage e o PostgREST vão bloquear (RLS).`);
  }

  const items = JSON.parse(await fs.readFile(MANIFEST, 'utf8'));
  if (!Array.isArray(items) || items.length !== 72) throw new Error('manifesto inválido (esperado 72 itens)');

  const auth = { apikey: key, Authorization: 'Bearer ' + key };
  const publicUrl = (k) => `${url}/storage/v1/object/public/${BUCKET}/${k}`;

  console.log(`projeto: ${url}`);
  console.log(`manifesto: ${items.length} exercícios (${items[0].id} → ${items[items.length - 1].id})`);
  console.log(`origem: ${FOLDER}`);

  if (DO_CHECK) {
    const ids = items.map((it) => it.id);
    const res = await fetch(
      `${url}/rest/v1/exercises?select=id,name,muscle_group,equipment&id=in.(${ids.join(',')})`,
      { headers: auth },
    );
    if (!res.ok) throw new Error('consulta exercises falhou: ' + res.status + ' ' + (await res.text()));
    const rows = await res.json();
    const found = new Set(rows.map((r) => r.id));
    const semEquip = rows.filter((r) => r.equipment !== 'Peso corporal');
    const mediaRes = await fetch(
      `${url}/rest/v1/exercise_media?select=hevy_id&hevy_id=in.(${ids.join(',')})`,
      { headers: auth },
    );
    const mediaRows = mediaRes.ok ? await mediaRes.json() : [];
    const mediaIds = new Set(mediaRows.map((r) => r.hevy_id));
    console.log(`\nexercises publicados: ${found.size}/72`);
    console.log(`exercise_media: ${mediaIds.size}/72`);
    if (semEquip.length) console.log('fora do equipamento "Peso corporal":', semEquip.map((r) => r.id));
    const faltando = ids.filter((id) => !found.has(id));
    if (faltando.length) console.log('ids ausentes:', faltando.join(', '));
    for (const it of [items[0], items[Math.floor(items.length / 2)], items[items.length - 1]]) {
      const v = await fetch(publicUrl(it.videoKey), { method: 'HEAD' });
      const i = await fetch(publicUrl(it.imageKey), { method: 'HEAD' });
      console.log(`${it.id} vídeo=${v.status} thumb=${i.status}`);
    }
    return;
  }

  if (DRY) {
    console.log('\n[dry-run] nada será enviado. Use --upload, --db ou ambos.');
    console.log('vídeos:', items.length, '| thumbs:', items.length);
    return;
  }

  if (DO_UPLOAD) {
    const jobs = [];
    for (const it of items) {
      jobs.push({ kind: 'video', key: it.videoKey, file: path.join(FOLDER, it.sourceVideo) });
      jobs.push({ kind: 'thumb', key: it.imageKey, file: path.join(FOLDER, 'Thumbnails', it.sourceImage) });
    }
    let done = 0;
    let skipped = 0;
    let failed = 0;
    const failures = [];

    const upload = async (job) => {
      const ext = path.extname(job.key).toLowerCase();
      if (SKIP_EXISTING) {
        const head = await fetch(publicUrl(job.key), { method: 'HEAD' });
        if (head.ok) {
          skipped += 1;
          return;
        }
      }
      const body = await fs.readFile(job.file);
      const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${job.key}`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': MIME[ext] || 'application/octet-stream', 'x-upsert': 'true', 'cache-control': 'max-age=31536000' },
        body,
      });
      if (!res.ok) {
        const txt = (await res.text()).slice(0, 200);
        failed += 1;
        failures.push(`${job.key} → ${res.status} ${txt}`);
        return;
      }
      done += 1;
      if ((done + skipped) % 20 === 0) console.log(`  ${done + skipped}/${jobs.length} arquivos`);
    };

    console.log(`\n[upload] ${jobs.length} arquivos (concorrência ${CONCURRENCY})`);
    for (let i = 0; i < jobs.length; i += CONCURRENCY) {
      await Promise.all(jobs.slice(i, i + CONCURRENCY).map(upload));
    }
    console.log(`[upload] enviados=${done} já existiam=${skipped} falhas=${failed}`);
    if (failures.length) {
      failures.forEach((f) => console.log('  FALHA', f));
      throw new Error('upload incompleto');
    }
  }

  if (DO_DB) {
    const exercises = items.map((it) => ({
      id: it.id,
      name: it.name,
      muscle_group: it.group,
      equipment: 'Peso corporal',
      rig: 'custom',
      cue: '',
    }));
    const media = items.map((it) => ({
      hevy_id: it.id,
      name: it.name,
      muscle_group: it.group,
      equipment: 'Peso corporal',
      slug: it.id,
      video_url: publicUrl(it.videoKey),
      image_url: publicUrl(it.imageKey),
    }));

    const chunk = (arr, n) => arr.reduce((acc, x, i) => (i % n ? acc[acc.length - 1].push(x) : acc.push([x]), acc), []);

    console.log('\n[db] exercises (on conflict do nothing)');
    for (const part of chunk(exercises, 40)) {
      const res = await fetch(`${url}/rest/v1/exercises?on_conflict=id`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(part),
      });
      if (!res.ok) throw new Error('insert exercises falhou: ' + res.status + ' ' + (await res.text()));
    }

    console.log('[db] exercise_media (upsert por hevy_id)');
    for (const part of chunk(media, 40)) {
      const res = await fetch(`${url}/rest/v1/exercise_media?on_conflict=hevy_id`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(part),
      });
      if (!res.ok) throw new Error('upsert exercise_media falhou: ' + res.status + ' ' + (await res.text()));
    }
    console.log('[db] concluído');
  }
}

main().catch((error) => {
  console.error('\nERRO:', error.message);
  process.exit(1);
});
