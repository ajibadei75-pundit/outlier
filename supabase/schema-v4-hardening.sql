-- =============================================================
-- OUTLIER MEDICAL CONSULT - Schema v4: hardening. Run AFTER schema-v3.sql.
-- (Already applied to project axlvaoqstafnhidzquar.)
-- =============================================================

-- ---- 1. Function execute rights ----
revoke execute on function public.my_role(), public.is_clinical(), public.dept_for_role() from public, anon;
grant execute on function public.my_role(), public.is_clinical(), public.dept_for_role() to authenticated;

revoke execute on function public.dispense_item(uuid, int, text, boolean), public.stock_move(uuid, text, int, text) from public, anon;
grant execute on function public.dispense_item(uuid, int, text, boolean), public.stock_move(uuid, text, int, text) to authenticated;

revoke execute on function public.set_patient_code(), public.lock_patient_code(), public.lock_finalised_consultation(), public.set_prescription_fields() from public, anon, authenticated;

alter function public.set_patient_code() set search_path = public;
alter function public.lock_patient_code() set search_path = public;
alter function public.lock_finalised_consultation() set search_path = public;

-- ---- 2. Table and sequence privileges (row-level security still decides rows) ----
grant usage on schema public to authenticated;
revoke all on all tables in schema public from anon;
grant select, insert, update on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select, insert, update on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public revoke all on tables from anon;

-- ---- 3. Policies: evaluate the current user once per query, not once per row ----
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select
  using (id = (select auth.uid()) or public.my_role() = 'super_admin');

drop policy if exists "clear own must_change_password" on public.profiles;
create policy "clear own must_change_password" on public.profiles for update
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = (select p.role from public.profiles p where p.id = (select auth.uid())));

drop policy if exists "staff write audit" on public.audit_logs;
create policy "staff write audit" on public.audit_logs for insert
  with check (actor = (select auth.uid()) and public.my_role() is not null);

drop policy if exists "doctor creates consultations" on public.consultations;
create policy "doctor creates consultations" on public.consultations for insert
  with check (public.my_role() = 'doctor' and doctor_id = (select auth.uid()));

drop policy if exists "doctor updates own consultations" on public.consultations;
create policy "doctor updates own consultations" on public.consultations for update
  using (public.my_role() = 'doctor' and doctor_id = (select auth.uid()))
  with check (doctor_id = (select auth.uid()));

drop policy if exists "doctor creates prescriptions" on public.prescriptions;
create policy "doctor creates prescriptions" on public.prescriptions for insert
  with check (public.my_role() = 'doctor' and doctor_id = (select auth.uid()));

drop policy if exists "doctor adds items to own prescriptions" on public.prescription_items;
create policy "doctor adds items to own prescriptions" on public.prescription_items for insert
  with check (exists (select 1 from public.prescriptions p where p.id = prescription_id and p.doctor_id = (select auth.uid())));

drop policy if exists "nurses record vitals" on public.nursing_records;
create policy "nurses record vitals" on public.nursing_records for insert
  with check (public.my_role() = 'nursing_officer' and recorded_by = (select auth.uid()));

drop policy if exists "record own department" on public.department_records;
create policy "record own department" on public.department_records for insert
  with check (department = public.dept_for_role() and recorded_by = (select auth.uid()) and public.dept_for_role() <> 'medical');

drop policy if exists "doctor corrects own consultations" on public.consultation_corrections;
create policy "doctor corrects own consultations" on public.consultation_corrections for insert
  with check (public.my_role() = 'doctor' and created_by = (select auth.uid())
    and exists (select 1 from public.consultations c where c.id = consultation_id and c.doctor_id = (select auth.uid())));

drop policy if exists "read own or role notifications" on public.notifications;
create policy "read own or role notifications" on public.notifications for select
  using (recipient_id = (select auth.uid()) or recipient_role = public.my_role() or public.my_role() = 'super_admin');

drop policy if exists "mark notifications read" on public.notifications;
create policy "mark notifications read" on public.notifications for update
  using (recipient_id = (select auth.uid()) or recipient_role = public.my_role() or public.my_role() = 'super_admin')
  with check (true);
