// Deploy: supabase functions deploy patient-report
// Runs with the caller's own token, so row-level security decides what the report may contain.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

// Standard PDF fonts only support Latin characters; replace anything else safely.
const clean = (s: unknown) => String(s ?? '-').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '?');
const fmt = (d: string | null) => (d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', dateStyle: 'medium', timeStyle: 'short' }) : '-');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const db = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });

  const { data: { user } } = await db.auth.getUser();
  if (!user) return json({ error: 'Unauthenticated' }, 401);

  const { data: me } = await db.from('profiles').select('role,full_name,is_active').eq('id', user.id).maybeSingle();
  if (!me || !me.is_active || me.role !== 'doctor') return json({ error: 'Forbidden' }, 403);

  const body = await req.json().catch(() => null);
  const code = String(body?.code ?? '').toUpperCase();
  if (!/^(OMC|MU)-\d{4}-\d{6}$/.test(code)) return json({ error: 'Invalid Patient ID' }, 400);

  const { data: p } = await db.from('patients').select('*').eq('patient_code', code).maybeSingle();
  if (!p) return json({ error: 'Not found' }, 404);

  const [nr, dr, cons, rx, corr, camp] = await Promise.all([
    db.from('nursing_records').select('*').eq('patient_id', p.id).order('recorded_at', { ascending: false }).limit(5),
    db.from('department_records').select('*').eq('patient_id', p.id).order('recorded_at', { ascending: false }),
    db.from('consultations').select('*').eq('patient_id', p.id).order('created_at', { ascending: false }).limit(10),
    db.from('prescriptions').select('*, prescription_items(*)').eq('patient_id', p.id).order('created_at', { ascending: false }).limit(10),
    db.from('consultation_corrections').select('*'),
    p.outreach_id ? db.from('outreach_campaigns').select('name,code').eq('id', p.outreach_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0.0, 0.282, 0.565), teal = rgb(0.408, 0.690, 0.094), grey = rgb(0.39, 0.45, 0.52);
  const W = 595.28, H = 841.89, M = 50, CW = W - 2 * M;
  let page = pdf.addPage([W, H]);
  let y = H - 60;

  const newPage = () => { page = pdf.addPage([W, H]); y = H - 60; };
  const ensure = (h: number) => { if (y - h < 70) newPage(); };
  const wrap = (s: string, f: any, size: number, maxW: number) => {
    const out: string[] = [];
    for (const paragraph of clean(s).split('\n')) {
      let line = '';
      for (const w of paragraph.split(/\s+/)) {
        const t = line ? line + ' ' + w : w;
        if (line && f.widthOfTextAtSize(t, size) > maxW) { out.push(line); line = w; } else line = t;
      }
      out.push(line);
    }
    return out;
  };
  const para = (s: string, o: { f?: any; size?: number; color?: any; indent?: number } = {}) => {
    const f = o.f ?? font, size = o.size ?? 10, x = M + (o.indent ?? 0);
    for (const l of wrap(s, f, size, CW - (o.indent ?? 0))) {
      ensure(size + 5);
      page.drawText(l, { x, y, size, font: f, color: o.color ?? rgb(0.08, 0.15, 0.23) });
      y -= size + 5;
    }
  };
  const heading = (s: string) => {
    y -= 10; ensure(30);
    para(s.toUpperCase(), { f: bold, size: 11, color: navy });
    page.drawLine({ start: { x: M, y: y + 6 }, end: { x: W - M, y: y + 6 }, thickness: 0.6, color: teal });
    y -= 4;
  };
  const kv = (k: string, v: unknown) => para(`${k}: ${v ?? '-'}`);
  const details = (d: Record<string, unknown>) => Object.entries(d || {}).forEach(([k, v]) => para(`${k.replace(/_/g, ' ')}: ${v}`, { indent: 12, size: 9.5 }));

  para('OUTLIER MEDICAL CONSULT', { f: bold, size: 16, color: navy });
  para('Patient clinical report', { size: 11, color: grey });
  y -= 6;
  para(p.patient_code, { f: bold, size: 18, color: navy });
  para(p.full_name, { f: bold, size: 12 });

  heading('Patient information');
  kv('Sex', p.sex);
  kv('Date of birth', p.date_of_birth);
  kv('Phone', p.phone);
  kv('Address', p.address);
  kv('Community', p.community);
  kv('Outreach', camp.data ? `${camp.data.name} (${camp.data.code})` : null);
  kv('Registered', fmt(p.created_at));
  kv('Consent recorded', p.consent_at ? `${fmt(p.consent_at)} (${p.consent_version})` : 'Not recorded');
  if (p.flagged_duplicate) para('Flagged for duplicate review.', { color: rgb(0.5, 0.2, 0) });

  heading('Nursing vitals');
  if (!(nr.data || []).length) para('No nursing vitals recorded. This is incomplete, not a normal finding.', { color: rgb(0.5, 0.2, 0) });
  (nr.data || []).forEach((r: any) => para(`${fmt(r.recorded_at)}: BP ${r.systolic ?? '-'}/${r.diastolic ?? '-'}, Temp ${r.temperature ?? '-'} C, Pulse ${r.pulse ?? '-'}, SpO2 ${r.spo2 ?? '-'}%, BMI ${r.bmi ?? '-'}`));

  heading('Departmental findings');
  const names: Record<string, string> = { nursing: 'Nursing', laboratory: 'Laboratory', tb: 'TB Screening', cervical: 'Cervical Screening', family_planning: 'Family Planning', optometry: 'Optometry', dental: 'Dental' };
  if (!(dr.data || []).length) para('No departmental records.');
  for (const r of dr.data || []) {
    para(`${names[r.department] ?? r.department} - ${fmt(r.recorded_at)}${r.is_sensitive ? ' [SENSITIVE]' : ''}${r.corrects_id ? ' [CORRECTION]' : ''}`, { f: bold, size: 10 });
    para(r.summary || '', { indent: 12 });
    details(r.details);
    if (r.remarks) para(`Remarks: ${r.remarks}`, { indent: 12, size: 9.5 });
  }

  heading('Consultations');
  if (!(cons.data || []).length) para('No consultations recorded.');
  for (const c of cons.data || []) {
    para(`${fmt(c.created_at)} - ${c.status === 'final' ? 'Finalised' : 'Draft'}`, { f: bold, size: 10 });
    kv('Chief complaint', c.chief_complaint);
    kv('Observation', c.observation);
    kv('Diagnosis', c.diagnosis);
    kv('Treatment', c.treatment);
    kv('Referral', c.referral);
    kv('Follow-up', c.follow_up_date);
    (corr.data || []).filter((x: any) => x.consultation_id === c.id).forEach((x: any) =>
      para(`Correction ${fmt(x.created_at)}: ${x.reason}${x.corrected_diagnosis ? ' | Diagnosis: ' + x.corrected_diagnosis : ''}${x.corrected_treatment ? ' | Treatment: ' + x.corrected_treatment : ''}`, { indent: 12, size: 9.5 }));
  }

  heading('Prescriptions and dispensing');
  if (!(rx.data || []).length) para('No prescriptions.');
  for (const r of rx.data || []) {
    para(`${r.reference} - ${r.status.toUpperCase()} - ${fmt(r.created_at)}`, { f: bold, size: 10 });
    for (const i of r.prescription_items || []) {
      para(`${i.medication} ${i.strength ?? ''} | ${[i.dosage, i.frequency, i.route, i.duration].filter(Boolean).join(', ')} | Dispensed ${i.quantity_dispensed}/${i.quantity_prescribed} | ${i.status}`, { indent: 12, size: 9.5 });
    }
  }

  const pages = pdf.getPages();
  pages.forEach((pg, idx) => {
    pg.drawLine({ start: { x: M, y: 48 }, end: { x: W - M, y: 48 }, thickness: 0.5, color: grey });
    pg.drawText('CONFIDENTIAL. For authorised clinical use only.', { x: M, y: 34, size: 8, font, color: grey });
    pg.drawText(`Generated by ${clean(me.full_name)} on ${fmt(new Date().toISOString())} | Page ${idx + 1} of ${pages.length}`, { x: M, y: 24, size: 7.5, font, color: grey });
  });

  await db.from('audit_logs').insert({ actor: user.id, action: 'report_pdf', target: code });
  const bytes = await pdf.save();
  return new Response(bytes, { headers: { ...cors, 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${code}.pdf"` } });
});
