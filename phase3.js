/* =====================================================================
   OUTLIER MEDICAL CONSULT - Phase 3 (loads after app.js).
   Access is enforced by Row-Level Security; these checks only shape the UI.
   ===================================================================== */
(function () {

const DEPTS = {
  laboratory: { label: 'Laboratory', role: 'laboratory_officer', fields: [
    { k: 'test', l: 'Investigation', t: 'select', o: ['Hepatitis B','HIV','Malaria','Random Blood Sugar (RBS)','Prostate Cancer Screening'] },
    { k: 'result', l: 'Result', t: 'select', o: ['Positive','Negative','Reactive','Non-reactive','Indeterminate','Numeric result','Not done'] },
    { k: 'numeric_value', l: 'Numeric value (where applicable)', t: 'number', step: '0.01' },
    { k: 'interpretation', l: 'Result interpretation', t: 'textarea' },
    { k: 'test_date', l: 'Test date', t: 'date' } ] },
  tb: { label: 'TB Screening', role: 'tb_screening_officer', fields: [
    { k: 'observation', l: 'Screening observation', t: 'textarea' },
    { k: 'outcome', l: 'Screening outcome', t: 'select', o: ['No presumptive TB','Presumptive TB, referred for testing','Other'] } ] },
  cervical: { label: 'Cervical Screening', role: 'cervical_screening_officer', fields: [
    { k: 'observation', l: 'Screening observation', t: 'textarea' },
    { k: 'result', l: 'Screening result', t: 'select', o: ['VIA negative','VIA positive','Suspicious','Referred','Other'] } ] },
  family_planning: { label: 'Family Planning', role: 'family_planning_officer', fields: [
    { k: 'method', l: 'Method given', t: 'select', o: ['None','Oral contraceptive pills','Injectable','Implant','IUCD','Condoms','Other'] },
    { k: 'counselling', l: 'Counselling provided', t: 'textarea' } ] },
  optometry: { label: 'Optometry', role: 'optometrist', fields: [
    { k: 'observation', l: 'Observation', t: 'textarea' },
    { k: 'diagnosis', l: 'Diagnosis', t: 'text' },
    { k: 'treatment', l: 'Treatment', t: 'textarea' } ] },
  dental: { label: 'Dental', role: 'dental_officer', fields: [
    { k: 'observation', l: 'Observation', t: 'textarea' },
    { k: 'diagnosis', l: 'Diagnosis', t: 'text' },
    { k: 'treatment', l: 'Treatment', t: 'textarea' } ] },
};
const DEPT_ROLES = Object.values(DEPTS).map(d => d.role);

// Load the spreadsheet library on demand (only the Exports screen needs it)
let xlsxReady = null;
function ensureXlsx() {
  if (window.XLSX) return Promise.resolve();
  if (!xlsxReady) xlsxReady = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    s.onload = res; s.onerror = () => { xlsxReady = null; rej(new Error('The export library could not load. Check your connection and try again.')); };
    document.head.appendChild(s);
  });
  return xlsxReady;
}
const reload = h => (location.hash === h ? route() : go(h));

// Fetch every row by paging (the API returns at most 1,000 rows per request)
async function fetchAllPatients(makeQuery) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await makeQuery().range(from, from + 999);
    if (error) throw error;
    out.push(...(data || []));
    if ((data || []).length < 1000) break;
  }
  return out;
}
// Query large ID lists in batches of 200 so URLs stay within gateway limits
async function chunked(ids, run) {
  const out = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await run(ids.slice(i, i + 200));
    if (error) throw error;
    out.push(...(data || []));
  }
  return out;
}
const withCode = (path, key, code) => `${path}?${key ? 'd=' + key + '&' : ''}code=${encodeURIComponent(code)}`;

function fieldHtml(f) {
  const id = 'f_' + f.k;
  if (f.t === 'select') return `<div class="field"><label for="${id}">${f.l}</label><select id="${id}" name="${f.k}"><option value="">Select</option>${f.o.map(o => `<option>${esc(o)}</option>`).join('')}</select></div>`;
  if (f.t === 'textarea') return `<div class="field full"><label for="${id}">${f.l}</label><textarea id="${id}" name="${f.k}"></textarea></div>`;
  return `<div class="field"><label for="${id}">${f.l}</label><input id="${id}" name="${f.k}" type="${f.t || 'text'}" ${f.step ? `step="${f.step}"` : ''}></div>`;
}
const detailLines = d => Object.entries(d || {}).map(([k, v]) =>
  `<p style="margin:0"><span class="muted">${esc(k.replace(/_/g, ' '))}:</span> ${esc(v)}</p>`).join('');

/* ---------- DEPARTMENT FORM AND HISTORY ---------- */
async function deptPage() {
  const key = window.__q.get('d'), D = DEPTS[key], p = await loadPatient();
  if (!D || !p) return shell('Department', empty('search-x', 'Open a patient from Find Patient first.') + `<div style="text-align:center"><a class="btn" href="#/search">Find patient</a></div>`);

  const write = me.role === D.role;
  const corrects = window.__q.get('correct');
  const { data: recs } = await sb.from('department_records').select('*, profiles(full_name)')
    .eq('patient_id', p.id).eq('department', key).order('recorded_at', { ascending: false });

  const history = (recs || []).map(r => `
    <div class="card" style="margin-bottom:.6rem">
      <div class="card-head"><div><b>${fmt(r.recorded_at)}</b><br><span class="muted" style="font-size:.85rem">Recorded by ${esc(r.profiles?.full_name || '—')}</span></div>
        <div class="row-actions">${r.is_sensitive ? badge('Sensitive', 'danger') : ''}${r.corrects_id ? badge('Correction', 'info') : ''}
        ${write && r.recorded_by === me.id ? `<a class="btn btn-outline btn-sm" href="#/dept?d=${key}&code=${encodeURIComponent(p.patient_code)}&correct=${r.id}">Record correction</a>` : ''}</div></div>
      <p><b>${esc(r.summary || '')}</b></p>${detailLines(r.details)}
      ${r.remarks ? `<p class="muted" style="margin-top:.4rem">${esc(r.remarks)}</p>` : ''}
      ${r.follow_up_date ? `<p><span class="muted">Follow-up:</span> ${fmtD(r.follow_up_date)}</p>` : ''}</div>`).join('') || empty('clipboard', 'No records yet for this department.');

  const form = write ? `
    <div class="card"><h3>New ${esc(D.label)} record</h3>
      ${corrects ? `<div class="alert info">You are recording a correction to an earlier entry. The original entry is kept.</div>` : ''}
      <form id="df"><div class="form-grid">
        ${D.fields.map(fieldHtml).join('')}
        <div class="field"><label for="fu">Follow-up date</label><input id="fu" type="date" name="follow_up_date"></div>
        <div class="field full"><label for="rm">Remarks</label><textarea id="rm" name="remarks"></textarea></div>
      </div>
      <input type="hidden" name="corrects_id" value="${esc(corrects || '')}">
      <div class="alert info">Submitted records cannot be edited. Use "Record correction" for any change.</div>
      <button class="btn" id="dsv">Submit record</button><div id="out"></div></form></div>`
    : `<div class="alert info">Read-only. ${esc(D.label)} records are entered by ${esc(ROLE_LABELS[D.role])}s.</div>`;

  shell(D.label, `
    <div class="patient-banner"><div><small>Patient ID</small><div class="pid" style="font-size:1.3rem">${esc(p.patient_code)}</div><div>${esc(p.full_name)} &middot; ${esc(p.sex)}</div></div>
      <a class="btn btn-outline btn-sm" href="#/patient?code=${encodeURIComponent(p.patient_code)}" style="color:#fff;border-color:rgba(255,255,255,.4)">Full profile</a></div>
    ${form}
    <div class="section"><h2>History</h2>${history}</div>`);

  if (!write) return;
  $('#df').onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const details = {};
    D.fields.forEach(f => { const v = fd[f.k]; if (v) details[f.k] = f.t === 'number' ? Number(v) : v; });
    if (!Object.keys(details).length) return $('#out').innerHTML = `<div class="alert err">Complete at least one field before submitting.</div>`;
    const sensitive = key === 'laboratory' && details.test === 'HIV';
    const summary = key === 'laboratory'
      ? [details.test, details.result].filter(Boolean).join(': ')
      : String(details.outcome || details.result || details.method || details.diagnosis || details.observation || D.label).slice(0, 120);
    $('#dsv').disabled = true;
    const { data: enc, error: e1 } = await sb.from('encounters').insert({ patient_id: p.id }).select('id').single();
    if (e1) { $('#dsv').disabled = false; return $('#out').innerHTML = `<div class="alert err">${esc(errMsg(e1))}</div>`; }
    const { error } = await sb.from('department_records').insert({
      department: key, patient_id: p.id, encounter_id: enc.id, summary, details,
      follow_up_date: fd.follow_up_date || null, remarks: fd.remarks || null,
      is_sensitive: sensitive, corrects_id: fd.corrects_id || null,
    });
    $('#dsv').disabled = false;
    if (error) return $('#out').innerHTML = `<div class="alert err">${esc(errMsg(error))}</div>`;
    await audit((corrects ? 'dept_correction_' : 'dept_record_') + key, p.patient_code);
    toast('Record saved');
    reload(`#/dept?d=${key}&code=${encodeURIComponent(p.patient_code)}`);
  };
}

/* ---------- PATIENT PROFILE (consolidated; also the printable report) ---------- */
async function patientV3() {
  const p = await loadPatient();
  if (!p) return shell('Patient', empty('search-x', 'Patient not found.') + `<div style="text-align:center"><a class="btn" href="#/search">Search again</a></div>`);

  const printing = location.hash.startsWith('#/report');
  const isDoc = me.role === 'doctor';
  const clinicalRead = CLINICAL.includes(me.role) || isDoc;
  const [nr, dr, cons, rx, camp] = await Promise.all([
    clinicalRead ? sb.from('nursing_records').select('*').eq('patient_id', p.id).order('recorded_at', { ascending: false }).limit(5) : { data: [] },
    sb.from('department_records').select('*, profiles(full_name)').eq('patient_id', p.id).order('recorded_at', { ascending: false }),
    isDoc ? sb.from('consultations').select('*').eq('patient_id', p.id).order('created_at', { ascending: false }).limit(10) : { data: [] },
    ['doctor','pharmacist','super_admin','admin'].includes(me.role) ? sb.from('prescriptions').select('*, prescription_items(*)').eq('patient_id', p.id).order('created_at', { ascending: false }).limit(10) : { data: [] },
    p.outreach_id ? sb.from('outreach_campaigns').select('name,code').eq('id', p.outreach_id).maybeSingle() : { data: null },
  ]);
  const consIds = (cons.data || []).map(c => c.id);
  const corr = consIds.length ? (await sb.from('consultation_corrections').select('*').in('consultation_id', consIds)).data || [] : [];

  // Nursing vitals (missing data is marked incomplete, never normal)
  const nursingHtml = clinicalRead ? ((nr.data || []).length
    ? nr.data.map(r => `<div class="card" style="margin-bottom:.6rem"><div class="card-head"><b>${fmt(r.recorded_at)}</b>${badge('Submitted', 'ok')}</div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(120px,1fr))">
          <div><span class="muted">BP</span><br><b class="num">${r.systolic ?? '—'}/${r.diastolic ?? '—'}</b></div>
          <div><span class="muted">Temp</span><br><b class="num">${r.temperature ?? '—'} °C</b></div>
          <div><span class="muted">Pulse</span><br><b class="num">${r.pulse ?? '—'}</b></div>
          <div><span class="muted">SpO2</span><br><b class="num">${r.spo2 ?? '—'}%</b></div>
          <div><span class="muted">BMI</span><br><b class="num">${r.bmi ?? '—'}</b></div></div></div>`).join('')
    : `<div class="incomplete">No nursing vitals recorded. This is incomplete, not a normal finding.</div>`) : '';

  // Departmental records, grouped; RLS returns only what this user may see
  const groups = Object.fromEntries(Object.keys(DEPTS).map(k => [k, []]));
  (dr.data || []).forEach(r => groups[r.department] && groups[r.department].push(r));
  const deptHtml = Object.entries(DEPTS).filter(([k]) => groups[k].length).map(([k, v]) => `
    <h3 style="margin-top:1rem">${esc(v.label)}</h3>` + groups[k].map(r => `
      <div class="card" style="margin-bottom:.5rem"><div class="card-head"><b>${fmt(r.recorded_at)}</b>
        <div class="row-actions">${r.is_sensitive ? badge('Sensitive', 'danger') : ''}${r.corrects_id ? badge('Correction', 'info') : ''}</div></div>
        <p><b>${esc(r.summary || '')}</b></p>${detailLines(r.details)}
        ${r.remarks ? `<p class="muted">${esc(r.remarks)}</p>` : ''}</div>`).join('')).join('');
  const deptBlock = deptHtml || (isAdminRole(me.role)
    ? `<div class="alert info">Clinical records are restricted to authorised clinical staff.</div>`
    : empty('clipboard', 'No departmental records yet.'));

  // Consultations with correction (finalised records are never overwritten)
  const consHtml = isDoc ? ((cons.data || []).length
    ? cons.data.map(c => {
        const mine = corr.filter(x => x.consultation_id === c.id);
        return `<div class="card" style="margin-bottom:.6rem">
          <div class="card-head"><b>${fmt(c.created_at)}</b>${c.status === 'final' ? badge('Finalised', 'ok') : badge('Draft', 'warn')}</div>
          <p><span class="muted">Diagnosis:</span> ${esc(c.diagnosis || '—')}</p>
          <p><span class="muted">Treatment:</span> ${esc(c.treatment || '—')}</p>
          ${mine.map(m => `<div class="alert info"><b>Correction ${fmt(m.created_at)}:</b> ${esc(m.reason)}${m.corrected_diagnosis ? ' · Diagnosis: ' + esc(m.corrected_diagnosis) : ''}${m.corrected_treatment ? ' · Treatment: ' + esc(m.corrected_treatment) : ''}</div>`).join('')}
          ${c.status === 'final' ? `<details style="margin-top:.5rem"><summary style="cursor:pointer;color:var(--brand);font-weight:600">Record correction</summary>
            <form class="corr" data-id="${c.id}" style="margin-top:.6rem">
              <div class="field"><label>Reason for correction *</label><input name="reason" required></div>
              <div class="field"><label>Corrected diagnosis</label><input name="corrected_diagnosis"></div>
              <div class="field"><label>Corrected treatment</label><input name="corrected_treatment"></div>
              <button class="btn btn-sm">Save correction</button></form></details>` : ''}
        </div>`;
      }).join('')
    : empty('stethoscope', 'No consultations yet.')) : '';

  const rxHtml = (rx.data || []).length
    ? rx.data.map(r => `<div class="card" style="margin-bottom:.6rem"><div class="card-head"><b class="num">${esc(r.reference)}</b>${badge(r.status, r.status === 'completed' ? 'ok' : r.status === 'partial' ? 'info' : 'warn')}</div>
        <ul style="margin:0;padding-left:1.1rem">${r.prescription_items.map(i => `<li>${esc(i.medication)} ${esc(i.strength || '')} &middot; ${esc(i.dosage || '')} ${esc(i.frequency || '')} &middot; ${i.quantity_dispensed}/${i.quantity_prescribed} dispensed ${badge(i.status)}</li>`).join('')}</ul></div>`).join('')
    : empty('pill', 'No prescriptions yet.');

  // Actions by role
  const acts = [];
  if (me.role === 'nursing_officer') acts.push(`<a class="btn btn-gold btn-sm" href="#/nursing?code=${encodeURIComponent(p.patient_code)}">Record vitals</a>`);
  Object.entries(DEPTS).filter(([, v]) => v.role === me.role).forEach(([k, v]) =>
    acts.push(`<a class="btn btn-gold btn-sm" href="#/dept?d=${k}&code=${encodeURIComponent(p.patient_code)}">Record ${esc(v.label)}</a>`));
  if (isDoc) acts.push(`<a class="btn btn-gold btn-sm" href="#/consult?code=${encodeURIComponent(p.patient_code)}">Open consultation</a>`,
    `<a class="btn btn-outline btn-sm" href="#/report?code=${encodeURIComponent(p.patient_code)}" style="color:#fff;border-color:rgba(255,255,255,.4)">Printable report</a>`);
  if (printing) acts.length = 0;

  const printBar = printing ? `<div class="no-print" style="display:flex;gap:.6rem;margin-bottom:1rem;flex-wrap:wrap">
      <button class="btn" id="pdfbtn"><i data-lucide="file-down" style="width:16px;height:16px"></i> Download PDF</button>
      <button class="btn btn-outline" onclick="window.print()">Print</button>
      <a class="btn btn-outline" href="#/patient?code=${encodeURIComponent(p.patient_code)}">Back to profile</a></div>
    <div class="alert warn no-print">Confidential. For authorised clinical use only. Do not share outside the care team.</div>` : '';

  shell((printing ? 'Report ' : 'Patient ') + p.patient_code, `
    ${printBar}
    <div class="patient-banner"><div><small>Patient ID</small><div class="pid" style="font-size:1.4rem">${esc(p.patient_code)}</div><div>${esc(p.full_name)}</div></div>
      <div class="row-actions">${acts.join('')}</div></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">
      <div class="card"><h3>Patient information</h3>
        <p><span class="muted">Sex:</span> ${esc(p.sex)}</p>
        <p><span class="muted">Date of birth:</span> ${fmtD(p.date_of_birth)}</p>
        ${me.role !== 'pharmacist' ? `<p><span class="muted">Phone:</span> ${esc(p.phone)}</p><p><span class="muted">Address:</span> ${esc(p.address)}</p>` : ''}
        <p><span class="muted">Community:</span> ${esc(p.community || '—')}</p>
        <p><span class="muted">Outreach:</span> ${camp.data ? esc(camp.data.name) + ' (' + esc(camp.data.code) + ')' : '—'}</p>
        <p><span class="muted">Registered:</span> ${fmt(p.created_at)}</p>
        <p><span class="muted">Consent:</span> ${p.consent_at ? fmt(p.consent_at) + ' · ' + esc(p.consent_version) : 'Not recorded'}</p>
        ${p.flagged_duplicate ? `<div class="alert warn">Flagged for duplicate review.</div>` : ''}</div>
      ${clinicalRead ? `<div class="card"><h3>Nursing vitals</h3>${nursingHtml}</div>` : ''}
    </div>
    ${clinicalRead ? `<div class="section card"><h3>Departmental findings</h3>${deptBlock}</div>` : ''}
    ${isDoc ? `<div class="section card"><h3>Consultations</h3>${consHtml}</div>` : ''}
    ${['doctor','pharmacist','super_admin','admin'].includes(me.role) ? `<div class="section card"><h3>Prescriptions</h3>${rxHtml}</div>` : ''}`);

  if ($('#pdfbtn')) $('#pdfbtn').onclick = async () => {
    const btn = $('#pdfbtn'); btn.disabled = true;
    const { data, error } = await sb.functions.invoke('patient-report', { body: { code: p.patient_code } });
    btn.disabled = false;
    if (error || !data) return toast('Could not create the PDF. ' + (error?.message || ''), 'err');
    const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = url; a.download = p.patient_code + '.pdf'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('PDF downloaded');
  };

  $$('form.corr').forEach(f => f.onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(f).entries());
    const { error } = await sb.from('consultation_corrections').insert({
      consultation_id: f.dataset.id, reason: fd.reason,
      corrected_diagnosis: fd.corrected_diagnosis || null, corrected_treatment: fd.corrected_treatment || null });
    if (error) return toast(errMsg(error), 'err');
    await audit('consultation_corrected', p.patient_code);
    toast('Correction recorded');
    route();
  });
}

/* ---------- OUTREACH CAMPAIGNS ---------- */
async function outreachPage() {
  const [{ data: camps }, { data: pts }] = await Promise.all([
    sb.from('outreach_campaigns').select('*').order('starts_on', { ascending: false }),
    sb.from('patients').select('outreach_id'),
  ]);
  const counts = {};
  (pts || []).forEach(x => { if (x.outreach_id) counts[x.outreach_id] = (counts[x.outreach_id] || 0) + 1; });
  const rows = (camps || []).map(c => `<tr>
    <td data-label="Campaign"><b>${esc(c.name)}</b><br><span class="muted num" style="font-size:.82rem">${esc(c.code)}</span></td>
    <td data-label="Community">${esc(c.community || '—')}${c.location ? '<br><span class="muted">' + esc(c.location) + '</span>' : ''}</td>
    <td data-label="Starts">${fmtD(c.starts_on)}</td>
    <td data-label="Patients" class="num">${counts[c.id] || 0}</td>
    <td data-label="Status"><select class="st" data-id="${c.id}" style="min-height:36px;width:auto">
      ${['planned','active','completed'].map(s => `<option ${s === c.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td></tr>`).join('');

  shell('Outreach', `
    <div class="page-head"><div><h1>Outreach campaigns</h1><p>Every registration is linked to a campaign. Returning patients keep their ID.</p></div></div>
    <div class="card"><h3>New campaign</h3>
      <form id="cf" class="form-grid">
        <div class="field"><label for="cn">Campaign name *</label><input id="cn" required></div>
        <div class="field"><label for="cc">Campaign code *</label><input id="cc" required placeholder="e.g. OYO-2027-01"></div>
        <div class="field"><label for="ccm">Community</label><input id="ccm"></div>
        <div class="field"><label for="cl">Location</label><input id="cl"></div>
        <div class="field"><label for="cs">Start date</label><input id="cs" type="date"></div>
        <div class="field"><label for="cst">Status</label><select id="cst"><option>planned</option><option>active</option><option>completed</option></select></div>
        <div class="field full"><button class="btn">Create campaign</button></div></form></div>
    <div class="card section"><div class="table-wrap"><table class="responsive"><thead><tr><th>Campaign</th><th>Community</th><th>Starts</th><th>Patients</th><th>Status</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="5">${empty('map-pin', 'No campaigns yet.')}</td></tr>`}</tbody></table></div></div>`);

  $$('.st').forEach(s => s.onchange = async () => {
    const { error } = await sb.from('outreach_campaigns').update({ status: s.value }).eq('id', s.dataset.id);
    if (error) return toast(errMsg(error), 'err');
    await audit('campaign_status_' + s.value, s.dataset.id); toast('Status updated');
  });
  $('#cf').onsubmit = async e => {
    e.preventDefault();
    const row = { name: $('#cn').value.trim(), code: $('#cc').value.trim().toUpperCase(), community: $('#ccm').value.trim() || null,
      location: $('#cl').value.trim() || null, starts_on: $('#cs').value || null, status: $('#cst').value };
    const { error } = await sb.from('outreach_campaigns').insert(row);
    if (error) return toast(errMsg(error), 'err');
    await audit('campaign_created', row.code); toast('Campaign created'); route();
  };
}

/* ---------- REGISTRATION (campaign link, consent evidence) ---------- */
async function registerV3() {
  const { data: camps } = await sb.from('outreach_campaigns').select('id,name,code').neq('status', 'completed').order('starts_on', { ascending: false });
  shell('Register patient', `
  <div class="page-head"><div><h1>Register patient</h1><p>A permanent Patient ID is generated automatically on save.</p></div></div>
  ${(camps || []).length ? '' : `<div class="alert warn">No open outreach campaign. Ask the outreach coordinator to create one first.</div>`}
  <div class="card"><form id="rf"><div class="form-grid">
    <div class="field full"><label for="oc">Outreach campaign *</label><select id="oc" required><option value="">Select campaign</option>
      ${(camps || []).map(c => `<option value="${c.id}">${esc(c.name)} (${esc(c.code)})</option>`).join('')}</select></div>
    <div class="field"><label for="fn">Full name *</label><input id="fn" name="full_name" required></div>
    <div class="field"><label for="sx">Sex *</label><select id="sx" name="sex" required><option value="">Select</option><option>Male</option><option>Female</option></select></div>
    <div class="field"><label for="ph">Phone number *</label><input id="ph" name="phone" required inputmode="tel"></div>
    <div class="field"><label for="dob">Date of birth</label><input id="dob" name="date_of_birth" type="date"></div>
    <div class="field full"><label for="ad">Home address *</label><input id="ad" name="address" required></div>
    <div class="field"><label for="cm">Community</label><input id="cm" name="community"></div>
    <div class="field"><label for="nk">Next of kin</label><input id="nk" name="next_of_kin"></div>
    <div class="field"><label for="ec">Emergency contact</label><input id="ec" name="emergency_contact"></div>
  </div>
  <label class="check full"><input type="checkbox" id="cs" required> <span>The patient has given consent for their information to be collected and processed under the Nigeria Data Protection Act 2023, and has been shown the privacy notice.</span></label>
  <div style="margin-top:1.2rem"><button class="btn" id="sv">Save and generate Patient ID</button></div>
  <div id="out"></div></form></div>`);

  $('#rf').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target).entries());
    Object.keys(f).forEach(k => { if (f[k] === '') f[k] = null; });
    const { oc, ...fields } = f;
    $('#sv').disabled = true;
    const { data: dupes } = await sb.from('patients').select('patient_code').eq('phone', fields.phone).ilike('full_name', fields.full_name);
    const { data, error } = await sb.from('patients').insert({
      ...fields, outreach_id: oc, consent_given: true, consent_at: new Date().toISOString(),
      consent_version: 'NDPA-2023-v1', flagged_duplicate: (dupes || []).length > 0,
    }).select('patient_code, full_name, flagged_duplicate').single();
    $('#sv').disabled = false;
    if (error) return $('#out').innerHTML = `<div class="alert err">Could not save: ${esc(errMsg(error))}</div>`;
    await audit('patient_registered', data.patient_code);
    shell('Registration complete', `
      <div class="card" style="max-width:520px;margin:1rem auto;text-align:center;padding:2.2rem">
        <h2>Patient registered</h2><p class="muted">Patient ID</p>
        <div class="pid" style="font-size:2rem">${esc(data.patient_code)}</div>
        <p style="margin-top:.5rem"><b>${esc(data.full_name)}</b></p>
        ${data.flagged_duplicate ? `<div class="alert warn">A similar record exists. This registration is flagged for authorised duplicate review.</div>` : ''}
        <div class="row-actions" style="justify-content:center;margin-top:1rem" >
          <button class="btn no-print" onclick="window.print()">Print ID slip</button>
          <a class="btn btn-outline no-print" href="#/register">Register another</a></div>
        <div class="card" style="margin-top:1.5rem;text-align:left;border-style:dashed"><b>OUTLIER MEDICAL CONSULT · PATIENT ID SLIP</b><br><span class="pid">${esc(data.patient_code)}</span><br>${esc(data.full_name)}</div>
      </div>`);
  };
}

/* ---------- LOGIN WITH REMEMBER ME ---------- */
function loginV3(note = '') {
  publicLayout(`
  <div class="auth-wrap"><div class="card auth-card">
    <div style="text-align:center"><div class="logo-lg">M+</div><h2>Welcome back</h2><p class="muted">Sign in to the Outlier Medical Consult staff portal</p></div>
    <form id="lf" novalidate>
      <div class="field"><label for="em">Email</label><input id="em" type="email" required autocomplete="username"></div>
      <div class="field"><label for="pw">Password</label>
        <div class="pw-wrap"><input id="pw" type="password" required autocomplete="current-password"><button type="button" id="tg">Show</button></div></div>
      <label class="check"><input type="checkbox" id="rm"> <span>Remember me on this device</span></label>
      <button class="btn btn-block" id="si" style="margin-top:1rem">Sign In</button>
      <p style="text-align:center;margin:1rem 0 0"><a href="#" id="fp">Forgot password?</a></p>
      <div id="lo">${note ? `<div class="alert err">${esc(note)}</div>` : ''}</div>
    </form></div></div>`);
  $('#tg').onclick = () => { const i = $('#pw'); i.type = i.type === 'password' ? 'text' : 'password'; $('#tg').textContent = i.type === 'password' ? 'Show' : 'Hide'; };
  $('#fp').onclick = async e => {
    e.preventDefault();
    const email = $('#em').value.trim();
    if (!email) return $('#lo').innerHTML = `<div class="alert err">Enter your email first.</div>`;
    await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#/login' });
    $('#lo').innerHTML = `<div class="alert ok">If the account exists, a reset link has been sent.</div>`;
  };
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    // Must be set before sign-in: it decides whether the session persists across browser restarts
    localStorage.setItem('mu-remember', $('#rm').checked ? '1' : '0');
    $('#si').disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value });
    $('#si').disabled = false;
    if (error) return $('#lo').innerHTML = `<div class="alert err">Incorrect email or password, or the account is locked. Try again or contact your administrator.</div>`;
    go('#/dashboard');
  };
}

/* ---------- EXPORTS (Excel .xlsx with one sheet per department, and CSV) ---------- */
async function exportsPage() {
  const { data: camps } = await sb.from('outreach_campaigns').select('id,name,code').order('starts_on', { ascending: false });
  shell('Exports', `
    <div class="page-head"><div><h1>Exports</h1><p>Downloads are limited to what your role may see, and every export is recorded in the audit log.</p></div></div>
    <div class="card"><div class="form-grid">
      <div class="field"><label for="ex-oc">Outreach</label><select id="ex-oc"><option value="all">All outreaches</option>${(camps || []).map(c => `<option value="${c.id}">${esc(c.name)} (${esc(c.code)})</option>`).join('')}</select></div>
      <div class="field"><label for="ex-from">Registered from</label><input id="ex-from" type="date"></div>
      <div class="field"><label for="ex-to">Registered to</label><input id="ex-to" type="date"></div>
    </div>
    <div class="row-actions" style="margin-top:.5rem"><button class="btn" id="xl">Download Excel (.xlsx)</button><button class="btn btn-outline" id="csv">Download patients (CSV)</button></div>
    <p class="muted" style="margin-top:.8rem;font-size:.9rem">Excel sheets: Patients, Prescriptions, Nursing, Consultations (doctors only), and one sheet per department you are authorised to read. Patient ID is the common key.</p>
    <div id="xout"></div></div>`);

  async function build() {
    const oc = $('#ex-oc').value, from = $('#ex-from').value, to = $('#ex-to').value;
    const makeQuery = () => {
      let q = sb.from('patients').select('id,patient_code,full_name,sex,date_of_birth,phone,address,community,outreach_id,created_at,consent_at,flagged_duplicate').order('created_at');
      if (oc !== 'all') q = q.eq('outreach_id', oc);
      if (from) q = q.gte('created_at', from);
      if (to) q = q.lte('created_at', to + 'T23:59:59');
      return q;
    };
    const list = await fetchAllPatients(makeQuery);
    const code = Object.fromEntries(list.map(p => [p.id, p.patient_code]));
    const ids = list.map(p => p.id);
    const sheets = { Patients: list.map(({ id, ...r }) => r) };

    if (ids.length) {
      const rx = await chunked(ids, c => sb.from('prescriptions').select('reference,patient_id,status,created_at,prescription_items(*)').in('patient_id', c));
      sheets.Prescriptions = (rx || []).flatMap(r => r.prescription_items.map(i => ({
        reference: r.reference, patient_code: code[r.patient_id], prescription_status: r.status, created_at: r.created_at,
        medication: i.medication, strength: i.strength, dosage: i.dosage, frequency: i.frequency, duration: i.duration,
        quantity_prescribed: i.quantity_prescribed, quantity_dispensed: i.quantity_dispensed, item_status: i.status })));

      if (CLINICAL.includes(me.role) || me.role === 'doctor') {
        const nr = await chunked(ids, c => sb.from('nursing_records').select('*').in('patient_id', c));
        sheets.Nursing = (nr || []).map(r => ({ patient_code: code[r.patient_id], recorded_at: r.recorded_at, systolic: r.systolic, diastolic: r.diastolic,
          temperature: r.temperature, pulse: r.pulse, spo2: r.spo2, weight_kg: r.weight_kg, height_cm: r.height_cm, bmi: r.bmi, remarks: r.remarks }));
      }
      if (me.role === 'doctor') {
        const cs = await chunked(ids, c => sb.from('consultations').select('*').in('patient_id', c));
        sheets.Consultations = (cs || []).map(c => ({ patient_code: code[c.patient_id], created_at: c.created_at, status: c.status,
          chief_complaint: c.chief_complaint, observation: c.observation, diagnosis: c.diagnosis, treatment: c.treatment, referral: c.referral, follow_up_date: c.follow_up_date }));
      }
      // RLS returns only the departments this user may read
      const dr = await chunked(ids, c => sb.from('department_records').select('*').in('patient_id', c));
      const byDept = {};
      (dr || []).forEach(r => { if (!byDept[r.department]) byDept[r.department] = []; byDept[r.department].push({ patient_code: code[r.patient_id], recorded_at: r.recorded_at,
        summary: r.summary, details: JSON.stringify(r.details), follow_up_date: r.follow_up_date, remarks: r.remarks,
        sensitive: r.is_sensitive, corrects_id: r.corrects_id }); });
      Object.entries(byDept).forEach(([k, rows]) => { sheets['Dept_' + k] = rows; });
    }
    return { sheets, count: list.length, oc };
  }
  const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const stamp = () => new Date().toISOString().slice(0, 10);
  const rowsOrNote = rows => (rows && rows.length ? rows : [{ note: 'No records for this filter' }]);

  $('#xl').onclick = async () => {
    try {
      await ensureXlsx(); const { sheets, count, oc } = await build();
      const wb = XLSX.utils.book_new();
      Object.entries(sheets).forEach(([n, rows]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rowsOrNote(rows)), n.slice(0, 31)));
      XLSX.writeFile(wb, `outlier-medical-consult-export-${stamp()}.xlsx`);
      await audit('bulk_export_xlsx', `${count} patients · outreach ${oc}`);
      $('#xout').innerHTML = `<div class="alert ok">Exported ${count} patients.</div>`;
    } catch (e) { $('#xout').innerHTML = `<div class="alert err">${esc(errMsg(e))}</div>`; }
  };
  $('#csv').onclick = async () => {
    try {
      await ensureXlsx(); const { sheets, count, oc } = await build();
      const csv = '\uFEFF' + XLSX.utils.sheet_to_csv(XLSX.utils.json_to_sheet(rowsOrNote(sheets.Patients)));
      download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `outlier-medical-consult-patients-${stamp()}.csv`);
      await audit('bulk_export_csv', `${count} patients · outreach ${oc}`);
      $('#xout').innerHTML = `<div class="alert ok">Exported ${count} patients (CSV).</div>`;
    } catch (e) { $('#xout').innerHTML = `<div class="alert err">${esc(errMsg(e))}</div>`; }
  };
}

/* ---------- REGISTER PAGES, ROUTES AND NAVIGATION ---------- */
Object.assign(ACCESS, {
  '/dept': [...DEPT_ROLES, 'doctor'],
  '/outreach': ['super_admin', 'outreach_coordinator'],
  '/exports': ['super_admin', 'doctor'],
  '/report': ['doctor'],
});
NAV.push(
  { href: '#/outreach', label: 'Outreach', icon: 'map-pin', roles: ['super_admin', 'outreach_coordinator'] },
  { href: '#/exports', label: 'Exports', icon: 'download', roles: ['super_admin', 'doctor'] },
);
window.MU_PAGES = { '/dept': deptPage, '/outreach': outreachPage, '/exports': exportsPage, '/report': patientV3 };

// Replace earlier versions of these screens (route() looks them up at call time)
window.patient = patientV3;
window.register = registerV3;
window.login = loginV3;

})();  // start-up now runs from phase4.js
