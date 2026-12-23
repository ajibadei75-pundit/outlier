# Improvement plan (research-based)

Status key: DONE = in this release; NEXT = recommended, not yet built.

## 1. Functions and security
- DONE: Staff account errors name the exact cause (sign-in, profile lookup, status, role).
- NEXT: Invitation emails instead of temporary passwords shown on screen. Standard practice: the person sets their own password from a one-time link, so no one else sees it.
- NEXT: Two-factor sign-in for administrators (Supabase Auth MFA). OWASP and NIST treat MFA as required for privileged accounts.
- NEXT: Session expiry message with a one-tap sign-in, so a stale session never looks like a permission error.
- NEXT: Enable leaked-password protection and restrict sign-ups in the Supabase dashboard (manual setting).
- NEXT: Access logging for viewing patient records (who opened which record, when). Needed for the Nigeria Data Protection Act 2023 accountability duty.

## 2. Reporting
- DONE: Exports and PDF reports are recorded in the audit log.
- NEXT: Outreach summary report (registrations, departments served, prescriptions dispensed) for a chosen date range, printable.
- NEXT: Scheduled monthly report to administrators; reports store only aggregates, not identifiers.
- NEXT: Server-side pagination for large lists, so reports stay fast as data grows.

## 3. User interface
- DONE: Phone tables read as labelled cards; label and value aligned in two columns.
- DONE: Consistent control height (44 px) and brand colours; one primary action per area.
- DONE: Browser autofill keeps the theme colours.
- NEXT: Form validation summary at the top of each form, with messages linked to fields (WCAG 3.3.1 and 3.3.3).
- NEXT: Loading placeholders instead of blank areas while data loads.
- NEXT: Empty states that say what to do next, on every list.

## 4. Speed and reliability
- DONE: Admin screens and the spreadsheet library load only when needed.
- NEXT: Offline notice and retry for every save action.
- NEXT: Automated browser tests (Playwright) for sign-in, account creation and registration, run before each release.

## 5. Compliance and operations
- NEXT: Name a data protection officer and write a breach-response procedure (NDPA 2023).
- NEXT: Monthly backup restore test, recorded in the audit log.
- NEXT: Data subject access request workflow: identify, export and correct a person's records.

## Priority order
1. Invitation emails and MFA for administrators.
2. Session-expiry handling and form summaries.
3. Access logging and the outreach summary report.
4. Automated browser tests.
