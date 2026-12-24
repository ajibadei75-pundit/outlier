# Administrator roles and account control

## Roles
- **Super administrator (super_admin):** the owner of the system. Full control, including creating, changing, suspending, revoking and restoring administrators.
- **Administrator (admin):** runs the system day to day. Has every super administrator screen (staff accounts, outreach, exports, inventory, audit log, patient registration) except managing other administrators.
- **Staff roles:** clinical, pharmacy, inventory, registration and outreach roles, each limited to its own work.

## Who can do what
| Action | Super administrator | Administrator |
|---|---|---|
| Create staff accounts, assign roles and departments | Any role | Staff roles only |
| Reset a password | Any account | Staff accounts |
| Suspend (reversible) | Any account | Staff accounts |
| Revoke (permanent until restored) | Any account | Staff accounts |
| Reactivate a suspended account | Any account | Staff accounts |
| Restore a revoked account | Yes | No |
| Create or manage administrators | Yes | No |
| Outreach, exports, inventory, audit log | Yes | Yes |
| Clinical records (diagnoses, results) | No (clinical staff only) | No (clinical staff only) |

Clinical records are kept from both administrator roles on purpose: the clinical rules protect patients, and administrators manage the system, not the care.

## Safeguards
- All changes go through the server function `create-staff`, which checks the caller's role on every request.
- Staff records cannot be edited directly from the browser. The database blocks it.
- Nobody can change their own role or status from the staff screen; use My account for your own password.
- Suspending or revoking requires a reason of at least five characters, recorded in the audit log.
- The database refuses any change that would leave no active super administrator.
- A suspended or revoked account is signed out and cannot sign in. Its sessions are ended and it is blocked from issuing new sign-ins.

## How to add an administrator
Only the super administrator can do this. Open **Staff accounts**, create the account with the role **Administrator**, and give the temporary password privately. The new administrator changes it at first sign-in.

## Multiple super administrators
- Any active super administrator can create another super administrator, or change a staff or administrator account to super administrator. The screen asks for confirmation first.
- Any super administrator can suspend, revoke or restore another super administrator. Nobody can change their own role or status from the staff screen.
- The database always keeps at least one active super administrator. The last one cannot be removed, suspended or revoked.

## Deleting an account
- Only the super administrator can delete an account, and the screen asks for the person's email address to confirm.
- Deletion is allowed only when the account has no recorded work (patients registered, records entered, prescriptions, consultations, notifications sent, or audit history). Those links protect patient history, so an account with work must be revoked instead.
- The last active super administrator cannot be deleted.
