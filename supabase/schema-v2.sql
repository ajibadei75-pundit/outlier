-- =============================================================
-- OUTLIER MEDICAL CONSULT v2 - run AFTER Outlier Medical Consult-schema.sql
-- =============================================================

-- ---------- helper groups ----------
create or replace function public.is_clinical() returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() in ('nursing_officer','laboratory_officer','tb_screening_officer',
    'cervical_screening_officer','family_planning_officer','doctor','optometrist','dental_officer')
$$;

-- ---------- changes to v1 tables ----------
alter table public.patients add column if not exists flagged_duplicate boolean not null default false;
alter table public.audit_logs alter column actor set default auth.uid();

-- ---------- outreach ----------
create table if not exists public.outreach_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique not null,
  community text,
  location text,
  starts_on date,
  status text not null default 'planned' check (status in ('planned','active','completed')),
  created_at timestamptz not null default now()
);

-- ---------- encounters (one per visit; returning patients keep their ID) ----------
create table if not exists public.encounters (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete restrict,
  outreach_id uuid references public.outreach_campaigns(id),
  created_by uuid default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);

-- ---------- nursing ----------
create table if not exists public.nursing_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete restrict,
  encounter_id uuid not null references public.encounters(id) on delete restrict,
  systolic int, diastolic int, temperature numeric(4,1), pulse int,
  resp_rate int, spo2 int, weight_kg numeric(5,1), height_cm numeric(5,1), bmi numeric(4,1),
  remarks text,
  recorded_by uuid not null default auth.uid() references public.profiles(id),
  recorded_at timestamptz not null default now()
);

-- ---------- consultations (doctor) ----------
create table if not exists public.consultations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete restrict,
  encounter_id uuid not null references public.encounters(id) on delete restrict,
  doctor_id uuid not null default auth.uid() references public.profiles(id),
  chief_complaint text, observation text, diagnosis text, treatment text,
  referral text, follow_up_date date, remarks text,
  status text not null default 'draft' check (status in ('draft','final')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Finalised consultations are never overwritten (corrections need a new record)
create or replace function public.lock_finalised_consultation()
returns trigger language plpgsql as $$
begin
  if old.status = 'final' then
    raise exception 'Finalised consultations cannot be changed. Record a correction instead.';
  end if;
  return new;
end $$;
drop trigger if exists consult_lock on public.consultations;
create trigger consult_lock before update on public.consultations
  for each row execute function public.lock_finalised_consultation();

-- ---------- prescriptions ----------
create sequence if not exists public.rx_seq start 1;

create table if not exists public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  reference text unique,
  patient_id uuid not null references public.patients(id) on delete restrict,
  patient_code text,          -- snapshot so pharmacists need no patient-table access
  patient_name text,
  consultation_id uuid references public.consultations(id),
  doctor_id uuid not null default auth.uid() references public.profiles(id),
  status text not null default 'pending' check (status in ('pending','partial','completed')),
  created_at timestamptz not null default now()
);

create or replace function public.set_prescription_fields()
returns trigger language plpgsql security definer set search_path = public as $$
declare pt record;
begin
  select patient_code, full_name into pt from public.patients where id = new.patient_id;
  new.reference := 'RX-' || to_char(now() at time zone 'Africa/Lagos', 'YYYY') || '-' || lpad(nextval('public.rx_seq')::text, 6, '0');
  new.patient_code := pt.patient_code;
  new.patient_name := pt.full_name;
  return new;
end $$;
drop trigger if exists rx_fields on public.prescriptions;
create trigger rx_fields before insert on public.prescriptions
  for each row execute function public.set_prescription_fields();

create table if not exists public.prescription_items (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions(id) on delete cascade,
  medication text not null, strength text, dosage text, route text,
  frequency text, duration text, instructions text,
  quantity_prescribed int not null check (quantity_prescribed > 0),
  quantity_dispensed int not null default 0 check (quantity_dispensed >= 0),
  status text not null default 'pending' check (status in ('pending','partial','dispensed','unavailable')),
  pharmacist_remarks text
);

-- Pharmacist changes dispensing fields ONLY through this function; prescribed fields are untouchable
create or replace function public.dispense_item(p_item uuid, p_qty int, p_remarks text default null, p_unavailable boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare it public.prescription_items%rowtype; outstanding int; st text;
begin
  if public.my_role() <> 'pharmacist' then raise exception 'Only pharmacists can dispense'; end if;
  select * into it from public.prescription_items where id = p_item for update;
  if not found then raise exception 'Item not found'; end if;
  if it.status = 'dispensed' then raise exception 'Item is already fully dispensed'; end if;

  if p_unavailable then
    update public.prescription_items set status = 'unavailable', pharmacist_remarks = p_remarks where id = p_item;
  else
    if p_qty is null or p_qty <= 0 then raise exception 'Quantity must be positive'; end if;
    outstanding := it.quantity_prescribed - it.quantity_dispensed;
    if p_qty > outstanding then raise exception 'Only % outstanding', outstanding; end if;
    update public.prescription_items set
      quantity_dispensed = quantity_dispensed + p_qty,
      status = case when quantity_dispensed + p_qty = quantity_prescribed then 'dispensed' else 'partial' end,
      pharmacist_remarks = coalesce(p_remarks, pharmacist_remarks)
    where id = p_item;
  end if;

  select case
           when bool_and(status in ('dispensed','unavailable')) then 'completed'
           when bool_or(status in ('dispensed','partial')) then 'partial'
           else 'pending' end
    into st from public.prescription_items where prescription_id = it.prescription_id;
  update public.prescriptions set status = st where id = it.prescription_id;
  return st;
end $$;

-- ---------- inventory ----------
create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique not null,
  category text not null default 'General Logistics',
  description text,
  unit text not null default 'unit',
  current_qty int not null default 0 check (current_qty >= 0),
  reorder_level int not null default 0 check (reorder_level >= 0),
  supplier text, storage_location text,
  expiry_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items(id),
  movement_type text not null check (movement_type in ('received','issued','returned','adjusted','damaged','expired')),
  quantity int not null check (quantity > 0),
  previous_balance int not null,
  new_balance int not null,
  remarks text,
  actor uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);

-- All stock changes go through here: row lock prevents duplicate deductions and negative balances
create or replace function public.stock_move(p_item uuid, p_type text, p_qty int, p_remarks text default null)
returns int language plpgsql security definer set search_path = public as $$
declare prev int; newbal int; reorder int; itemname text; outflow boolean;
begin
  if public.my_role() not in ('super_admin','inventory_officer') then raise exception 'Not permitted'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'Quantity must be positive'; end if;
  select current_qty, reorder_level, name into prev, reorder, itemname
    from public.inventory_items where id = p_item for update;
  if not found then raise exception 'Item not found'; end if;
  outflow := p_type in ('issued','damaged','expired');
  newbal := case when outflow then prev - p_qty else prev + p_qty end;
  if newbal < 0 then raise exception 'Insufficient stock: only % available', prev; end if;
  update public.inventory_items set current_qty = newbal where id = p_item;
  insert into public.stock_movements(item_id, movement_type, quantity, previous_balance, new_balance, remarks)
    values (p_item, p_type, p_qty, prev, newbal, p_remarks);
  if newbal = 0 then
    insert into public.notifications(recipient_role, title, body)
      values ('inventory_officer', 'OUT OF STOCK', itemname || ' is currently unavailable.');
  elsif newbal <= reorder then
    insert into public.notifications(recipient_role, title, body)
      values ('inventory_officer', 'LOW STOCK ALERT', itemname || ' has reached the minimum stock level. Please arrange replenishment.');
  end if;
  return newbal;
end $$;

-- ---------- notifications ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_role text,
  recipient_id uuid references public.profiles(id),
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- RLS ----------
alter table public.outreach_campaigns enable row level security;
alter table public.encounters          enable row level security;
alter table public.nursing_records     enable row level security;
alter table public.consultations       enable row level security;
alter table public.prescriptions       enable row level security;
alter table public.prescription_items  enable row level security;
alter table public.inventory_items     enable row level security;
alter table public.stock_movements     enable row level security;
alter table public.notifications       enable row level security;

create policy "staff read campaigns" on public.outreach_campaigns for select using (public.my_role() is not null);
create policy "admin/coordinator manage campaigns" on public.outreach_campaigns for all
  using (public.my_role() in ('super_admin','outreach_coordinator'))
  with check (public.my_role() in ('super_admin','outreach_coordinator'));

create policy "clinical read encounters" on public.encounters for select using (public.is_clinical() or public.my_role() = 'super_admin');
create policy "clinical create encounters" on public.encounters for insert with check (public.is_clinical());

create policy "clinical read nursing" on public.nursing_records for select using (public.is_clinical() or public.my_role() = 'super_admin');
create policy "nurses record vitals" on public.nursing_records for insert with check (public.my_role() = 'nursing_officer' and recorded_by = auth.uid());

create policy "doctor reads consultations" on public.consultations for select using (public.my_role() in ('doctor','super_admin'));
create policy "doctor creates consultations" on public.consultations for insert with check (public.my_role() = 'doctor' and doctor_id = auth.uid());
create policy "doctor updates own consultations" on public.consultations for update
  using (public.my_role() = 'doctor' and doctor_id = auth.uid())
  with check (doctor_id = auth.uid());

create policy "doctor and pharmacist read prescriptions" on public.prescriptions for select
  using (public.my_role() in ('doctor','pharmacist','super_admin'));
create policy "doctor creates prescriptions" on public.prescriptions for insert
  with check (public.my_role() = 'doctor' and doctor_id = auth.uid());

create policy "read prescription items" on public.prescription_items for select
  using (public.my_role() in ('doctor','pharmacist','super_admin'));
create policy "doctor adds items to own prescriptions" on public.prescription_items for insert
  with check (exists (select 1 from public.prescriptions p where p.id = prescription_id and p.doctor_id = auth.uid()));

create policy "inventory reads items" on public.inventory_items for select using (public.my_role() in ('inventory_officer','super_admin'));
create policy "inventory manages items" on public.inventory_items for insert with check (public.my_role() in ('inventory_officer','super_admin'));
create policy "inventory edits items" on public.inventory_items for update using (public.my_role() in ('inventory_officer','super_admin'));
create policy "inventory reads movements" on public.stock_movements for select using (public.my_role() in ('inventory_officer','super_admin'));

create policy "read own or role notifications" on public.notifications for select
  using (recipient_id = auth.uid() or recipient_role = public.my_role() or public.my_role() = 'super_admin');
create policy "mark notifications read" on public.notifications for update
  using (recipient_id = auth.uid() or recipient_role = public.my_role() or public.my_role() = 'super_admin')
  with check (true);
