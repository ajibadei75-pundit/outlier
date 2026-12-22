// Deploy: supabase functions deploy backup-run
// Encrypted, consistent backups of clinical and administrative data.
// Requires the secret BACKUP_KEY (base64 of 32 random bytes), set in Supabase:
//   Project Settings > Edge Functions > Secrets. It is never stored in code or in the bucket.
// Super administrator only. Keeps the newest 30 backups.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const BUCKET = 'backups';
const KEEP = 30;
const MAGIC = new TextEncoder().encode('OMCBK1'); // file header: identifies an Outlier Medical Consult backup, format version 1
const TABLES = ['outreach_campaigns','profiles','patients','encounters','nursing_records','consultations','consultation_corrections',
  'department_records','prescriptions','prescription_items','inventory_items','stock_movements','audit_logs'];

function b64ToBytes(s: string): Uint8Array { const bin = atob(s); return Uint8Array.from(bin, (c) => c.charCodeAt(0)); }

async function encrypt(plain: Uint8Array, keyB64: string): Promise<Uint8Array> {
  const raw = b64ToBytes(keyB64);
  if (raw.length !== 32) throw new Error('BACKUP_KEY must be 32 random bytes encoded in base64.');
  const key = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  const out = new Uint8Array(MAGIC.length + iv.length + ct.length);
  out.set(MAGIC, 0); out.set(iv, MAGIC.length); out.set(ct, MAGIC.length + iv.length);
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const caller = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const admin = createClient(url, service);

  const { data: { user } } = await caller.auth.getUser();
  if (!user) return json({ error: 'Please sign in again.' }, 401);
  const { data: me } = await admin.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
  if (!me || me.status !== 'active' || me.role !== 'super_admin') return json({ error: 'Only the super administrator can run backups.' }, 403);

  const body = await req.json().catch(() => ({}));

  if (body.action === 'list') {
    const { data, error } = await admin.storage.from(BUCKET).list('', { limit: KEEP, sortBy: { column: 'name', order: 'desc' } });
    if (error) return json({ error: error.message }, 500);
    return json({ backups: (data || []).filter((f) => f.name.endsWith('.omcbk')).map((f) => ({
      name: f.name, size: f.metadata?.size ?? null, created: f.created_at ?? f.updated_at })) });
  }

  if (body.action !== 'run') return json({ error: 'Unknown action.' }, 400);
  const keyB64 = Deno.env.get('BACKUP_KEY');
  if (!keyB64) return json({ error: 'Backups are not configured yet: the BACKUP_KEY secret is missing.' }, 500);

  // Read every table page by page, so large tables are complete and memory stays bounded
  const data: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  for (const t of TABLES) {
    // Stable paging by primary key: every row is read exactly once, even while the system is in use
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data: page, error } = await admin.from(t).select('*').order('id', { ascending: true }).range(from, from + 999);
      if (error) return json({ error: `Backup stopped at ${t}: ${error.message}` }, 500);
      rows.push(...(page || []));
      if ((page || []).length < 1000) break;
    }
    data[t] = rows; counts[t] = rows.length;
  }

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
  const payload = new TextEncoder().encode(JSON.stringify({ format: 'omc-backup-v1', created_at: new Date().toISOString(), created_by: user.id, counts, tables: data }));
  let sealed: Uint8Array;
  try { sealed = await encrypt(payload, keyB64); } catch (e) { return json({ error: (e as Error).message }, 500); }

  const file = `omc-${stamp}.omcbk`;
  const { error: upErr } = await admin.storage.from(BUCKET).upload(file, sealed, { contentType: 'application/octet-stream', upsert: false });
  if (upErr) return json({ error: upErr.message }, 500);

  // Keep the newest KEEP backups; older ones are removed
  const { data: all } = await admin.storage.from(BUCKET).list('', { limit: 1000, sortBy: { column: 'name', order: 'desc' } });
  const old = (all || []).filter((f) => f.name.endsWith('.omcbk')).slice(KEEP).map((f) => f.name);
  if (old.length) await admin.storage.from(BUCKET).remove(old);

  await admin.from('audit_logs').insert({ actor: user.id, action: 'backup_created', target: `${file} (${Object.values(counts).reduce((a, b) => a + b, 0)} records)` });
  return json({ file, bytes: sealed.length, counts, removed_old: old.length });
});
