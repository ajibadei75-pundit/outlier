# Database setup order (fresh project)
1. schema-v1.sql        core tables, patient IDs, audit log
2. schema-v2.sql        clinical, pharmacy, inventory, notifications
3. schema-v3.sql        departmental records, corrections, outreach, consent
4. schema-v4-hardening.sql  function rights, table grants, policy performance (required)
Then deploy Edge Functions (supabase functions deploy create-staff; supabase functions deploy patient-report).
Then run tests/rls-tests.sql. Expected: 19 PASS lines.
