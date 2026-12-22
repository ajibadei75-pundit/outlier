# Outlier Medical Consult

Community healthcare outreach management: patient registration with permanent IDs, departmental records, consultations, prescriptions and pharmacy dispensing, inventory, outreach campaigns, notifications, reports and encrypted backups. Installable as an app (PWA).

This folder is the static web app. It is deployed to Vercel as-is. The database, server functions and tests are in `supabase/` and `tests/`; they are not served to users (see `.vercelignore`).

## 1. Deploy the website (Vercel)
1. vercel.com > Add New > Project > import this folder (or upload it). Framework preset: **Other**. Build command: leave empty. Output directory: leave empty (the site root is this folder).
2. Deploy. The project will get an address such as `https://outlier-medical-consult.vercel.app`.
3. Open that address on a phone. You should see the welcome page within a few seconds. If not, open `https://<address>/check.html` and use the report.

## 2. Connect the database (Supabase)
The app uses the Supabase project `axlvaoqstafnhidzquar`. Database changes are already applied there. On the Supabase dashboard:
- Authentication > URL Configuration > **Site URL**: set to the new Vercel address (needed for password-reset links).
- Authentication > URL Configuration > **Redirect URLs**: add the new address.
- Authentication > Sign In / Providers: turn **off** new public sign-ups.
- Authentication > Attack Protection: turn **on** leaked-password protection.
- Project Settings > Edge Functions > Secrets: set **BACKUP_KEY** (see `supabase/BACKUP-AND-SECURITY.md`).

## 3. Accounts
The first administrator is already set up (see `supabase/create-first-admin.sql` for how it was created). Sign in, open **My account** and change the temporary password. Other staff accounts are created from **Staff accounts**.

## 4. Check after deploying
- Sign in as administrator; change the password.
- Create a test staff account; sign in with it; the password change is requested.
- Register a patient: the ID begins with `OMC-`.
- Send a notification to everyone; another account sees it.
- Run a backup from **Backups** (after BACKUP_KEY is set); check the file with `tools/decrypt-backup.mjs`.
- Open the site on a phone; add it to the home screen.

## 5. Updating later
Replace the files in this folder and redeploy. Bump the cache name in `sw.js` so phones fetch the new version.

## Folder
- `index.html`, `app.js`, `phase3.js`, `phase4.js`, `icons.js`: the application.
- `assets/`, `icons/`: images, styles, app icons. `manifest.json`, `sw.js`: installable app and offline support.
- `vercel.json`: headers and caching. `.vercelignore`: keeps development files off the live site.
- `supabase/`: database schema, Edge Functions and the security and backup guides.
- `tests/`: database access tests (run in the Supabase SQL Editor).
- `tools/`: backup verification tool.
