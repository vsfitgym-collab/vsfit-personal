-- ============================================================
-- VSFIT Personal · Módulo de Evolução Corporal
-- ============================================================
-- Estende as tabelas de evolução já existentes (progress_measurements e
-- progress_photos) em vez de criar estruturas paralelas. Idempotente:
-- pode ser executado mais de uma vez sem duplicar colunas, constraints
-- ou policies.
--
-- Execute no SQL Editor do Supabase (ou `supabase db push`) antes de
-- usar a avaliação física completa. Sem esta migração o app continua
-- funcionando com os campos antigos (peso, cintura, quadril e foto),
-- mas não persiste altura, gordura, circunferências, pose e observações.

begin;

-- ============================================================
-- 1. AVALIAÇÃO FÍSICA COMPLETA
-- ============================================================

alter table public.progress_measurements
  add column if not exists height_cm numeric,
  add column if not exists body_fat_pct numeric,
  add column if not exists abdomen_cm numeric,
  add column if not exists chest_cm numeric,
  add column if not exists arm_right_cm numeric,
  add column if not exists arm_left_cm numeric,
  add column if not exists forearm_right_cm numeric,
  add column if not exists forearm_left_cm numeric,
  add column if not exists thigh_right_cm numeric,
  add column if not exists thigh_left_cm numeric,
  add column if not exists calf_right_cm numeric,
  add column if not exists calf_left_cm numeric,
  add column if not exists notes text,
  add column if not exists recommendations text;

-- Valor vazio é NULL. Zero é permitido e continua distinto de vazio.
do $$
declare
  constraint_name text;
begin
  foreach constraint_name in array array[
    'progress_measurements_weight_kg_check',
    'progress_measurements_waist_cm_check',
    'progress_measurements_hip_cm_check',
    'progress_measurements_target_weight_kg_check'
  ] loop
    execute format('alter table public.progress_measurements drop constraint if exists %I', constraint_name);
  end loop;

  if not exists (
    select 1 from pg_constraint where conname = 'progress_measurements_values_non_negative'
  ) then
    alter table public.progress_measurements
      add constraint progress_measurements_values_non_negative check (
        (weight_kg is null or weight_kg >= 0)
        and (waist_cm is null or waist_cm >= 0)
        and (hip_cm is null or hip_cm >= 0)
        and (target_weight_kg is null or target_weight_kg >= 0)
        and (height_cm is null or height_cm >= 0)
        and (body_fat_pct is null or (body_fat_pct >= 0 and body_fat_pct <= 100))
        and (abdomen_cm is null or abdomen_cm >= 0)
        and (chest_cm is null or chest_cm >= 0)
        and (arm_right_cm is null or arm_right_cm >= 0)
        and (arm_left_cm is null or arm_left_cm >= 0)
        and (forearm_right_cm is null or forearm_right_cm >= 0)
        and (forearm_left_cm is null or forearm_left_cm >= 0)
        and (thigh_right_cm is null or thigh_right_cm >= 0)
        and (thigh_left_cm is null or thigh_left_cm >= 0)
        and (calf_right_cm is null or calf_right_cm >= 0)
        and (calf_left_cm is null or calf_left_cm >= 0)
      );
  end if;

  -- A regra antiga exigia ao menos uma das três medidas originais. A nova
  -- avaliação pode registrar só altura, gordura ou circunferências.
  execute 'alter table public.progress_measurements drop constraint if exists progress_measurements_check';
  execute 'alter table public.progress_measurements drop constraint if exists progress_measurements_medida_check';

  if not exists (
    select 1 from pg_constraint where conname = 'progress_measurements_at_least_one_value'
  ) then
    alter table public.progress_measurements
      add constraint progress_measurements_at_least_one_value check (
        weight_kg is not null
        or waist_cm is not null
        or hip_cm is not null
        or height_cm is not null
        or body_fat_pct is not null
        or abdomen_cm is not null
        or chest_cm is not null
        or arm_right_cm is not null
        or arm_left_cm is not null
        or forearm_right_cm is not null
        or forearm_left_cm is not null
        or thigh_right_cm is not null
        or thigh_left_cm is not null
        or calf_right_cm is not null
        or calf_left_cm is not null
      );
  end if;
end
$$;

-- ============================================================
-- 2. FOTOS DE EVOLUÇÃO
-- ============================================================

alter table public.progress_photos
  add column if not exists pose text not null default 'free',
  add column if not exists notes text,
  add column if not exists assessment_id uuid references public.progress_measurements(id) on delete set null,
  add column if not exists approval_status text not null default 'approved',
  add column if not exists submitted_by uuid references public.profiles(id);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'progress_photos_pose_check'
  ) then
    alter table public.progress_photos
      add constraint progress_photos_pose_check check (pose in ('front', 'side', 'back', 'free'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'progress_photos_approval_status_check'
  ) then
    alter table public.progress_photos
      add constraint progress_photos_approval_status_check check (
        approval_status in ('approved', 'pending', 'rejected')
      );
  end if;
end
$$;

create index if not exists progress_photos_assessment_idx
  on public.progress_photos(assessment_id);
create index if not exists progress_photos_student_status_idx
  on public.progress_photos(student_id, approval_status, measured_on desc);

-- ============================================================
-- 3. RLS · avaliações oficiais são do personal
-- ============================================================
-- O aluno continua lendo o próprio histórico, mas não cria, altera nem
-- exclui registros oficiais. O personal só alcança alunos sob sua
-- responsabilidade (can_access_progress_student + vínculo coach_id).

drop policy if exists "aluno registra avaliacoes" on public.progress_measurements;
drop policy if exists "coach registra avaliacoes" on public.progress_measurements;
create policy "coach registra avaliacoes" on public.progress_measurements for insert
  with check (
    recorded_by = auth.uid()
    and exists (
      select 1 from public.students st
      where st.id = progress_measurements.student_id
        and st.coach_id = auth.uid()
    )
  );

-- Leitura de fotos: o personal vê tudo do aluno; o aluno só vê o que foi
-- aprovado. Pendentes e recusadas nunca saem do escopo do personal, nem por
-- consulta direta à API.
drop policy if exists "coach ve fotos evolucao" on public.progress_photos;
drop policy if exists "aluno ve fotos evolucao" on public.progress_photos;
create policy "coach ve fotos evolucao" on public.progress_photos for select
  using (
    exists (
      select 1 from public.students st
      where st.id = progress_photos.student_id
        and st.coach_id = auth.uid()
    )
  );
create policy "aluno ve fotos evolucao" on public.progress_photos for select
  using (
    exists (
      select 1 from public.students st
      where st.id = progress_photos.student_id
        and st.profile_id = auth.uid()
    )
    and approval_status = 'approved'
  );

drop policy if exists "coach atualiza avaliacoes" on public.progress_measurements;
create policy "coach atualiza avaliacoes" on public.progress_measurements for update
  using (
    exists (
      select 1 from public.students st
      where st.id = progress_measurements.student_id
        and st.coach_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.students st
      where st.id = progress_measurements.student_id
        and st.coach_id = auth.uid()
    )
  );

drop policy if exists "aluno adiciona fotos evolucao" on public.progress_photos;
drop policy if exists "coach adiciona fotos evolucao" on public.progress_photos;
create policy "coach adiciona fotos evolucao" on public.progress_photos for insert
  with check (
    recorded_by = auth.uid()
    and exists (
      select 1 from public.students st
      where st.id = progress_photos.student_id
        and st.coach_id = auth.uid()
    )
  );

drop policy if exists "aluno remove fotos evolucao" on public.progress_photos;
drop policy if exists "coach remove fotos evolucao" on public.progress_photos;
create policy "coach remove fotos evolucao" on public.progress_photos for delete
  using (
    exists (
      select 1 from public.students st
      where st.id = progress_photos.student_id
        and st.coach_id = auth.uid()
    )
  );

drop policy if exists "coach atualiza fotos evolucao" on public.progress_photos;
create policy "coach atualiza fotos evolucao" on public.progress_photos for update
  using (
    exists (
      select 1 from public.students st
      where st.id = progress_photos.student_id
        and st.coach_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.students st
      where st.id = progress_photos.student_id
        and st.coach_id = auth.uid()
    )
  );

-- Storage: o aluno lê as próprias fotos aprovadas (signed URLs), mas só o
-- personal envia e exclui arquivos no bucket privado. A leitura também é
-- filtrada por aprovação: o caminho precisa existir em progress_photos como
-- aprovado para o perfil do aluno.
drop policy if exists "fotos evolucao privadas" on storage.objects;
create policy "fotos evolucao privadas" on storage.objects for select
  using (
    bucket_id = 'progress-photos'
    and (
      exists (
        select 1 from public.students st
        where st.id::text = (storage.foldername(storage.objects.name))[1]
          and st.coach_id = auth.uid()
      )
      or exists (
        select 1
        from public.progress_photos p
        join public.students st on st.id = p.student_id
        where p.storage_path = storage.objects.name
          and st.profile_id = auth.uid()
          and p.approval_status = 'approved'
      )
    )
  );

drop policy if exists "upload fotos evolucao" on storage.objects;
create policy "upload fotos evolucao" on storage.objects for insert
  with check (
    bucket_id = 'progress-photos'
    and exists (
      select 1 from public.students st
      where st.id::text = (storage.foldername(storage.objects.name))[1]
        and st.coach_id = auth.uid()
    )
  );

drop policy if exists "excluir fotos evolucao" on storage.objects;
create policy "excluir fotos evolucao" on storage.objects for delete
  using (
    bucket_id = 'progress-photos'
    and exists (
      select 1 from public.students st
      where st.id::text = (storage.foldername(storage.objects.name))[1]
        and st.coach_id = auth.uid()
    )
  );

notify pgrst, 'reload schema';

commit;
