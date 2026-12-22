/* =====================================================================
   OUTLIER MEDICAL CONSULT - application logic (v2)
   Security note: only the public anon key lives here. Access control is
   enforced by Row-Level Security and by the database functions.
   ===================================================================== */
const SUPABASE_URL = 'https://axlvaoqstafnhidzquar.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF4bHZhb3FzdGFmbmhpZHpxdWFyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc4OTE2NTgsImV4cCI6MjExMzQ2NzY1OH0.ZbsAuJCzzI3p3GKFYseegWAoRB4MtV76-_qBuXW-Qtc';
// Remember me: persistent storage only when the user ticked the box; otherwise the session ends with the browser tab.
const muStorage = {
  getItem: k => localStorage.getItem(k) ?? sessionStorage.getItem(k),
  setItem: (k, v) => (localStorage.getItem('mu-remember') === '1' ? localStorage : sessionStorage).setItem(k, v),
  removeItem: k => { localStorage.removeItem(k); sessionStorage.removeItem(k); },
};
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storage: muStorage, persistSession: true } });

const isAdminRole = r => r === 'super_admin' || r === 'admin';
const CLINICAL = ['nursing_officer','laboratory_officer','tb_screening_officer','cervical_screening_officer',
  'family_planning_officer','doctor','optometrist','dental_officer'];
const ROLE_LABELS = {super_admin:'Super Admin',registration_officer:'Registration Officer',nursing_officer:'Nursing Officer',
  laboratory_officer:'Laboratory Officer',tb_screening_officer:'TB Screening Officer',cervical_screening_officer:'Cervical Screening Officer',
  family_planning_officer:'Family Planning Officer',doctor:'Medical Officer / Doctor',optometrist:'Optometrist',
  dental_officer:'Dental Officer',pharmacist:'Pharmacist',inventory_officer:'Inventory Officer',outreach_coordinator:'Outreach Coordinator'};
const ROLE_ICON_LIST = [
  ['Family Planning','heart-handshake'],['Medical Unit','stethoscope'],['Laboratory','flask-conical'],
  ['Nursing','activity'],['TB Screening','wind'],['Cervical Screening','microscope'],['Optometry','eye'],
  ['Dental','smile'],['Pharmacy','pill']];

/* Access per route (UI guard; database policies are the real enforcement) */
const ACCESS = {
  '/register': ['super_admin','registration_officer'],
  '/search': ['super_admin','registration_officer','outreach_coordinator',...CLINICAL],
  '/patient': ['super_admin','registration_officer','outreach_coordinator',...CLINICAL,'pharmacist'],
  '/nursing': ['nursing_officer','super_admin'],
  '/consult': ['doctor'],
  '/pharmacy': ['pharmacist','doctor','super_admin'],
  '/inventory': ['inventory_officer','super_admin'],
  '/staff': ['super_admin'],
  '/audit': ['super_admin'],
};
const NAV = [
  {href:'#/dashboard',label:'Dashboard',icon:'layout-dashboard',roles:null},
  {href:'#/register',label:'Register Patient',icon:'user-plus',roles:ACCESS['/register']},
  {href:'#/search',label:'Find Patient',icon:'search',roles:ACCESS['/search']},
  {href:'#/pharmacy',label:'Pharmacy',icon:'pill',roles:ACCESS['/pharmacy']},
  {href:'#/inventory',label:'Inventory',icon:'package',roles:ACCESS['/inventory']},
  {href:'#/notifications',label:'Notifications',icon:'bell',roles:null},
  {href:'#/staff',label:'Staff Accounts',icon:'users',roles:ACCESS['/staff']},
  {href:'#/audit',label:'Audit Log',icon:'shield-check',roles:ACCESS['/audit']},
];

/* ---------- utilities ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = d => d ? new Date(d).toLocaleString('en-GB', {timeZone:'Africa/Lagos', dateStyle:'medium', timeStyle:'short'}) : '—';
const fmtD = d => d ? new Date(d + (String(d).length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-GB', {timeZone:'Africa/Lagos', dateStyle:'medium'}) : '—';
const icons = () => window.lucide && lucide.createIcons();
const go = h => { location.hash = h; };
let me = null;

function toast(text, type = 'ok') {
  const box = $('#toasts');
  const t = document.createElement('div');
  t.className = 'toast ' + (type === 'err' ? 'err' : '');
  t.textContent = text;
  box.appendChild(t);
  setTimeout(() => t.remove(), 4000);
}
async function audit(action, target) {
  await sb.from('audit_logs').insert({ action, target: String(target ?? '') });
}
function errMsg(e) { return e?.message ? e.message.replace(/^.*?: /, '') : 'Something went wrong. Please try again.'; }

/* ---------- theme (light / dark / system) ---------- */
const mq = matchMedia('(prefers-color-scheme: dark)');
// Older Safari and Android browsers only support addListener; use whichever exists
function onMedia(m, fn) { if (m.addEventListener) m.addEventListener('change', fn); else if (m.addListener) m.addListener(fn); }
function applyTheme(pref) {
  localStorage.setItem('mu-theme', pref);
  const resolved = pref === 'system' ? (mq.matches ? 'dark' : 'light') : pref;
  document.documentElement.dataset.theme = resolved;
  $$('.theme-seg button').forEach(b => b.classList.toggle('on', b.dataset.pref === pref));
}
function themeToggle() {
  return `<div class="theme-seg no-print" role="group" aria-label="Theme">
    <button data-pref="light" aria-label="Light mode"><i data-lucide="sun"></i><span class="txt">Day</span></button>
    <button data-pref="dark" aria-label="Dark mode"><i data-lucide="moon"></i><span class="txt">Night</span></button>
    <button data-pref="system" aria-label="System theme"><i data-lucide="monitor"></i><span class="txt">Auto</span></button>
  </div>`;
}
function wireTheme() {
  $$('.theme-seg button').forEach(b => b.onclick = () => applyTheme(b.dataset.pref));
  applyTheme(localStorage.getItem('mu-theme') || 'system');
}
onMedia(mq, () => { if ((localStorage.getItem('mu-theme') || 'system') === 'system') applyTheme('system'); });

/* ---------- layouts ---------- */

function closeMenu() { $('#side')?.classList.remove('open'); $('#backdrop')?.classList.remove('show'); }


const kpi = (icon, value, label) => `<div class="card kpi"><div class="icon"><i data-lucide="${icon}"></i></div><div class="value">${value}</div><div class="label-text">${label}</div></div>`;
const empty = (icon, text) => `<div class="empty"><i data-lucide="${icon}"></i><p>${text}</p></div>`;
const badge = (text, cls = '') => `<span class="badge ${cls}">${esc(text)}</span>`;

/* ---------- ROUTER ---------- */
async function route() {
  const raw = location.hash.slice(1) || '/';
  // In-page anchors on the welcome page (#about, #departments, #contact) scroll; they are not routes
  if (!raw.startsWith('/') || raw.startsWith('/#')) {
    const el = document.getElementById(raw.replace(/^\/?#?/, ''));
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (!raw.startsWith('/')) return go('#/');
  }
  const [path, qs] = raw.split('?');
  window.__q = new URLSearchParams(qs || '');
  // Public pages draw at once, without waiting for the network
  if (path === '/' || path === '') return welcome();
  // Sign-in check with a time limit, so a slow connection never leaves the screen blank
  let session = null;
  try {
    const timed = new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 8000));
    ({ data: { session } } = await Promise.race([sb.auth.getSession(), timed]));
  } catch (e) {
    if (path !== '/login') { return login('The connection is slow. Please check your connection and try again.'); }
  }

  if (path === '/' || path === '') return welcome();
  if (path === '/login') return session ? go('#/dashboard') : login();
  if (!session) return go('#/login');

  // Reuse the loaded profile on page changes; it is refreshed on sign-in and on full reload
  const p = (me && me.id === session.user.id) ? me : (await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle()).data;
  if (!p || !p.is_active) {
    await sb.auth.signOut();
    return login('This account is suspended or revoked, or is not set up. Please contact your administrator.');
  }
  me = p;
  if (p.must_change_password) return path === '/changepw' ? changePw() : go('#/changepw');
  if (path === '/changepw') return go('#/dashboard');

  if (ACCESS[path] && !ACCESS[path].includes(p.role)) return denied();
  const pages = {
    '/dashboard': dashboard, '/register': register, '/search': search, '/patient': patient,
    '/nursing': nursing, '/consult': consult, '/pharmacy': pharmacy, '/inventory': inventory,
    '/notifications': notifications, '/staff': staff, '/audit': audit_page,
  };
  Object.assign(pages, window.MU_PAGES || {});
  if (!pages[path]) return go('#/dashboard');
  closeMenu();
  await pages[path]();
  icons();
}
window.addEventListener('hashchange', route);

function denied() {
  shell('Access restricted', `<div class="card empty"><i data-lucide="lock"></i><h2>Access restricted</h2><p>Your role does not have permission to open this page.</p><a class="btn" href="#/dashboard">Back to dashboard</a></div>`);
}

/* ---------- WELCOME (public) ---------- */

/* ---------- LOGIN ---------- */

/* ---------- FIRST LOGIN PASSWORD ---------- */
function changePw() {
  shell('Set new password', `
  <div class="card" style="max-width:480px;margin:2rem auto">
    <h2>Set your new password</h2>
    <p class="muted">For security, you must change your temporary password before continuing. Use at least 10 characters.</p>
    <form id="pf">
      <div class="field"><label for="np">New password</label><input id="np" type="password" minlength="10" required autocomplete="new-password"></div>
      <div class="field"><label for="cp">Confirm password</label><input id="cp" type="password" minlength="10" required autocomplete="new-password"></div>
      <button class="btn btn-block">Save and continue</button><div id="out"></div>
    </form></div>`);
  $('#pf').onsubmit = async e => {
    e.preventDefault();
    if ($('#np').value !== $('#cp').value) return $('#out').innerHTML = `<div class="alert err">Passwords do not match.</div>`;
    const { error } = await sb.auth.updateUser({ password: $('#np').value });
    if (error) return $('#out').innerHTML = `<div class="alert err">${esc(error.message)}</div>`;
    await sb.from('profiles').update({ must_change_password: false }).eq('id', me.id);
    me.must_change_password = false;
    await audit('password_changed', me.email);
    go('#/dashboard');
  };
}

/* ---------- DASHBOARD ---------- */

/* ---------- REGISTRATION ---------- */

/* ---------- FIND PATIENT ---------- */
function search() {
  shell('Find patient', `
  <div class="page-head"><div><h1>Find patient</h1><p>Enter the permanent Patient ID, for example OMC-2026-000125. Older MU- IDs also work.</p></div></div>
  <div class="card"><form id="sf" style="display:flex;gap:.6rem;flex-wrap:wrap;align-items:flex-end">
    <div class="field" style="flex:1;min-width:240px;margin:0"><label for="sid">Patient ID</label><input id="sid" placeholder="OMC-YYYY-000000" required autocomplete="off"></div>
    <button class="btn">Search</button></form><div id="res"></div></div>`);
  $('#sf').onsubmit = async e => {
    e.preventDefault();
    const code = $('#sid').value.trim().toUpperCase();
    const { data, error } = await sb.from('patients').select('id, patient_code').eq('patient_code', code).maybeSingle();
    if (error) return $('#res').innerHTML = `<div class="alert err">${esc(errMsg(error))}</div>`;
    if (!data) return $('#res').innerHTML = `<div class="alert warn">No patient found with that ID. Check the ID and try again.</div>`;
    go('#/patient?code=' + encodeURIComponent(data.patient_code));
  };
}

/* ---------- PATIENT PROFILE (consolidated view, limited by role) ---------- */
async function loadPatient() {
  const code = window.__q.get('code');
  if (!code) return null;
  const { data } = await sb.from('patients').select('*').eq('patient_code', code).maybeSingle();
  return data;
}


/* ---------- NURSING ---------- */
async function nursing() {
  const p = await loadPatient();
  if (!p) return shell('Nursing', empty('search-x', 'Open a patient from Find Patient first.') + `<div style="text-align:center"><a class="btn" href="#/search">Find patient</a></div>`);
  const f = (n, label, type = 'number', step = '1', extra = '') => `<div class="field"><label for="${n}">${label}</label><input id="${n}" name="${n}" type="${type}" step="${step}" ${extra}></div>`;
  shell('Nursing vitals', `
  <div class="patient-banner"><div><small>Patient ID</small><div class="pid" style="font-size:1.3rem">${esc(p.patient_code)}</div><div>${esc(p.full_name)} &middot; ${esc(p.sex)}</div></div></div>
  <div class="card"><form id="nf"><div class="form-grid">
    ${f('systolic','Systolic (mmHg)')}${f('diastolic','Diastolic (mmHg)')}
    ${f('temperature','Temperature (°C)','number','0.1')}${f('pulse','Pulse rate (bpm)')}
    ${f('resp_rate','Respiratory rate (/min)')}${f('spo2','Oxygen saturation (%)')}
    ${f('weight_kg','Weight (kg)','number','0.1')}${f('height_cm','Height (cm)','number','0.1')}
    <div class="field full"><label for="remarks">Remarks</label><textarea id="remarks" name="remarks"></textarea></div>
  </div>
  <div class="alert info">BMI is calculated automatically from weight and height.</div>
  <div style="display:flex;gap:.6rem;flex-wrap:wrap"><button class="btn" id="sv">Submit vitals</button><a class="btn btn-outline" href="#/patient?code=${encodeURIComponent(p.patient_code)}">Cancel</a></div>
  <div id="out"></div></form></div>`);

  $('#nf').onsubmit = async e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target).entries());
    const num = k => (v[k] === '' || v[k] == null) ? null : Number(v[k]);
    const w = num('weight_kg'), h = num('height_cm');
    const row = {
      systolic: num('systolic'), diastolic: num('diastolic'), temperature: num('temperature'), pulse: num('pulse'),
      resp_rate: num('resp_rate'), spo2: num('spo2'), weight_kg: w, height_cm: h,
      bmi: (w && h) ? Math.round((w / ((h / 100) ** 2)) * 10) / 10 : null, remarks: v.remarks || null,
    };
    $('#sv').disabled = true;
    const { data: enc, error: e1 } = await sb.from('encounters').insert({ patient_id: p.id }).select('id').single();
    if (e1) { $('#sv').disabled = false; return $('#out').innerHTML = `<div class="alert err">${esc(errMsg(e1))}</div>`; }
    const { error } = await sb.from('nursing_records').insert({ ...row, patient_id: p.id, encounter_id: enc.id });
    $('#sv').disabled = false;
    if (error) return $('#out').innerHTML = `<div class="alert err">${esc(errMsg(error))}</div>`;
    await audit('nursing_recorded', p.patient_code);
    toast('Vitals saved for ' + p.patient_code);
    go('#/patient?code=' + encodeURIComponent(p.patient_code));
  };
}

/* ---------- CONSULTATION + PRESCRIPTION (doctor) ---------- */
async function consult() {
  const p = await loadPatient();
  if (!p) return shell('Consultation', empty('search-x', 'Open a patient from Find Patient first.') + `<div style="text-align:center"><a class="btn" href="#/search">Find patient</a></div>`);

  const [{ data: draft }, { data: nr }] = await Promise.all([
    sb.from('consultations').select('*').eq('patient_id', p.id).eq('doctor_id', me.id).eq('status', 'draft').order('created_at', { ascending: false }).limit(1).maybeSingle(),
    sb.from('nursing_records').select('*').eq('patient_id', p.id).order('recorded_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  let encId = draft?.encounter_id || null, consId = draft?.id || null;
  const c = draft || {};

  const area = (n, label, val = '') => `<div class="field full"><label for="${n}">${label}</label><textarea id="${n}" name="${n}">${esc(val)}</textarea></div>`;
  shell('Consultation', `
  <div class="patient-banner"><div><small>Patient ID</small><div class="pid" style="font-size:1.3rem">${esc(p.patient_code)}</div><div>${esc(p.full_name)} &middot; ${esc(p.sex)}</div></div>
    <a class="btn btn-outline btn-sm" href="#/patient?code=${encodeURIComponent(p.patient_code)}" style="color:#fff;border-color:rgba(255,255,255,.4)">Full profile</a></div>
  ${nr ? `<div class="card"><h3>Latest vitals</h3><p class="num">BP ${nr.systolic ?? '—'}/${nr.diastolic ?? '—'} &middot; Temp ${nr.temperature ?? '—'} °C &middot; Pulse ${nr.pulse ?? '—'} &middot; SpO2 ${nr.spo2 ?? '—'}%</p></div>` : `<div class="incomplete">No nursing vitals recorded yet. Missing data is not treated as normal.</div>`}
  <div class="card section"><div class="card-head"><h2>Medical consultation</h2><span id="state">${draft ? badge('Draft saved','warn') : badge('New')}</span></div>
  <form id="cf"><div class="form-grid">
    <div class="field full"><label for="chief_complaint">Chief complaint</label><textarea id="chief_complaint" name="chief_complaint">${esc(c.chief_complaint || '')}</textarea></div>
    ${area('observation','Clinical observation', c.observation)}
    <div class="field"><label for="diagnosis">Diagnosis</label><input id="diagnosis" name="diagnosis" value="${esc(c.diagnosis || '')}"></div>
    <div class="field"><label for="follow_up_date">Follow-up date</label><input id="follow_up_date" name="follow_up_date" type="date" value="${esc(c.follow_up_date || '')}"></div>
    ${area('treatment','Treatment plan', c.treatment)}
    <div class="field"><label for="referral">Referral</label><input id="referral" name="referral" value="${esc(c.referral || '')}"></div>
    <div class="field"><label for="remarks">Additional remarks</label><input id="remarks" name="remarks" value="${esc(c.remarks || '')}"></div>
  </div>
  <div style="display:flex;gap:.6rem;flex-wrap:wrap"><button type="button" class="btn btn-outline" id="draft">Save draft</button><button type="button" class="btn btn-gold" id="fin">Finalise consultation</button></div>
  <div id="out"></div></form></div>

  <div class="card section"><div class="card-head"><h2>Prescription</h2><button type="button" class="btn btn-outline btn-sm" id="addrx"><i data-lucide="plus" style="width:16px;height:16px"></i> Add medicine</button></div>
    <div id="rxrows"></div>
    <div style="margin-top:.8rem"><button type="button" class="btn" id="sendrx">Submit prescription to Pharmacy</button></div>
    <div id="rxout"></div></div>`);

  const readValues = () => Object.fromEntries(['chief_complaint','observation','diagnosis','treatment','referral','remarks','follow_up_date']
    .map(k => [k, $('#' + k).value.trim() || null]));

  async function saveDraft(silent = false) {
    const row = { ...readValues(), patient_id: p.id, updated_at: new Date().toISOString() };
    if (!encId) {
      const { data: e, error } = await sb.from('encounters').insert({ patient_id: p.id }).select('id').single();
      if (error) throw error; encId = e.id;
    }
    row.encounter_id = encId;
    if (consId) {
      const { error } = await sb.from('consultations').update(row).eq('id', consId);
      if (error) throw error;
    } else {
      const { data, error } = await sb.from('consultations').insert({ ...row, status: 'draft' }).select('id').single();
      if (error) throw error; consId = data.id;
    }
    if (!silent) toast('Draft saved');
    $('#state').innerHTML = badge('Draft saved', 'warn');
  }

  $('#draft').onclick = async () => { try { await saveDraft(); } catch (e) { $('#out').innerHTML = `<div class="alert err">${esc(errMsg(e))}</div>`; } };
  $('#fin').onclick = async () => {
    if (!confirm('Finalise this consultation? A finalised record cannot be overwritten; corrections must be recorded separately.')) return;
    try {
      await saveDraft(true);
      const { error } = await sb.from('consultations').update({ status: 'final', updated_at: new Date().toISOString() }).eq('id', consId);
      if (error) throw error;
      await audit('consultation_finalised', p.patient_code);
      toast('Consultation finalised');
      go('#/patient?code=' + encodeURIComponent(p.patient_code));
    } catch (e) { $('#out').innerHTML = `<div class="alert err">${esc(errMsg(e))}</div>`; }
  };

  // Prescription builder
  const rxRow = i => `<div class="card rx-row" style="margin-bottom:.7rem;box-shadow:none">
    <div class="form-grid">
      <div class="field"><label>Medication *</label><input class="rx" data-k="medication" required></div>
      <div class="field"><label>Strength</label><input class="rx" data-k="strength"></div>
      <div class="field"><label>Dosage</label><input class="rx" data-k="dosage" placeholder="e.g. 2 tablets"></div>
      <div class="field"><label>Route</label><select class="rx" data-k="route"><option>Oral</option><option>Topical</option><option>Injection</option><option>Inhaled</option><option>Other</option></select></div>
      <div class="field"><label>Frequency</label><input class="rx" data-k="frequency" placeholder="e.g. 3 times daily"></div>
      <div class="field"><label>Duration</label><input class="rx" data-k="duration" placeholder="e.g. 5 days"></div>
      <div class="field"><label>Quantity *</label><input class="rx" data-k="quantity_prescribed" type="number" min="1" required></div>
      <div class="field"><label>Instructions</label><input class="rx" data-k="instructions"></div>
    </div>
    <button type="button" class="btn btn-outline btn-sm rm">Remove</button></div>`;
  const addRow = () => { $('#rxrows').insertAdjacentHTML('beforeend', rxRow()); icons(); };
  $('#addrx').onclick = addRow; addRow();
  $('#rxrows').onclick = e => { if (e.target.classList.contains('rm')) e.target.closest('.rx-row').remove(); };

  $('#sendrx').onclick = async () => {
    const rows = $$('.rx-row').map(r => {
      const o = {}; $$('.rx', r).forEach(i => o[i.dataset.k] = i.value.trim() || null); return o;
    }).filter(o => o.medication);
    if (!rows.length) return $('#rxout').innerHTML = `<div class="alert err">Add at least one medicine.</div>`;
    if (rows.some(r => !(Number(r.quantity_prescribed) > 0))) return $('#rxout').innerHTML = `<div class="alert err">Each medicine needs a quantity greater than zero.</div>`;
    try {
      if (!consId) await saveDraft(true);
      const { data: rx, error } = await sb.from('prescriptions').insert({ consultation_id: consId, patient_id: p.id }).select('id, reference').single();
      if (error) throw error;
      const { error: e2 } = await sb.from('prescription_items').insert(rows.map(r => ({ ...r, prescription_id: rx.id, quantity_prescribed: Number(r.quantity_prescribed) })));
      if (e2) throw e2;
      await audit('prescription_submitted', rx.reference);
      $('#rxrows').innerHTML = ''; addRow();
      $('#rxout').innerHTML = `<div class="alert ok">Prescription <b class="num">${esc(rx.reference)}</b> sent to Pharmacy.</div>`;
    } catch (e) { $('#rxout').innerHTML = `<div class="alert err">${esc(errMsg(e))}</div>`; }
  };
}

/* ---------- PHARMACY ---------- */
async function pharmacy() {
  const { data } = await sb.from('prescriptions').select('*, prescription_items(*)').in('status', ['pending','partial']).order('created_at', { ascending: true }).limit(100);
  const isPharm = me.role === 'pharmacist';
  const cards = (data || []).map(r => `
    <div class="card" style="margin-bottom:.8rem">
      <div class="card-head"><div><b class="num">${esc(r.reference)}</b> <span class="muted">&middot; ${fmt(r.created_at)}</span><br><span class="pid">${esc(r.patient_code)}</span> ${esc(r.patient_name)}</div>${badge(r.status, r.status === 'partial' ? 'info' : 'warn')}</div>
      <div class="table-wrap"><table class="responsive"><thead><tr><th>Medicine</th><th>Directions</th><th>Prescribed</th><th>Dispensed</th><th>Status</th>${isPharm ? '<th>Action</th>' : ''}</tr></thead><tbody>
      ${r.prescription_items.map(i => {
        const out = i.quantity_prescribed - i.quantity_dispensed;
        return `<tr>
          <td data-label="Medicine"><b>${esc(i.medication)}</b> ${esc(i.strength || '')}</td>
          <td data-label="Directions">${esc([i.dosage, i.frequency, i.route, i.duration].filter(Boolean).join(' · '))}</td>
          <td data-label="Prescribed" class="num">${i.quantity_prescribed}</td>
          <td data-label="Dispensed" class="num">${i.quantity_dispensed}</td>
          <td data-label="Status">${badge(i.status, i.status === 'dispensed' ? 'ok' : i.status === 'unavailable' ? 'danger' : i.status === 'partial' ? 'info' : '')}</td>
          ${isPharm ? `<td data-label="Action">${['dispensed','unavailable'].includes(i.status) ? '' : `
            <div class="row-actions"><input type="number" min="1" max="${out}" value="${out}" style="width:90px;min-height:36px" class="qty" data-id="${i.id}" aria-label="Quantity to dispense">
            <button class="btn btn-sm disp" data-id="${i.id}">Dispense</button>
            <button class="btn btn-outline btn-sm unav" data-id="${i.id}">Unavailable</button></div>`}</td>` : ''}
        </tr>`; }).join('')}
      </tbody></table></div></div>`).join('');

  shell('Pharmacy', `
  <div class="page-head"><div><h1>Pharmacy queue</h1><p>Prescriptions sent by doctors. Prescribed details cannot be changed here.</p></div></div>
  <div class="grid" style="margin-bottom:1rem">${kpi('inbox', (data || []).filter(r => r.status === 'pending').length, 'Pending')}${kpi('package-check', (data || []).filter(r => r.status === 'partial').length, 'Partially dispensed')}</div>
  ${cards || `<div class="card">${empty('pill', 'No open prescriptions. The queue is clear.')}</div>`}
  <div id="pout"></div>`);

  $$('.disp').forEach(b => b.onclick = async () => {
    const qty = Number($(`.qty[data-id="${b.dataset.id}"]`).value);
    const { error } = await sb.rpc('dispense_item', { p_item: b.dataset.id, p_qty: qty, p_remarks: null, p_unavailable: false });
    if (error) return toast(errMsg(error), 'err');
    await audit('dispensed', b.dataset.id);
    toast('Dispensing recorded'); pharmacy();
  });
  $$('.unav').forEach(b => b.onclick = async () => {
    const remark = prompt('Reason or remark (optional):') ?? '';
    const { error } = await sb.rpc('dispense_item', { p_item: b.dataset.id, p_qty: 0, p_remarks: remark || null, p_unavailable: true });
    if (error) return toast(errMsg(error), 'err');
    await audit('medicine_unavailable', b.dataset.id);
    toast('Marked unavailable'); pharmacy();
  });
}

/* ---------- INVENTORY ---------- */
function stockStatus(i) {
  const today = new Date(); const soon = new Date(); soon.setDate(today.getDate() + 30);
  if (i.expiry_date && new Date(i.expiry_date) < today) return ['Expired', 'danger'];
  if (i.current_qty <= 0) return ['Out of stock', 'danger'];
  if (i.current_qty <= i.reorder_level / 2) return ['Critical', 'danger'];
  if (i.current_qty <= i.reorder_level) return ['Low stock', 'warn'];
  if (i.expiry_date && new Date(i.expiry_date) <= soon) return ['Expiring soon', 'warn'];
  return ['In stock', 'ok'];
}
async function inventory() {
  const { data: items } = await sb.from('inventory_items').select('*').order('name');
  const list = items || [];
  const canEdit = me.role === 'inventory_officer' || isAdminRole(me.role);
  const counts = { total: list.length, ok: 0, low: 0, out: 0 };
  list.forEach(i => { const s = stockStatus(i)[1]; if (s === 'ok') counts.ok++; if (s === 'warn') counts.low++; if (i.current_qty <= 0) counts.out++; });

  const rows = list.map(i => { const [label, cls] = stockStatus(i); return `<tr>
    <td data-label="Item"><b>${esc(i.name)}</b><br><span class="muted" style="font-size:.82rem">${esc(i.code)} &middot; ${esc(i.category)}</span></td>
    <td data-label="Quantity" class="num">${i.current_qty} ${esc(i.unit)}</td>
    <td data-label="Reorder" class="num">${i.reorder_level}</td>
    <td data-label="Expiry">${fmtD(i.expiry_date)}</td>
    <td data-label="Status">${badge(label, cls)}</td>
    ${canEdit ? `<td data-label="Record movement"><form class="mv row-actions" data-id="${i.id}" style="flex-wrap:nowrap">
      <select name="type" style="min-height:36px;width:auto"><option value="received">Received</option><option value="issued">Issued</option><option value="returned">Returned</option><option value="adjusted">Adjusted (+)</option><option value="damaged">Damaged</option><option value="expired">Expired</option></select>
      <input name="qty" type="number" min="1" required style="width:90px;min-height:36px" aria-label="Quantity">
      <input name="remarks" placeholder="Remarks" style="width:140px;min-height:36px">
      <button class="btn btn-sm">Save</button></form></td>` : ''}
  </tr>`; }).join('');

  shell('Inventory', `
  <div class="page-head"><div><h1>Inventory</h1><p>Every stock change is recorded with previous and new balances.</p></div>
    ${canEdit ? `<button class="btn" id="showAdd"><i data-lucide="plus" style="width:16px;height:16px"></i> Add item</button>` : ''}</div>
  <div class="grid" style="margin-bottom:1rem">${kpi('boxes', counts.total, 'Total items')}${kpi('check-circle', counts.ok, 'In stock')}${kpi('alert-triangle', counts.low, 'Low / expiring')}${kpi('x-circle', counts.out, 'Out of stock')}</div>
  ${canEdit ? `<div class="card" id="addCard" style="display:none;margin-bottom:1rem"><h3>New inventory item</h3>
    <form id="ai" class="form-grid">
      <div class="field"><label for="iname">Item name *</label><input id="iname" required></div>
      <div class="field"><label for="icode">Item code *</label><input id="icode" required></div>
      <div class="field"><label for="icat">Category</label><select id="icat"><option>Medical Consumables</option><option>Laboratory Supplies</option><option>Medicines</option><option>Medical Equipment</option><option>Administrative Materials</option><option>General Logistics</option></select></div>
      <div class="field"><label for="iunit">Unit</label><input id="iunit" value="unit"></div>
      <div class="field"><label for="iqty">Initial quantity</label><input id="iqty" type="number" min="0" value="0"></div>
      <div class="field"><label for="ireo">Reorder level</label><input id="ireo" type="number" min="0" value="0"></div>
      <div class="field"><label for="iexp">Expiry date</label><input id="iexp" type="date"></div>
      <div class="field"><label for="iloc">Storage location</label><input id="iloc"></div>
      <div class="field full"><button class="btn">Add item</button></div>
    </form></div>` : ''}
  <div class="card"><div class="table-wrap"><table class="responsive"><thead><tr><th>Item</th><th>Quantity</th><th>Reorder</th><th>Expiry</th><th>Status</th>${canEdit ? '<th>Record movement</th>' : ''}</tr></thead>
    <tbody>${rows || `<tr><td colspan="6">${empty('package', 'No items yet.')}</td></tr>`}</tbody></table></div></div>`);

  if (canEdit) {
    $('#showAdd').onclick = () => { const c = $('#addCard'); c.style.display = c.style.display === 'none' ? 'block' : 'none'; };
    $('#ai').onsubmit = async e => {
      e.preventDefault();
      const row = { name: $('#iname').value.trim(), code: $('#icode').value.trim(), category: $('#icat').value, unit: $('#iunit').value.trim() || 'unit',
        current_qty: Number($('#iqty').value || 0), reorder_level: Number($('#ireo').value || 0), expiry_date: $('#iexp').value || null, storage_location: $('#iloc').value.trim() || null };
      const { error } = await sb.from('inventory_items').insert(row);
      if (error) return toast(errMsg(error), 'err');
      await audit('inventory_item_added', row.code);
      toast('Item added'); inventory();
    };
    $$('form.mv').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(f);
      const { error } = await sb.rpc('stock_move', { p_item: f.dataset.id, p_type: fd.get('type'), p_qty: Number(fd.get('qty')), p_remarks: fd.get('remarks') || null });
      if (error) return toast(errMsg(error), 'err');
      await audit('stock_' + fd.get('type'), f.dataset.id);
      toast('Stock updated'); inventory();
    });
  }
}

/* ---------- NOTIFICATIONS ---------- */

/* ---------- STAFF ACCOUNTS (super admin; server function does privileged work) ---------- */
async function staff() {
  const { data: people } = await sb.from('profiles').select('*').order('full_name');
  const roleOpts = Object.entries(ROLE_LABELS).map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  shell('Staff accounts', `
  <div class="page-head"><div><h1>Staff accounts</h1><p>Accounts are created with a secure temporary password. The staff member must change it at first login.</p></div></div>
  <div class="card"><h3>Create account</h3>
    <form id="sf" class="form-grid">
      <div class="field"><label for="sn">Full name *</label><input id="sn" required></div>
      <div class="field"><label for="se">Email *</label><input id="se" type="email" required></div>
      <div class="field"><label for="sr">Role *</label><select id="sr" required>${roleOpts}</select></div>
      <div class="field"><label for="sd">Department</label><input id="sd"></div>
      <div class="field full"><button class="btn" id="scb">Create account and generate temporary password</button></div>
    </form><div id="sout"></div></div>
  <div class="card section"><h3>All accounts</h3><div class="table-wrap"><table class="responsive"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>
  ${(people || []).map(p => `<tr><td data-label="Name"><b>${esc(p.full_name)}</b><br><span class="muted" style="font-size:.85rem">${esc(p.email)}</span></td>
    <td data-label="Role">${esc(ROLE_LABELS[p.role] || p.role)}</td>
    <td data-label="Status">${p.is_active ? badge('Active','ok') : badge('Inactive','danger')}${p.must_change_password ? ' ' + badge('Must change password','warn') : ''}</td>
    <td data-label="Actions"><div class="row-actions">
      <button class="btn btn-outline btn-sm reset" data-id="${p.id}" ${p.id === me.id ? 'disabled' : ''}>Reset password</button>
      <button class="btn btn-outline btn-sm toggle" data-id="${p.id}" data-active="${p.is_active}" ${p.id === me.id ? 'disabled' : ''}>${p.is_active ? 'Deactivate' : 'Activate'}</button>
    </div></td></tr>`).join('')}
  </tbody></table></div></div>`);

  async function callStaff(body) {
    const { data, error } = await sb.functions.invoke('create-staff', { body });
    if (error) throw new Error(error.message);
    if (data?.error) throw new Error(data.error);
    return data;
  }
  $('#sf').onsubmit = async e => {
    e.preventDefault();
    $('#scb').disabled = true;
    try {
      const d = await callStaff({ action: 'create', full_name: $('#sn').value.trim(), email: $('#se').value.trim(), role: $('#sr').value, department: $('#sd').value.trim() || null });
      $('#sout').innerHTML = `<div class="alert ok"><b>Account created for ${esc(d.email)}.</b><br>Temporary password (shown once, share securely): <span class="num">${esc(d.temporary_password)}</span></div>`;
      e.target.reset();
    } catch (err) { $('#sout').innerHTML = `<div class="alert err">${esc(err.message)}</div>`; }
    $('#scb').disabled = false;
  };
  $$('.reset').forEach(b => b.onclick = async () => {
    if (!confirm('Generate a new temporary password for this user?')) return;
    try { const d = await callStaff({ action: 'reset_password', user_id: b.dataset.id });
      alert(`Temporary password for ${d.email}: ${d.temporary_password}\nShare securely. It will not be shown again.`);
    } catch (err) { toast(err.message, 'err'); }
  });
  $$('.toggle').forEach(b => b.onclick = async () => {
    const active = b.dataset.active !== 'true';
    try { await callStaff({ action: 'set_active', user_id: b.dataset.id, active }); toast(active ? 'Account activated' : 'Account deactivated'); staff(); }
    catch (err) { toast(err.message, 'err'); }
  });
}

/* ---------- AUDIT LOG ---------- */
async function audit_page() {
  const { data } = await sb.from('audit_logs').select('created_at, action, target, profiles(full_name)').order('created_at', { ascending: false }).limit(200);
  shell('Audit log', `
  <div class="page-head"><div><h1>Audit log</h1><p>The most recent 200 recorded activities.</p></div></div>
  <div class="card"><div class="table-wrap"><table class="responsive"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Reference</th></tr></thead><tbody>
  ${(data || []).map(a => `<tr><td data-label="When">${fmt(a.created_at)}</td><td data-label="Who">${esc(a.profiles?.full_name || 'System')}</td><td data-label="Action">${esc(a.action)}</td><td data-label="Reference" class="num">${esc(a.target || '')}</td></tr>`).join('') || `<tr><td colspan="4">${empty('shield-check', 'No activity recorded yet.')}</td></tr>`}
  </tbody></table></div></div>`);
}

/* ---------- SESSION ---------- */
sb.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT' && !['', '/', '#/', '#/login'].includes(location.hash)) go('#/login');
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
window.addEventListener('online', () => $('#offline') && ($('#offline').style.display = 'none'));
window.addEventListener('offline', () => $('#offline') && ($('#offline').style.display = 'block'));
window.MU_READY = () => route();
