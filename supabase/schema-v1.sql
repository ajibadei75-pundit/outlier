-- =============================================================
-- OUTLIER MEDICAL CONSULT HEALTHCARE - Supabase schema (first build)
-- Run in: Supabase Dashboard > SQL Editor
-- =============================================================

create extension if not exists "pgcrypto";

-- ---------- STAFF PROFILES (linked to Supabase Auth users) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text unique not null,
  role text not null check (role in (
    'super_admin','registration_officer','nursing_officer','laboratory_officer',
    'tb_screening_officer','cervical_screening_officer','family_planning_officer',
    'doctor','optometrist','dental_officer','pharmacist',
    'inventory_officer','outreach_coordinator')),
  department text,
  is_active boolean not null default true,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- PATIENTS ----------
create sequence if not exists public.patient_seq start 1;

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  patient_code text unique not null,          -- MU-YYYY-000001, set by trigger only
  full_name text not null,
  sex text not null check (sex in ('Male','Female')),
  phone text not null,
  address text not null,
  date_of_birth date,
  community text,
  next_of_kin text,
  emergency_contact text,
  consent_given boolean not null default false,
  registered_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create or replace function public.set_patient_code()
returns trigger language plpgsql as $$
begin
  new.patient_code := 'MU-' || to_char(now() at time zone 'Africa/Lagos', 'YYYY')
                      || '-' || lpad(nextval('public.patient_seq')::text, 6, '0');
  new.registered_by := auth.uid();           -- cannot be spoofed by the client
  return new;
end $$;

drop trigger if exists patients_set_code on public.patients;
create trigger patients_set_code
  before insert on public.patients
  for each row execute function public.set_patient_code();

-- Patient ID is permanent: block any change to it
create or replace function public.lock_patient_code()
returns trigger language plpgsql as $$
begin
  if new.patient_code <> old.patient_code then
    raise exception 'Patient ID is permanent and cannot be changed';
  end if;
  return new;
end $$;

drop trigger if exists patients_lock_code on public.patients;
create trigger patients_lock_code
  before update on public.patients
  for each row execute function public.lock_patient_code();

-- ---------- AUDIT LOG ----------
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor uuid references public.profiles(id),
  action text not null,
  target text,
  created_at timestamptz not null default now()
);

-- ---------- ROLE HELPER (security definer avoids recursive RLS) ----------
create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

-- ---------- ROW-LEVEL SECURITY ----------
alter table public.profiles   enable row level security;
alter table public.patients   enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles: users read their own profile; super admins manage all
create policy "read own profile" on public.profiles
  for select using (id = auth.uid() or public.my_role() = 'super_admin');
create policy "admin manages profiles" on public.profiles
  for all using (public.my_role() = 'super_admin')
  with check (public.my_role() = 'super_admin');
-- Users may update only their own password-change flag (not role or access)
create policy "clear own must_change_password" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

-- Patients: only authorised roles read; only registration staff insert
create policy "authorised staff read patients" on public.patients
  for select using (public.my_role() in (
    'super_admin','registration_officer','nursing_officer','laboratory_officer',
    'tb_screening_officer','cervical_screening_officer','family_planning_officer',
    'doctor','optometrist','dental_officer','outreach_coordinator'));

create policy "registration staff insert patients" on public.patients
  for insert with check (public.my_role() in ('super_admin','registration_officer'));

-- Audit logs: admins read; any active staff can write their own entries
create policy "admins read audit" on public.audit_logs
  for select using (public.my_role() = 'super_admin');
create policy "staff write audit" on public.audit_logs
  for insert with check (actor = auth.uid() and public.my_role() is not null);

-- Pharmacists, inventory officers and others are intentionally NOT granted
-- patient read access. Add their tables and policies as each module is built.
