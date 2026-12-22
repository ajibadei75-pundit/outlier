-- =============================================================
-- OUTLIER MEDICAL CONSULT - Phase 3. Run AFTER schema-v2.sql
-- =============================================================

-- ---------- patients: outreach link and consent evidence ----------
alter table public.patients add column if not exists outreach_id uuid references public.outreach_campaigns(id);
alter table public.patients add column if not exists consent_at timestamptz;
alter table public.patients add column if not exists consent_version text not null default 'NDPA-2023-v1';

-- ---------- which department a clinical role belongs to ----------
create or replace function public.dept_for_role()
returns text language sql stable security definer set search_path = public as $$
  select case public.my_role()
    when 'nursing_officer' then 'nursing'
    when 'laboratory_officer' then 'laboratory'
    when 'tb_screening_officer' then 'tb'
    when 'cervical_screening_officer' then 'cervical'
    when 'family_planning_officer' then 'family_planning'
    when 'doctor' then 'medical'
    when 'optometrist' then 'optometry'
    when 'dental_officer' then 'dental'
  end
$$;

-- ---------- departmental records (submitted records are never edited; corrections are new rows) ----------
create table if not exists public.department_records (
  id uuid primary key default gen_random_uuid(),
  department text not null check (department in ('nursing','laboratory','tb','cervical','family_planning','medical','optometry','dental')),
  patient_id uuid not null references public.patients(id) on delete restrict,
  encounter_id uuid not null references public.encounters(id) on delete restrict,
  recorded_by uuid not null default auth.uid() references public.profiles(id),
  recorded_at timestamptz not null default now(),
  summary text,
  details jsonb not null default '{}'::jsonb,
  follow_up_date date,
  remarks text,
  is_sensitive boolean not null default false,
  corrects_id uuid references public.department_records(id)
);

-- ---------- consultation corrections (finalised consultations stay untouched) ----------
create table if not exists public.consultation_corrections (
  id uuid primary key default gen_random_uuid(),
  consultation_id uuid not null references public.consultations(id) on delete restrict,
  reason text not null,
  corrected_diagnosis text,
  corrected_treatment text,
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);

-- ---------- RLS ----------
alter table public.department_records enable row level security;
alter table public.consultation_corrections enable row level security;

-- Doctors read across departments. Other clinical staff read only their own department.
-- Sensitive results (e.g. HIV) are visible only to the laboratory officer and the doctor.
create policy "read department records" on public.department_records for select using (
  public.my_role() = 'doctor'
  or (department = public.dept_for_role()
      and (not is_sensitive or public.my_role() in ('laboratory_officer','doctor')))
);

create policy "record own department" on public.department_records for insert with check (
  department = public.dept_for_role()
  and recorded_by = auth.uid()
  and public.dept_for_role() <> 'medical'
);

create policy "read consultation corrections" on public.consultation_corrections for select
  using (public.my_role() in ('doctor','super_admin'));
create policy "doctor corrects own consultations" on public.consultation_corrections for insert with check (
  public.my_role() = 'doctor' and created_by = auth.uid()
  and exists (select 1 from public.consultations c where c.id = consultation_id and c.doctor_id = auth.uid())
);
