// Deploy: supabase functions deploy create-staff
// Staff account management. All permission checks happen here, on the server.
//  - super_admin: full control, including other admins and super administrators.
//  - admin: manages all other staff (not admins or super administrators).
// The service key is supplied by Supabase on the server and is never sent to the browser.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const ADMIN_ROLES = ['super_admin', 'admin'];
const STAFF_ROLES = ['registration_officer','nursing_officer','laboratory_officer','tb_screening_officer',
  'cervical_screening_officer','family_planning_officer','doctor','optometrist','dental_officer',
  'pharmacist','inventory_officer','outreach_coordinator'];
const ALL_ROLES = [...ADMIN_ROLES, ...STAFF_ROLES];
const FOREVER = '876000h';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function tempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint32Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}
const cleanDept = (v: unknown) => (String(v ?? '').trim().slice(0, 80) || null);
const cleanReason = (v: unknown) => String(v ?? '').trim().slice(0, 300);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const caller = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const admin = createClient(url, service);

  const { data: { user }, error: authErr } = await caller.auth.getUser();
  if (!user) return json({ error: 'Session check failed: ' + (authErr?.message ?? 'no user') + '. Sign out and sign in again.' }, 401);

  const { data: me, error: meErr } = await admin.from('profiles').select('id,role,status,email').eq('id', user.id).maybeSingle();
  if (meErr) return json({ error: 'Account check failed: ' + meErr.message }, 500);
  if (!me) return json({ error: `No staff profile found for ${user.email ?? 'this sign-in'}. Ask the super administrator to check the account.` }, 403);
  if (me.status !== 'active') return json({ error: 'Your account is not active. Contact the super administrator.' }, 403);
  if (!ADMIN_ROLES.includes(me.role)) return json({ error: `Your role (${me.role}) cannot manage staff accounts.` }, 403);
  const isSuper = me.role === 'super_admin';

  const body = await req.json().catch(() => null);
  if (!body) return json({ error: 'Invalid request.' }, 400);
  const audit = (action: string, target: string) =>
    admin.from('audit_logs').insert({ actor: user.id, action, target });

  // Load a target and check that the caller may act on it
  async function target(id: unknown) {
    if (!id) return { error: json({ error: 'Choose an account first.' }, 400) };
    const { data: t } = await admin.from('profiles').select('id,role,status,email,full_name').eq('id', String(id)).maybeSingle();
    if (!t) return { error: json({ error: 'Account not found.' }, 404) };
    if (t.id === me.id) return { error: json({ error: 'This action cannot be applied to your own account here. Use My account.' }, 400) };
    if (ADMIN_ROLES.includes(t.role) && !isSuper) {
      return { error: json({ error: 'Only the super administrator can manage administrator accounts.' }, 403) };
    }
    return { t };
  }

  // ----- create a staff account -----
  if (body.action === 'create') {
    const email = String(body.email ?? '').trim().toLowerCase();
    const full_name = String(body.full_name ?? '').trim().slice(0, 120);
    const role = String(body.role ?? '');
    if (!/^\S+@\S+\.\S+$/.test(email)) return json({ error: 'Enter a valid email address.' }, 400);
    if (!full_name) return json({ error: 'Enter the full name.' }, 400);
    if (!ALL_ROLES.includes(role)) return json({ error: 'Choose a valid role.' }, 400);
    if (ADMIN_ROLES.includes(role) && !isSuper) return json({ error: 'Only the super administrator can create administrator accounts.' }, 403);

    const pw = tempPassword();
    const { data, error } = await admin.auth.admin.createUser({ email, password: pw, email_confirm: true });
    if (error) return json({ error: error.message.includes('already') ? 'An account with this email already exists.' : error.message }, 400);
    const { error: pe } = await admin.from('profiles').insert({
      id: data.user.id, email, full_name, role, department: cleanDept(body.department),
      must_change_password: true, status: 'active',
    });
    if (pe) { await admin.auth.admin.deleteUser(data.user.id); return json({ error: pe.message }, 400); }
    await audit('staff_created', `${email} (${role})`);
    return json({ email, temporary_password: pw });
  }

  // ----- assign a role and department -----
  if (body.action === 'set_role') {
    const role = String(body.role ?? '');
    if (!ALL_ROLES.includes(role)) return json({ error: 'Choose a valid role.' }, 400);
    if (ADMIN_ROLES.includes(role) && !isSuper) return json({ error: 'Only the super administrator can grant administrator roles.' }, 403);
    const r = await target(body.user_id); if (r.error) return r.error;
    if (r.t.status === 'revoked') return json({ error: 'Restore this account before changing its role.' }, 400);
    const { error } = await admin.from('profiles').update({ role, department: cleanDept(body.department) }).eq('id', r.t.id);
    if (error) return json({ error: error.message }, 400);
    await audit('role_changed', `${r.t.email}: ${r.t.role} -> ${role}`);
    return json({ ok: true });
  }

  // ----- reset to a new temporary password -----
  if (body.action === 'reset_password') {
    const r = await target(body.user_id); if (r.error) return r.error;
    const pw = tempPassword();
    const { error } = await admin.auth.admin.updateUserById(r.t.id, { password: pw });
    if (error) return json({ error: error.message }, 400);
    await admin.from('profiles').update({ must_change_password: true }).eq('id', r.t.id);
    await audit('password_reset', r.t.email);
    return json({ email: r.t.email, temporary_password: pw });
  }

  // ----- suspend (reversible) or revoke (permanent until a super administrator restores) -----
  if (body.action === 'suspend' || body.action === 'revoke') {
    const reason = cleanReason(body.reason);
    if (reason.length < 5) return json({ error: 'Give a short reason (at least 5 characters). It is recorded in the audit log.' }, 400);
    const r = await target(body.user_id); if (r.error) return r.error;
    if (r.t.status === 'revoked') return json({ error: 'This account is already revoked.' }, 400);
    const status = body.action === 'suspend' ? 'suspended' : 'revoked';
    const { error } = await admin.from('profiles').update({
      status, status_reason: reason, status_changed_at: new Date().toISOString(), status_changed_by: me.id,
    }).eq('id', r.t.id);
    if (error) return json({ error: error.message }, 400); // database refuses to remove the last super administrator
    await admin.auth.admin.updateUserById(r.t.id, { ban_duration: FOREVER }); // no new sign-ins or token refreshes
    await audit(status === 'suspended' ? 'account_suspended' : 'account_revoked', `${r.t.email}: ${reason}`);
    return json({ ok: true });
  }

  // ----- reactivate a suspended account (any admin); a revoked account needs the super administrator -----
  if (body.action === 'reactivate') {
    const r = await target(body.user_id); if (r.error) return r.error;
    if (r.t.status === 'active') return json({ error: 'This account is already active.' }, 400);
    if (r.t.status === 'revoked' && !isSuper) return json({ error: 'Only the super administrator can restore a revoked account.' }, 403);
    const { error } = await admin.from('profiles').update({
      status: 'active', status_reason: null, status_changed_at: new Date().toISOString(), status_changed_by: me.id,
    }).eq('id', r.t.id);
    if (error) return json({ error: error.message }, 400);
    await admin.auth.admin.updateUserById(r.t.id, { ban_duration: 'none' });
    await audit('account_reactivated', r.t.email);
    return json({ ok: true });
  }

  // ----- delete: removes the account. If it has recorded work, it is archived instead:
  //       personal details are removed, access is blocked, and clinical/audit records stay linked. -----
  if (body.action === 'delete') {
    if (!isSuper) return json({ error: 'Only the super administrator can delete accounts.' }, 403);
    const r = await target(body.user_id); if (r.error) return r.error;
    if (r.t.role === 'super_admin' && r.t.status === 'active') {
      const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true })
        .eq('role', 'super_admin').eq('status', 'active').neq('id', r.t.id);
      if (!count) return json({ error: 'This is the last active super administrator. Add another one before deleting this account.' }, 400);
    }
    const { error: delErr } = await admin.from('profiles').delete().eq('id', r.t.id);
    if (!delErr) {
      await admin.auth.admin.deleteUser(r.t.id);
      await audit('account_deleted', r.t.email);
      return json({ ok: true, archived: false });
    }
    // Recorded work exists: archive. The profile row stays so patient history keeps its links.
    const removedEmail = `archived-${r.t.id}@removed.invalid`;
    const { error: arErr } = await admin.from('profiles').update({
      full_name: 'Archived staff member', email: removedEmail, department: null, role: r.t.role,
      status: 'revoked', status_reason: 'Account deleted by the super administrator', status_changed_at: new Date().toISOString(),
      status_changed_by: me.id, must_change_password: false,
    }).eq('id', r.t.id);
    if (arErr) return json({ error: arErr.message }, 400);
    await admin.auth.admin.updateUserById(r.t.id, { email: removedEmail, ban_duration: FOREVER });
    await audit('account_archived', r.t.email);
    return json({ ok: true, archived: true });
  }

  return json({ error: 'Unknown action.' }, 400);
});
