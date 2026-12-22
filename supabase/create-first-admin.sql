-- =====================================================================
-- FIRST ADMINISTRATOR (run once per project)
-- 1. Supabase Dashboard > Authentication > Users > "Add user" > Create new user.
--    Enter the administrator's work email and a strong password you choose.
--    Tick "Auto Confirm User". Do NOT share the password in chat or email.
-- 2. Replace the email below with the same address and run this in SQL Editor.
-- =====================================================================
insert into public.profiles (id, full_name, email, role, must_change_password, is_active)
select id, 'System Administrator', email, 'super_admin', false, true
from auth.users
where email = 'REPLACE-WITH-ADMIN-EMAIL@example.org'
on conflict (id) do update set role = 'super_admin', is_active = true, must_change_password = false;

-- Check: should return one row with role super_admin
select id, email, role, is_active from public.profiles where role = 'super_admin';
