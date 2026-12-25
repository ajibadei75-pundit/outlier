# Changelog

## 1.0.0 (first release on the new project)
- Staff roles: super administrator, administrator, and clinical, pharmacy, inventory, registration and outreach roles.
- Patient registration with permanent IDs (OMC-YYYY-000001); older MU- IDs remain searchable.
- Departmental records, consultations with corrections, prescriptions and pharmacy dispensing.
- Inventory with atomic stock movements and low-stock alerts.
- Outreach campaigns, notifications (broadcast with read receipts), Excel/CSV exports, PDF patient reports.
- Encrypted backups with retention and a verification tool.
- Installable app with offline app files and a connection check page.
- Tested: 189 role-and-page combinations and 108 access checks; database access tests.

## 1.0.1
- Phone layout: smaller heading and body sizes, hero and cards fit the screen width, buttons full width, 16px fields (no zoom on iPhone).
- Show / hide on every password field (sign-in, change password, My account, and any new password field).
- Day/Night switch in the header, the sidebar, and the footer; one size everywhere.

## 1.0.2
- Day/Night control: full switch on wide screens; one round icon button on phones. One control per view; none on the sign-in page.
- Phone header: brand left, Staff login and theme button right, one row.
- Smaller headings and spacing on phones; sign-in page shows the logo only.

## 1.1.0
- Brand palette and typography from the brand brief: blue #075397, green #69B51B, Manrope headings, Inter text.
- Public site rebuilt: announcement bar, mobile menu drawer (logo and round menu button only on phones), new headline and calls to action, three verified figures (8 departments, 12 staff roles, 1 Permanent Patient ID), departments, how it works, security and trust section listing only implemented features, closing call to action.
- Corrected the staff role figure (12 staff roles plus 2 administrator roles) and removed an unverified "100% audited" claim.
- Staff portal redesign (brief sections 5 to 12) is planned as a separate phase.

## 1.1.1
- Header: brand on the left; on phones, a visible Staff Login button and one round menu button. Desktop links, theme switch and Staff Login on wide screens.
- Removed the announcement strip and the decorative bar under the header.
- One action per screen: Staff Login appears once on the home page; the hero has one secondary action.
- Removed the closing call-to-action section and the duplicate footer access links.
- All tap targets are at least 44 px.

## 1.1.2
- Announcement strip restored: "Secure Staff Portal for Community Outreach".
- Brand colour bar under the header restored.
- On phones, page links (About, Departments) appear only in the menu; the header shows the logo, Staff Login and the menu button, and nothing overlaps.
- Moderate heading, body and menu sizes for phones.

## 1.1.3
- Phones: top bar shows brand, Day/Night button, and menu button with clear spacing. Nothing overlaps.
- Staff Login moved into the menu (full-width button under About and Departments).
- Wide screens unchanged: links, Day/Night switch and Staff Login in the top bar.

## 1.1.4
- Phone header uses a fixed two-column layout: brand on the left, Day/Night button and menu button on the right. The theme button no longer overlaps the logo.
- Day/Night control removed from the footer.
- Staff see an install banner after sign-in whenever the app is not installed. Its Install button uses the browser prompt when available; otherwise it shows the steps for that browser (Android, iPhone or desktop).
- Install banner can be hidden; the choice is remembered on the device.
- Removed a duplicate install function left from an earlier version.

## 1.1.5
- Fixed: the "set a new password" screen appeared at every sign-in. The rule that clears the flag caused a recursion error, so the flag never cleared. It now clears through a single database function (migration omc_012_password_change_fix), so the screen appears only until the password is changed.
- New first sign-in screen: centred card, clear requirements, show/hide on both fields, and a clear message if saving fails.
- Removed the old, unused password function.

## 1.1.6
- Staff function (version 5) explains exactly why an action is refused: not linked to a profile, account not active, or role without staff permission.
- Multiple super administrators: any super administrator can create or promote another; the system keeps at least one active.
- Creating a super administrator asks for confirmation.
- Staff form buttons are one left-aligned row; phone top bar shows install as an icon.
- Sign-in page spacing tidied.

## 1.1.7
- Desktop header: all controls share one height (44 px) and corner radius.
- Staff Login is the single primary action in brand blue; Install app is a secondary outline button.
- Day/Night switch uses the brand blue knob in both modes (no off-palette colour).

## 1.1.8
- Staff function (version 6) returns the exact cause when an account check fails.
- Phone lists read as labelled cards with aligned labels and values.
- Browser autofill keeps the theme colours; install button stays on one line.
- Added IMPROVEMENTS.md: research-based plan for functions, reporting, interface, speed and compliance.

## 1.1.9
- Fixed: account creation failed with "permission denied for table profiles". The server role used by the staff, backup and report functions had lost its table access. It is restored (migration omc_013_service_role_table_access). Browser users keep their restricted access.

## 1.2.0
- Super administrator can delete a staff account, with a typed confirmation. Allowed only when the account has no recorded work; otherwise the account is revoked to keep patient history intact.
- Outreach: create as many outreaches as needed. Each has name, code, community, venue, start and end dates, status, coordinator and notes. Any saved change is recorded in the audit log.
- Outreach list shows dates, coordinator, patient count and status, with totals at the top.
- Staff function version 7 (delete action). Database migration omc_014 (outreach fields).

## 1.2.1
- Sign-in errors now name the cause: wrong email or password, email not confirmed, account locked or suspended, too many attempts, or offline.
- Super administrator account reset to a new temporary password that must be changed at first sign-in (account health checked: confirmed, not locked, correctly stored).

## 1.2.2
- Temporary passwords (new account or reset) appear in a panel that stays open until closed, with Copy, Share (where the phone supports it) and WhatsApp buttons. The message includes the sign-in address, the work email and the temporary password.
- Password reset now shows the new temporary password straight away.
- Delete always works for the super administrator: accounts without recorded work are removed; accounts with recorded work are archived (personal details removed, access blocked, patient records kept linked).
- Phone staff list: each account is a card with labels above values; nothing is cut off.
- Phone top bar: Install app is an icon only.
- Staff function version 8.

## 1.2.3
- Department records are visible to every clinical role, read-only. Each role can still add records only for its own department.
- Administrators and the super administrator can view all records: patients, departmental findings, nursing vitals, consultations and prescriptions. They cannot edit clinical records.
- Sensitive laboratory results (e.g. HIV) remain visible only to the laboratory officer, doctors and administrators.
- Department pages open for every clinical role. The patient file shows shared sections to clinical staff and administrators.
- Database migration omc_015_shared_clinical_read_access.

## 1.2.4 (audit)
- Full project audit: syntax, file references, icons, element IDs, duplicate and unused code, phone layout (fixed widths, tables, input size). All clean.
- Database advisors: password-change function now runs with the caller's own rights (migration omc_016).
- Open, documented items: leaked-password protection is a dashboard setting (enable it); helper functions used by row rules and the two role-checked actions (dispense, stock) remain callable by signed-in staff, by design.
