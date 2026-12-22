-- =============================================================
-- Outlier Medical Consult: automated access-control and business-rule tests
-- Run in Supabase SQL Editor (or: supabase db query --file tests/rls-tests.sql).
-- Everything runs in one transaction and is rolled back, so no
-- test data remains. Output lists PASS/FAIL per test.
-- Note: the sequence counters (patient and prescription numbers)
-- still advance during a run, so test IDs will skip numbers.
-- =============================================================
do $$
declare
  res text := '';
  v_reg uuid := gen_random_uuid(); v_nurse uuid := gen_random_uuid(); v_lab uuid := gen_random_uuid();
  v_pharm uuid := gen_random_uuid(); v_doc uuid := gen_random_uuid(); v_inv uuid := gen_random_uuid();
  v_pat uuid; v_code text; v_enc uuid; v_cons uuid; v_rx uuid; v_rxitem uuid; v_invitem uuid;
  n int; st text; qty int; ok boolean := false;
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data) values
    (v_reg,  '00000000-0000-0000-0000-000000000000','authenticated','authenticated','t-reg@example.invalid','x',now(),now(),now(),'{}','{}'),
    (v_nurse,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','t-nurse@example.invalid','x',now(),now(),now(),'{}','{}'),
    (v_lab,  '00000000-0000-0000-0000-000000000000','authenticated','authenticated','t-lab@example.invalid','x',now(),now(),now(),'{}','{}'),
    (v_pharm,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','t-pharm@example.invalid','x',now(),now(),now(),'{}','{}'),
    (v_doc,  '00000000-0000-0000-0000-000000000000','authenticated','authenticated','t-doc@example.invalid','x',now(),now(),now(),'{}','{}'),
    (v_inv,  '00000000-0000-0000-0000-000000000000','authenticated','authenticated','t-inv@example.invalid','x',now(),now(),now(),'{}','{}');
  insert into profiles (id, full_name, email, role, must_change_password) values
    (v_reg,'T Reg','t-reg@example.invalid','registration_officer',false),
    (v_nurse,'T Nurse','t-nurse@example.invalid','nursing_officer',false),
    (v_lab,'T Lab','t-lab@example.invalid','laboratory_officer',false),
    (v_pharm,'T Pharm','t-pharm@example.invalid','pharmacist',false),
    (v_doc,'T Doc','t-doc@example.invalid','doctor',false),
    (v_inv,'T Inv','t-inv@example.invalid','inventory_officer',false);
  insert into patients (full_name, sex, phone, address, consent_given) values ('RLS Test Patient','Female','000','test address',true)
    returning id, patient_code into v_pat, v_code;
  insert into encounters (patient_id) values (v_pat) returning id into v_enc;
  insert into nursing_records (patient_id, encounter_id, systolic, diastolic, recorded_by) values (v_pat, v_enc, 120, 80, v_nurse);
  insert into department_records (department, patient_id, encounter_id, recorded_by, summary, details, is_sensitive)
    values ('laboratory', v_pat, v_enc, v_lab, 'HIV: Negative', '{"test":"HIV"}', true);
  insert into department_records (department, patient_id, encounter_id, recorded_by, summary, details, is_sensitive)
    values ('laboratory', v_pat, v_enc, v_lab, 'Malaria: Negative', '{"test":"Malaria"}', false);
  insert into consultations (patient_id, encounter_id, doctor_id, diagnosis, status) values (v_pat, v_enc, v_doc, 'Test dx', 'draft') returning id into v_cons;
  update consultations set status = 'final' where id = v_cons;
  insert into prescriptions (patient_id, doctor_id, consultation_id) values (v_pat, v_doc, v_cons) returning id into v_rx;
  insert into prescription_items (prescription_id, medication, quantity_prescribed) values (v_rx, 'Paracetamol', 10) returning id into v_rxitem;
  insert into inventory_items (name, code, current_qty, reorder_level) values ('Test gloves','T-GLV-1',5,3) returning id into v_invitem;

  -- Nurse
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_nurse::text, 'role','authenticated')::text, true);
  select count(*) into n from department_records where is_sensitive;
  res := res || 'T1 nurse cannot read sensitive HIV result: ' || case when n = 0 then 'PASS' else 'FAIL' end || E'\n';
  select count(*) into n from nursing_records;
  res := res || 'T2 nurse reads own nursing vitals: ' || case when n >= 1 then 'PASS' else 'FAIL' end || E'\n';
  select count(*) into n from consultations;
  res := res || 'T3 nurse cannot read consultations: ' || case when n = 0 then 'PASS' else 'FAIL' end || E'\n';
  select count(*) into n from prescriptions;
  res := res || 'T4 nurse cannot read prescriptions: ' || case when n = 0 then 'PASS' else 'FAIL' end || E'\n';
  begin perform public.stock_move(v_invitem, 'received', 1, null); exception when others then ok := true; end;
  res := res || 'T5 nurse cannot move stock: ' || case when ok then 'PASS' else 'FAIL' end || E'\n';
  ok := false;

  -- Laboratory
  execute 'reset role'; execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_lab::text, 'role','authenticated')::text, true);
  select count(*) into n from department_records where is_sensitive;
  res := res || 'T6 laboratory reads sensitive HIV result: ' || case when n >= 1 then 'PASS' else 'FAIL' end || E'\n';

  -- Pharmacist
  perform set_config('request.jwt.claims', json_build_object('sub', v_pharm::text, 'role','authenticated')::text, true);
  select count(*) into n from patients;
  res := res || 'T7 pharmacist cannot read patient records: ' || case when n = 0 then 'PASS' else 'FAIL' end || E'\n';
  begin insert into patients (full_name, sex, phone, address, consent_given) values ('x','Male','1','a',true); exception when others then ok := true; end;
  res := res || 'T8 pharmacist cannot register patients: ' || case when ok then 'PASS' else 'FAIL' end || E'\n';
  ok := false;
  begin perform public.dispense_item(v_rxitem, 99, null, false); exception when others then ok := true; end;
  res := res || 'T9 over-dispensing is blocked: ' || case when ok then 'PASS' else 'FAIL' end || E'\n';
  ok := false;
  perform public.dispense_item(v_rxitem, 4, null, false);
  select status into st from prescription_items where id = v_rxitem;
  res := res || 'T10 partial dispense recorded as partial: ' || case when st = 'partial' then 'PASS' else 'FAIL (' || coalesce(st,'null') || ')' end || E'\n';
  select status into st from prescriptions where id = v_rx;
  res := res || 'T11 prescription status follows dispensing: ' || case when st = 'partial' then 'PASS' else 'FAIL (' || coalesce(st,'null') || ')' end || E'\n';

  -- Inventory
  execute 'reset role'; execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_inv::text, 'role','authenticated')::text, true);
  select count(*) into n from patients;
  res := res || 'T12 inventory officer cannot read patient records: ' || case when n = 0 then 'PASS' else 'FAIL' end || E'\n';
  begin perform public.stock_move(v_invitem, 'issued', 999, null); exception when others then ok := true; end;
  res := res || 'T13 negative stock is blocked: ' || case when ok then 'PASS' else 'FAIL' end || E'\n';
  ok := false;
  perform public.stock_move(v_invitem, 'issued', 2, 'test');
  select current_qty into qty from inventory_items where id = v_invitem;
  res := res || 'T14 valid issue reduces balance 5 to 3: ' || case when qty = 3 then 'PASS' else 'FAIL (' || coalesce(qty::text,'null') || ')' end || E'\n';

  -- Doctor
  execute 'reset role'; execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_doc::text, 'role','authenticated')::text, true);
  begin update consultations set diagnosis = 'changed' where id = v_cons; exception when others then ok := true; end;
  res := res || 'T15 finalised consultation cannot be overwritten: ' || case when ok then 'PASS' else 'FAIL' end || E'\n';
  ok := false;
  select count(*) into n from department_records;
  res := res || 'T16 doctor reads cross-department records: ' || case when n >= 2 then 'PASS' else 'FAIL' end || E'\n';

  -- Registration
  execute 'reset role'; execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_reg::text, 'role','authenticated')::text, true);
  insert into patients (full_name, sex, phone, address, consent_given) values ('Reg Test','Male','2','b',true) returning patient_code into v_code;
  res := res || 'T17 registration officer creates patient with generated ID ' || v_code || ': ' || case when v_code like 'OMC-____-______' then 'PASS' else 'FAIL' end || E'\n';

  -- Anonymous and integrity
  execute 'reset role'; execute 'set local role anon';
  begin select count(*) into n from patients; exception when others then n := 0; end;
  res := res || 'T18 anonymous user reads no patients: ' || case when n = 0 then 'PASS' else 'FAIL' end || E'\n';
  execute 'reset role';
  begin update patients set patient_code = 'MU-0000-000000' where id = v_pat; exception when others then ok := true; end;
  res := res || 'T19 patient ID cannot be changed: ' || case when ok then 'PASS' else 'FAIL' end || E'\n';

  raise exception using message = E'RLS TEST RESULTS (rolled back, no data kept)\n' || res;
end $$;
