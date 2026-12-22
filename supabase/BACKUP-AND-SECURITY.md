# Backups, restore and security checklist

## 1. Backups (what happens)
- **Run from the app:** Backups (super administrator only) > Run backup now.
- **What is backed up:** every patient, encounter, clinical record, prescription, inventory item, stock movement, staff profile, campaign and the full audit log.
- **How it is protected:** each file is encrypted with AES-256-GCM before it is stored, in a private bucket with no public access. The key is held only as a Supabase secret, never in the code or the bucket. Any change to a file is detected when it is opened.
- **Retention:** the newest 30 backups are kept; older ones are deleted automatically.
- **Audit:** every backup is recorded in the audit log.

## 2. One-time setup (do this before the first backup)
1. Create a backup key on a private computer:
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
2. Supabase Dashboard > Project Settings > Edge Functions > Secrets. Add **BACKUP_KEY** with that value.
3. **Store a copy of the key in a password manager or a sealed envelope, separate from the backups.** Without it, no backup can be opened.
4. Run one backup from the Backups screen and check that it appears in the list.

## 3. Check a backup works (monthly)
1. Download the backup file from Supabase Storage (bucket `backups`), as the project owner.
2. On a trusted computer: `BACKUP_KEY=<key> node tools/decrypt-backup.mjs <file.omcbk>`
3. The tool prints the record count for each table. A failed check means the key is wrong or the file is damaged.

## 4. Restore (only with a written plan)
Restoring overwrites data. Do not restore over the live system without:
1. A fresh backup taken first.
2. A written reason, approved by the super administrator.
3. Restore into a **new** Supabase project first, check the counts, then decide with the owner whether to switch.
The tool exports each table as JSON: `BACKUP_KEY=<key> node tools/decrypt-backup.mjs <file> restore.json`.

## 5. Extra protection (recommended)
- **Daily automatic backups:** Supabase's daily backups and point-in-time recovery depend on the plan. Turn them on under Project Settings > Database > Backups. Keep this app backup as a second copy you control.
- **Schedule:** run a backup at least weekly. The database scheduler (pg_cron) is not enabled on this project; a weekly reminder is the simplest option until it is.

## 6. Security checklist
- [ ] **Leaked-password protection:** Authentication > Attack Protection (or Policies) > enable "Leaked password protection". This checks passwords against known breach lists. It is a dashboard setting and cannot be changed from the app.
- [ ] **Public sign-up off:** Authentication > Sign In / Providers > disable new user sign-ups.
- [ ] **Site URL set** to the live HTTPS address (Authentication > URL Configuration).
- [ ] **Multi-factor authentication** for the super administrator and administrators, enabled under Authentication > Multi-Factor if available on your plan.
- [ ] **BACKUP_KEY stored** in a password manager and a sealed envelope.
- [ ] **Administrator passwords changed** from the initial values after first sign-in.
- [ ] **Monthly restore check** completed (section 3).
- [ ] **Independent security review** before real patient data is added at scale.

## 7. Reviewed warnings (intentional)
The database check lists these functions as callable by signed-in staff: `my_role`, `is_admin`, `is_clinical`, `dept_for_role`, `dispense_item`, `stock_move`. They must be callable by signed-in users, because row-level security uses the first four and the last two are the pharmacy and inventory actions. Each one checks the caller's role itself and refuses everyone else.

## 8. Many users at once
- Indexes on the columns the screens search by (migrations omc_008 and omc_009).
- The database connection pool handles concurrent requests; screens load only the rows they show.
- Large exports and backups page through records in batches, so they do not block other users.
- Static files are served from the cache, so the app opens quickly even under load.
