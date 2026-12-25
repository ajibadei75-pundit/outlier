/* =====================================================================
   OUTLIER MEDICAL CONSULT - Phase 4 UI layer (loads last). Replaces layout and
   public-site screens. All behaviour, routes and IDs are unchanged.
   ===================================================================== */
(function () {

const DEPT_BLURB = {
  'Family Planning': 'Method counselling, follow-up and family planning records.',
  'Medical Unit': 'Consultations, diagnosis, treatment and prescriptions.',
  'Laboratory': 'Hepatitis B, HIV, malaria, RBS and prostate screening results.',
  'Nursing': 'Vital signs and nursing observations at every visit.',
  'TB Screening': 'Screening observations and referral outcomes.',
  'Cervical Screening': 'Screening observations, results and referrals.',
  'Optometry': 'Eye examinations, diagnosis and treatment.',
  'Dental': 'Dental observations, diagnosis and treatment.',
  'Pharmacy': 'Prescriptions dispensed, partial supply and remarks.',
};
const QUICK = {
  registration_officer: [['#/register', 'user-plus', 'Register patient', 'Create a record and permanent Patient ID.'], ['#/search', 'search', 'Find patient', 'Open a record by Patient ID.']],
  nursing_officer: [['#/search', 'search', 'Find patient', 'Open a record, then record vital signs.']],
  laboratory_officer: [['#/search', 'search', 'Find patient', 'Open a record, then record results.']],
  tb_screening_officer: [['#/search', 'search', 'Find patient', 'Open a record, then record screening.']],
  cervical_screening_officer: [['#/search', 'search', 'Find patient', 'Open a record, then record screening.']],
  family_planning_officer: [['#/search', 'search', 'Find patient', 'Open a record, then record counselling.']],
  doctor: [['#/search', 'search', 'Find patient', 'Review a full profile and consult.'], ['#/exports', 'download', 'Exports', 'Download clinical and patient data.']],
  optometrist: [['#/search', 'search', 'Find patient', 'Open a record, then record examinations.']],
  dental_officer: [['#/search', 'search', 'Find patient', 'Open a record, then record dental care.']],
  pharmacist: [['#/pharmacy', 'pill', 'Pharmacy queue', 'Dispense prescriptions sent by doctors.']],
  inventory_officer: [['#/inventory', 'package', 'Inventory', 'Monitor stock and record movements.']],
  outreach_coordinator: [['#/outreach', 'map-pin', 'Outreach', 'Plan campaigns and track registrations.'], ['#/search', 'search', 'Find patient', 'Look up a record by Patient ID.']],
  super_admin: [['#/staff', 'users', 'Staff accounts', 'Create and manage accounts.'], ['#/outreach', 'map-pin', 'Outreach', 'Campaigns and registrations.'], ['#/exports', 'download', 'Exports', 'Excel and CSV downloads.'], ['#/audit', 'shield-check', 'Audit log', 'Review recorded activity.']],
};


/* ---------- INSTALL APP (PWA) ---------- */
let deferredInstall = null;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; syncInstall(); });
window.addEventListener('appinstalled', () => { deferredInstall = null; syncInstall(); toast('Outlier Medical Consult is installed.'); });
function installHTML() {
  return `<button class="btn btn-outline btn-sm install-go" type="button" hidden><i data-lucide="download" aria-hidden="true"></i><span>Install app</span></button>`;
}
function installBannerHTML() {
  if (isStandalone() || localStorage.getItem('mu-install-dismissed') === '1') return '';
  return `<section class="install-banner" aria-label="Install the app">
    <div class="ib-text"><b>Install Outlier Medical Consult</b><span>Open it from your home screen, like an app.</span></div>
    <div class="ib-actions"><button class="btn btn-sm install-go" type="button">Install</button>
    <button class="icon-btn ib-close" type="button" aria-label="Hide this message"><i data-lucide="x" aria-hidden="true"></i></button></div>
  </section>`;
}
function syncInstall() {
  const show = !isStandalone();
  document.querySelectorAll('.install-go').forEach(b => { b.hidden = !show; b.onclick = runInstall; });
  document.querySelectorAll('.ib-close').forEach(b => { b.onclick = () => { localStorage.setItem('mu-install-dismissed', '1'); const el = b.closest('.install-banner'); if (el) el.remove(); }; });
  icons();
}
function runInstall() {
  if (deferredInstall) {
    deferredInstall.prompt();
    deferredInstall.userChoice.then(choice => {
      deferredInstall = null;
      if (choice.outcome === 'accepted') toast('Installing the app…');
      syncInstall();
    });
    return;
  }
  showInstallHelp();
}
function showInstallHelp() {
  const old = document.getElementById('install-help'); if (old) old.remove();
  const steps = isIOS()
    ? ['Tap the Share button in Safari.', 'Choose Add to Home Screen.', 'Tap Add.']
    : ['Open the browser menu (the three dots).', 'Choose Install app or Add to Home screen.', 'Confirm Install.'];
  const wrap = document.createElement('div');
  wrap.className = 'modal-back'; wrap.id = 'install-help';
  wrap.innerHTML = `<div class="modal card" role="dialog" aria-modal="true" aria-labelledby="ih-t">
    <h2 id="ih-t">Install Outlier Medical Consult</h2>
    <ol>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <button class="btn btn-block" id="ih-ok" type="button">Got it</button></div>`;
  document.body.appendChild(wrap);
  const close = () => { document.removeEventListener('keydown', onKey); wrap.remove(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  wrap.querySelector('#ih-ok').onclick = close;
  wrap.querySelector('#ih-ok').focus();
}



/* ---------- MOTION HELPERS ---------- */
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function revealOnScroll() {
  if (reduceMotion() || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.dept,.step,.stats .inner > div,.contact-card,.section-title').forEach((el, i) => {
    el.classList.add('reveal'); el.style.transitionDelay = (i % 4) * 60 + 'ms'; io.observe(el);
  });
}
function countUp(root = document) {
  if (reduceMotion()) return;
  root.querySelectorAll('.kpi .value').forEach(el => {
    const raw = el.textContent.trim(); const target = Number(raw.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(target) || target === 0 || raw.includes('–')) return;
    const start = performance.now(), dur = 700;
    const tick = t => {
      const k = Math.min(1, (t - start) / dur), eased = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * eased).toLocaleString('en-GB');
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/* ---------- DAY / NIGHT SWITCH (one control; follows the system until the user chooses) ---------- */
const THEME_KEY = 'mu-theme';
const sysDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
const currentTheme = () => { const s = localStorage.getItem(THEME_KEY); return s === 'dark' || s === 'light' ? s : (sysDark() ? 'dark' : 'light'); };
function paintTheme() {
  const t = currentTheme();
  document.documentElement.dataset.theme = t;
  document.querySelectorAll('[data-theme-switch]').forEach(s => {
    s.setAttribute('aria-checked', String(t === 'dark'));
    const label = s.querySelector('.sw-label');
    if (label) label.textContent = t === 'dark' ? 'Night' : 'Day';
    s.setAttribute('aria-label', t === 'dark' ? 'Switch to day mode' : 'Switch to night mode');
  });
}
// One switch for wide screens and one round icon button for phones; CSS shows the one that fits.
window.themeToggle = () => `<button type="button" class="theme-switch" data-theme-switch role="switch" aria-checked="false" aria-label="Switch to night mode">
  <span class="sw-track" aria-hidden="true"><i data-lucide="sun" class="t-sun"></i><i data-lucide="moon" class="t-moon"></i><span class="sw-knob"><i data-lucide="sun" class="k-sun"></i><i data-lucide="moon" class="k-moon"></i></span></span>
  <span class="sw-label">Day</span></button>
  <button type="button" class="theme-icon" data-theme-switch aria-checked="false" aria-label="Switch to night mode"><i data-lucide="moon" class="i-moon" aria-hidden="true"></i><i data-lucide="sun" class="i-sun" aria-hidden="true"></i></button>`;
window.wireTheme = () => {
  document.querySelectorAll('[data-theme-switch]').forEach(s => {
    s.onclick = () => { localStorage.setItem(THEME_KEY, currentTheme() === 'dark' ? 'light' : 'dark'); paintTheme(); };
  });
  paintTheme();
};
onMedia(matchMedia('(prefers-color-scheme: dark)'), () => { if (!localStorage.getItem(THEME_KEY)) paintTheme(); });

/* ---------- NETWORK: clear status, honest messages, refresh when back online ---------- */
function netState() {
  const off = !navigator.onLine;
  document.body.classList.toggle('is-offline', off);
  const b = document.getElementById('offline');
  if (b) b.style.display = off ? 'block' : 'none';
}
const baseErrMsg = errMsg;
window.errMsg = e => (!navigator.onLine ? 'You are offline. Nothing was saved. Reconnect and try again.' : baseErrMsg(e));
window.addEventListener('offline', netState);
window.addEventListener('online', () => { netState(); toast('Back online. Your screen has been refreshed.'); route(); });
netState();


/* ---------- ROLES: Administrator has every super administrator permission except managing other administrators ---------- */
ROLE_LABELS.admin = 'Administrator';
Object.keys(ACCESS).forEach(k => { if (ACCESS[k].includes('super_admin') && !ACCESS[k].includes('admin')) ACCESS[k].push('admin'); });
NAV.forEach(n => { if (n.roles && n.roles.includes('super_admin') && !n.roles.includes('admin')) n.roles.push('admin'); });
QUICK.admin = QUICK.super_admin;


/* ---------- PASSWORD SHOW / HIDE: applied to every password field on every screen ---------- */
function pwToggles() {
  document.querySelectorAll('input[type="password"]:not([data-pw])').forEach(function (inp) {
    inp.dataset.pw = '1';
    if (inp.parentElement && inp.parentElement.classList.contains('pw-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'pw-wrap';
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = 'Show'; b.setAttribute('aria-label', 'Show password');
    b.onclick = function () {
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      b.textContent = show ? 'Hide' : 'Show';
      b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    };
    wrap.appendChild(b);
  });
}


/* ---------- FIRST SIGN-IN: set a new password (shown only when the account requires it) ---------- */
window.changePw = function () {
  publicLayout(`
  <section class="auth-wrap"><div class="card auth-card">
    <div class="brand-lg"><span class="brand-plate"><img src="assets/logo-mark.png" alt="" style="width:64px;height:64px;display:block"></span></div>
    <h2>Set a new password</h2>
    <p class="sub">For security, choose a new password before you continue. Use at least 10 characters.</p>
    <form id="cpf" novalidate>
      <div class="field"><label for="np1">New password</label>
        <input id="np1" type="password" minlength="10" required autocomplete="new-password" aria-describedby="np-hint"><span id="np-hint" class="muted" style="font-size:.84rem">At least 10 characters.</span></div>
      <div class="field"><label for="np2">Confirm new password</label>
        <input id="np2" type="password" minlength="10" required autocomplete="new-password"></div>
      <button class="btn btn-block" id="cpb" type="submit">Save and continue</button>
      <div id="cpo" aria-live="polite"></div>
    </form>
  </div></section>`, { minimal: true });
  $('#cpf').onsubmit = async e => {
    e.preventDefault();
    const a = $('#np1').value, b = $('#np2').value;
    if (a.length < 10) return $('#cpo').innerHTML = `<div class="alert err">Use at least 10 characters.</div>`;
    if (a !== b) return $('#cpo').innerHTML = `<div class="alert err">The two passwords do not match.</div>`;
    $('#cpb').disabled = true;
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) { $('#cpb').disabled = false; return $('#cpo').innerHTML = `<div class="alert err">${esc(error.message)}</div>`; }
    const { error: fe } = await sb.rpc('complete_password_change');
    if (fe) { $('#cpb').disabled = false; return $('#cpo').innerHTML = `<div class="alert err">Your password was saved, but the sign-in could not be completed. Please try again.</div>`; }
    me.must_change_password = false;
    await audit('password_changed', me.email);
    toast('Password saved');
    go('#/dashboard');
  };
};

/* ---------- ROLE ACCESS: one clear rule per page ---------- */
ACCESS['/patient'] = ACCESS['/patient'].filter(r => r !== 'pharmacist');
NAV.push({ href: '#/account', label: 'My account', icon: 'user', roles: null });

/* ---------- MY ACCOUNT: everyone can view their profile and change their password ---------- */
window.account = function () {
  shell('My account', `
  <div class="page-head"><div><h1>My account</h1><p>Your details and password.</p></div></div>
  <div class="two-col">
    <section class="card" aria-labelledby="pr-title">
      <div class="card-head"><h2 id="pr-title">Profile</h2></div>
      <dl class="details">
        <dt>Name</dt><dd>${esc(me.full_name)}</dd>
        <dt>Email</dt><dd>${esc(me.email)}</dd>
        <dt>Role</dt><dd>${esc(ROLE_LABELS[me.role] || me.role)}</dd>
        <dt>Department</dt><dd>${esc(me.department || 'Not assigned')}</dd>
      </dl>
    </section>
    <section class="card" aria-labelledby="pw-title">
      <div class="card-head"><h2 id="pw-title">Change password</h2></div>
      <form id="cpf" novalidate>
        <div class="field"><label for="cpn">New password</label><input id="cpn" type="password" minlength="10" required autocomplete="new-password"><span class="muted" style="font-size:.85rem">At least 10 characters.</span></div>
        <div class="field"><label for="cpc">Confirm new password</label><input id="cpc" type="password" minlength="10" required autocomplete="new-password"></div>
        <button class="btn" id="cpb">Save new password</button>
        <div id="cpo" aria-live="polite"></div>
      </form>
    </section>
  </div>`);
  $('#cpf').onsubmit = async e => {
    e.preventDefault();
    const a = $('#cpn').value, b = $('#cpc').value;
    if (a.length < 10) return $('#cpo').innerHTML = `<div class="alert err">Use at least 10 characters.</div>`;
    if (a !== b) return $('#cpo').innerHTML = `<div class="alert err">The two passwords do not match.</div>`;
    $('#cpb').disabled = true;
    const { error } = await sb.auth.updateUser({ password: a });
    $('#cpb').disabled = false;
    if (error) return $('#cpo').innerHTML = `<div class="alert err">${esc(error.message)}</div>`;
    await audit('password_changed', me.email);
    e.target.reset();
    $('#cpo').innerHTML = `<div class="alert ok">Your password has been changed.</div>`;
  };
};
window.MU_PAGES = Object.assign(window.MU_PAGES || {}, { '/account': account });

/* ---------- SHELL (authenticated layout) ---------- */
window.shell = function (title, content) {
  const path = (location.hash.slice(1) || '/').split('?')[0];
  const nav = NAV.filter(n => !n.roles || n.roles.includes(me.role)).map(n => {
    const on = path === n.href.slice(1);
    return `<a class="nav ${on ? 'active' : ''}" href="${n.href}" ${on ? 'aria-current="page"' : ''}><i data-lucide="${n.icon}" aria-hidden="true"></i><span>${n.label}</span></a>`;
  }).join('');
  $('#root').innerHTML = `
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="shell" id="shell">
    <aside class="sidebar" id="side" aria-label="Main navigation">
      <a class="brand" href="#/dashboard" aria-label="Dashboard">
        <span class="brand-plate"><img class="brand-mark" src="assets/logo-mark.png" alt=""></span>
        <div><span class="brand-name">Outlier Medical Consult</span><small>Outreach management</small></div>
      </a>
      <div class="nav-label hide-collapsed">Workspace</div>
      ${nav}
      <div class="side-foot"><b>${esc(me.full_name)}</b><span>${esc(ROLE_LABELS[me.role] || me.role)}</span><div class="side-theme">${themeToggle()}</div></div>
    </aside>
    <div class="backdrop" id="backdrop"></div>
    <div class="main">
      <header class="topbar">
        <button class="icon-btn menu-btn" id="menu" aria-label="Open navigation menu"><i data-lucide="menu"></i></button>
        <button class="icon-btn collapse-btn" id="collapse" aria-label="Collapse sidebar"><i data-lucide="panel-left"></i></button>
        <div class="crumb" aria-live="polite">${esc(title)}</div>
        <div class="spacer"></div>
        ${installHTML()}
        ${themeToggle()}
        <a class="icon-btn" href="#/notifications" aria-label="Notifications"><i data-lucide="bell"></i><span class="dot" id="bell"></span></a>
        <button class="btn btn-outline btn-sm" id="logout"><i data-lucide="log-out" aria-hidden="true"></i><span class="hide-sm">Sign out</span></button>
      </header>
      <main class="content" id="main" tabindex="-1">${installBannerHTML()}${content}</main>
    </div>
  </div>
  <div class="toasts" id="toasts" aria-live="polite"></div>`;
  $('#menu').onclick = () => { $('#side').classList.add('open'); $('#backdrop').classList.add('show'); };
  $('#backdrop').onclick = closeMenu;
  $('#collapse').onclick = () => $('#shell').classList.toggle('collapsed');
  $('#logout').onclick = async () => { await audit('logout', me.email); await sb.auth.signOut(); go('#/login'); };
  wireTheme(); icons(); updateBell(); syncInstall(); countUp(); pwToggles();
};

/* ---------- PUBLIC LAYOUT ---------- */
window.publicLayout = function (content, opts = {}) {
  // Phones: theme button and menu button in the top bar; Staff Login lives in the menu.
  // Wide screens: page links, install, theme switch and Staff Login in the top bar.
  const wide = window.matchMedia('(min-width: 681px)').matches;
  const minimal = !!opts.minimal;
  const actions = minimal ? '' : wide ? `
      <a class="nav-link" href="#about">About</a>
      <a class="nav-link" href="#departments">Departments</a>
      ${installHTML()}
      ${themeToggle()}
      <a class="btn btn-sm staff-btn" href="#/login">Staff Login</a>` : `
      ${themeToggle()}`;
  $('#root').innerHTML = `
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="notice-bar"><div class="inner"><span>Secure Staff Portal for Community Outreach</span></div></div>
  <header class="public-top">
    <a href="#/" class="brand" aria-label="Outlier Medical Consult home">
      <span class="brand-plate"><img class="brand-mark" src="assets/logo-mark.png" alt=""></span>
      <span class="brand-text"><span class="brand-name">Outlier Medical Consult</span><small>Outreach management</small></span>
    </a>
    ${minimal ? '' : `
    <nav class="public-actions" aria-label="Site">
      ${actions}
      <button type="button" class="icon-btn nav-toggle" id="nav-open" aria-expanded="false" aria-controls="mnav" aria-label="Open menu"><i data-lucide="menu" aria-hidden="true"></i></button>
    </nav>`}
  </header>
  ${minimal ? '' : `
  <div class="drawer-back" id="drawer-back" hidden></div>
  <aside class="drawer" id="mnav" role="dialog" aria-modal="true" aria-label="Site menu" hidden>
    <div class="drawer-head">
      <span class="brand"><span class="brand-plate"><img class="brand-mark" src="assets/logo-mark.png" alt=""></span><span class="brand-name">Outlier Medical Consult</span></span>
      <button type="button" class="icon-btn" id="nav-close" aria-label="Close menu"><i data-lucide="x" aria-hidden="true"></i></button>
    </div>
    <nav class="drawer-links" aria-label="Mobile">
      <a href="#about">About</a>
      <a href="#departments">Departments</a>
      <a href="#/login" class="drawer-cta">Staff Login</a>
    </nav>
  </aside>`}
  <main id="main" tabindex="-1">${content}</main>`;
  wireTheme(); icons(); syncInstall(); revealOnScroll(); pwToggles(); wireDrawer();
};

// Mobile menu: opens from the right, traps focus on its controls, closes with Escape or the overlay, and locks page scroll
function wireDrawer() {
  const open = $('#nav-open'), close = $('#nav-close'), d = $('#mnav'), back = $('#drawer-back');
  if (!open || !d) return;
  const show = v => {
    d.hidden = !v; back.hidden = !v;
    open.setAttribute('aria-expanded', String(v));
    document.body.style.overflow = v ? 'hidden' : '';
    (v ? close : open).focus();
  };
  open.onclick = () => show(true);
  close.onclick = () => show(false);
  back.onclick = () => show(false);
  d.querySelectorAll('a').forEach(a => { a.onclick = () => show(false); });
  if (!window.__drawerKeys) {
    window.__drawerKeys = true;
    document.addEventListener('keydown', e => {
      const dr = document.getElementById('mnav');
      if (!dr || dr.hidden) return;
      if (e.key === 'Escape') { dr.hidden = true; document.getElementById('drawer-back').hidden = true; document.body.style.overflow = ''; document.getElementById('nav-open').focus(); }
    });
  }
}


/* ---------- WELCOME ---------- */
window.welcome = function () {
  const roleCount = Object.keys(ROLE_LABELS).filter(r => !ADMIN_ROLE_SET.includes(r)).length;
  publicLayout(`
  <section class="hero" aria-labelledby="hero-title"><div class="inner">
    <div class="hero-copy">
      <span class="eyebrow"><i data-lucide="heart-pulse" aria-hidden="true"></i> Community healthcare outreach</span>
      <h1 id="hero-title">Better Healthcare. Stronger Communities.</h1>
      <p class="lead">Promoting healthy communities through accessible, coordinated and compassionate healthcare.</p>
      <div class="actions"><a class="btn btn-outline" href="#departments">Explore departments</a></div>
    </div>
    <aside class="hero-panel" aria-label="What the platform does">
      ${[
        ['users', '', 'One permanent Patient ID', 'Every patient keeps one record across all outreaches.'],
        ['shield-check', 'g', 'Protected records', 'Role-based access, secure storage and an audit trail.'],
        ['map-pin', '', 'Outreach campaigns', 'Every registration is linked to a campaign and community.'],
      ].map(([ic, c, t, d]) => `<div class="row"><span class="ico ${c}"><i data-lucide="${ic}" aria-hidden="true"></i></span><div><b>${t}</b><p>${d}</p></div></div>`).join('')}
    </aside>
  </div></section>

  <section class="stats" aria-label="Platform at a glance"><div class="inner">
    <div><b>8</b><span>Clinical departments</span></div>
    <div><b>${roleCount}</b><span>Staff roles</span></div>
    <div><b>1</b><span>Permanent Patient ID</span></div>
  </div></section>

  <div class="wrap">
    <section id="about" class="section-title">
      <span class="eyebrow">About us</span>
      <h2>Care that reaches the community</h2>
      <p>Outlier Medical Consult brings registration, screening, consultation, pharmacy and follow-up care to the people who need it. Each patient keeps one permanent record, so their care follows them from one outreach to the next.</p>
    </section>

    <section id="departments" class="section-title">
      <span class="eyebrow">Departments</span>
      <h2>Coordinated services at every outreach</h2>
      <p>Trained professionals work from connected records, so no one has to repeat their story.</p>
    </section>
    <div class="grid">${ROLE_ICON_LIST.map(([n, ic]) => `
      <article class="dept"><div class="ico"><i data-lucide="${ic}" aria-hidden="true"></i></div>
        <h3>${n}</h3><p>${DEPT_BLURB[n] || ''}</p></article>`).join('')}</div>

    <section class="section-title" aria-labelledby="how-title">
      <span class="eyebrow">How it works</span>
      <h2 id="how-title">Three steps from arrival to follow-up</h2>
    </section>
    <div class="steps">
      <div class="step"><h3>Register</h3><p>Registration creates a permanent Patient ID and links the visit to the current campaign.</p></div>
      <div class="step"><h3>Assess and consult</h3><p>Each department records its findings. Doctors see the complete profile in one place.</p></div>
      <div class="step"><h3>Dispense and follow up</h3><p>Pharmacy dispenses against the prescription. Follow-up dates and referrals are kept on record.</p></div>
    </div>

    <section class="section-title" aria-labelledby="trust-title">
      <span class="eyebrow">Security and trust</span>
      <h2 id="trust-title">Built for confidential care</h2>
    </section>
    <div class="grid trust-grid">
      <div class="trust-item"><i data-lucide="shield-check" aria-hidden="true"></i><div><h3>Role-based access</h3><p>Each staff member sees only the records and tools their role needs.</p></div></div>
      <div class="trust-item"><i data-lucide="users" aria-hidden="true"></i><div><h3>One record per patient</h3><p>A permanent Patient ID connects every outreach, so records are never duplicated.</p></div></div>
      <div class="trust-item"><i data-lucide="clipboard" aria-hidden="true"></i><div><h3>Activity audit trail</h3><p>Sensitive actions are recorded with who did them and when.</p></div></div>
      <div class="trust-item"><i data-lucide="database" aria-hidden="true"></i><div><h3>Encrypted backups</h3><p>Backups are encrypted before they are stored, and the newest copies are kept.</p></div></div>
    </div>
  </div>

  <footer class="public-footer"><div class="wrap footer-grid">
    <div class="f-brand">
      <span class="brand-plate"><img src="assets/logo-mark.png" alt="" width="44" height="44"></span>
      <b>Outlier Medical Consult</b>
      <p>Community healthcare outreach, coordinated through one secure digital platform.</p>
    </div>
    <nav class="f-col" aria-label="Explore"><h3>Explore</h3><a href="#about">About us</a><a href="#departments">Departments</a><a href="#how-title">How it works</a></nav>
    <nav class="f-col" aria-label="Help"><h3>Help</h3><a href="#/login">Forgot password</a></nav>
  </div>
  <div class="wrap f-bottom">
    <p>Patient records and staff dashboards are never publicly accessible.</p>
    <p>&copy; ${new Date().getFullYear()} Outlier Medical Consult</p>
  </div></footer>`);
};

/* ---------- LOGIN (with Remember me and password reset) ---------- */

// Name the actual cause of a failed sign-in, so the person knows what to fix
function signInMessage(error) {
  const m = String((error && error.message) || '').toLowerCase();
  if (!navigator.onLine) return 'You are offline. Connect to the internet and try again.';
  if (m.includes('invalid login')) return 'The email or password is not right. Check for typing mistakes and capital letters, and make sure an old saved password is not filled in. Use "Forgot password?" if needed.';
  if (m.includes('not confirmed')) return 'This email has not been confirmed yet. Ask the administrator to check the account.';
  if (m.includes('banned') || m.includes('suspend') || m.includes('revoked')) return 'This account is locked or has been suspended. Contact the administrator.';
  if (m.includes('too many') || m.includes('rate')) return 'Too many attempts. Wait a few minutes, then try again.';
  return 'Sign-in could not be completed. Please try again. If it keeps happening, contact the administrator.';
}

window.login = function (note = '') {
  publicLayout(`
  <section class="auth-wrap"><div class="card auth-card">
    <div class="brand-lg"><span class="brand-plate"><img src="assets/logo-mark.png" alt="Outlier Medical Consult" style="width:72px;height:72px;display:block"></span></div>
    <h2>Welcome back</h2>
    <p class="sub">Sign in to the Outlier Medical Consult staff portal</p>
    <form id="lf" novalidate>
      <div class="field"><label for="em">Work email</label><input id="em" type="email" required autocomplete="username" placeholder="name@organisation.org"></div>
      <div class="field"><label for="pw">Password</label>
        <div class="pw-wrap"><input id="pw" type="password" required autocomplete="current-password"><button type="button" id="tg" aria-label="Show password">Show</button></div></div>
      <label class="check"><input type="checkbox" id="rm"> <span>Keep me signed in on this device</span></label>
      <button class="btn btn-block" id="si" style="margin-top:.75rem">Sign in</button>
      <p style="text-align:center;margin:1rem 0 0"><a href="#" id="fp">Forgot password?</a></p>
      <div id="lo" aria-live="polite">${note ? `<div class="alert err">${esc(note)}</div>` : ''}</div>
    </form>
  </div></section>`, { minimal: true });
  $('#tg').onclick = () => {
    const i = $('#pw'); const show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    $('#tg').textContent = show ? 'Hide' : 'Show';
    $('#tg').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  };
  $('#fp').onclick = async e => {
    e.preventDefault();
    const email = $('#em').value.trim();
    if (!email) return $('#lo').innerHTML = `<div class="alert err">Enter your work email first.</div>`;
    await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#/login' });
    $('#lo').innerHTML = `<div class="alert ok">If the account exists, a reset link has been sent.</div>`;
  };
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    localStorage.setItem('mu-remember', $('#rm').checked ? '1' : '0');
    $('#si').disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value });
    $('#si').disabled = false;
    if (error) return $('#lo').innerHTML = `<div class="alert err">${esc(signInMessage(error))}</div>`;
    go('#/dashboard');
  };
};

/* ---------- DASHBOARD ---------- */
window.dashboard = async function () {
  const cards = [];
  if (['super_admin', 'admin', 'registration_officer'].includes(me.role)) {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const [t, d] = await Promise.all([
      sb.from('patients').select('*', { count: 'exact', head: true }),
      sb.from('patients').select('*', { count: 'exact', head: true }).gte('created_at', start.toISOString()),
    ]);
    cards.push(kpi('users', t.count ?? 0, 'Total patients'), kpi('user-plus', d.count ?? 0, 'Registered today'));
  }
  if (['doctor', 'pharmacist', 'super_admin', 'admin'].includes(me.role)) {
    const { count } = await sb.from('prescriptions').select('*', { count: 'exact', head: true }).in('status', ['pending', 'partial']);
    cards.push(kpi('pill', count ?? 0, 'Open prescriptions'));
  }
  if (['inventory_officer', 'super_admin', 'admin'].includes(me.role)) {
    const { data } = await sb.from('inventory_items').select('current_qty,reorder_level');
    cards.push(kpi('alert-triangle', (data || []).filter(i => i.current_qty <= i.reorder_level).length, 'Items at or below reorder level'));
  }
  const { data: notes } = await sb.from('notifications').select('title,body,created_at,read_at').order('created_at', { ascending: false }).limit(5);
  const h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const actions = QUICK[me.role] || [];

  shell('Dashboard', `
  <div class="page-head"><div>
    <h1>${greet}, ${esc(me.full_name.split(' ')[0])}</h1>
    <p>${esc(ROLE_LABELS[me.role] || me.role)} &middot; ${today}</p>
  </div></div>
  ${cards.length ? `<div class="grid">${cards.join('')}</div>` : ''}
  <div class="two-col section">
    <section class="card" aria-labelledby="qa-title">
      <div class="card-head"><h2 id="qa-title">Quick actions</h2></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr))">
        ${actions.map(([href, ic, label, desc]) => `
          <a class="action-card" href="${href}"><span class="ico"><i data-lucide="${ic}" aria-hidden="true"></i></span>
            <b>${label}</b><span class="muted">${desc}</span></a>`).join('')}
      </div>
    </section>
    <section class="card" aria-labelledby="rn-title">
      <div class="card-head"><h2 id="rn-title">Recent notifications</h2><a href="#/notifications">View all</a></div>
      ${(notes || []).length ? (notes || []).map(n => `
        <div class="note ${n.read_at ? '' : 'unread'}">
          <b>${esc(n.title)}</b><span>${esc(n.body)}</span><small class="muted">${fmt(n.created_at)}</small>
        </div>`).join('') : empty('bell', 'No notifications yet.')}
    </section>
  </div>`);
};


/* ---------- STAFF ACCOUNTS: overview, search, filters, one-click actions ---------- */
const ADMIN_ROLE_SET = ['super_admin', 'admin'];
const STATUS_BADGE = { active: ['ok', 'Active'], suspended: ['warn', 'Suspended'], revoked: ['danger', 'Revoked'] };

// Ask for a reason before suspending or revoking. Resolves to the reason, or null if cancelled.
function askReason(title, text, confirmLabel, danger) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-back';
    wrap.innerHTML = `<div class="modal card" role="dialog" aria-modal="true" aria-labelledby="ar-t">
      <h2 id="ar-t">${esc(title)}</h2><p class="muted">${esc(text)}</p>
      <div class="field"><label for="ar-r">Reason (recorded in the audit log)</label>
        <textarea id="ar-r" maxlength="300" placeholder="For example: left the outreach team"></textarea></div>
      <div id="ar-e" class="alert err" hidden></div>
      <div class="row-actions" style="justify-content:flex-end">
        <button class="btn btn-outline" id="ar-c" type="button">Cancel</button>
        <button class="btn ${danger ? 'btn-danger' : ''}" id="ar-ok" type="button">${esc(confirmLabel)}</button></div></div>`;
    document.body.appendChild(wrap);
    const ta = wrap.querySelector('#ar-r'); ta.focus();
    const close = v => { document.removeEventListener('keydown', onKey); wrap.remove(); resolve(v); };
    const onKey = e => { if (e.key === 'Escape') close(null); };
    document.addEventListener('keydown', onKey);
    wrap.querySelector('#ar-c').onclick = () => close(null);
    wrap.querySelector('#ar-ok').onclick = () => {
      const v = ta.value.trim();
      if (v.length < 5) { const e = wrap.querySelector('#ar-e'); e.hidden = false; e.textContent = 'Please give a reason of at least 5 characters.'; return; }
      close(v);
    };
  });
}


/* ---------- TEMPORARY PASSWORD: shown in a panel that stays until closed; can be copied or shared ---------- */
function credentialsMessage(email, password) {
  const site = location.origin + location.pathname;
  return `Outlier Medical Consult - staff sign-in\nSign in here: ${site}\nWork email: ${email}\nTemporary password: ${password}\n\nYou will be asked to choose your own password when you first sign in. Keep this message private.`;
}
function showCredentials({ email, password, heading }) {
  document.getElementById('cred-modal')?.remove();
  const text = credentialsMessage(email, password);
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;
  const wrap = document.createElement('div');
  wrap.className = 'modal-back'; wrap.id = 'cred-modal';
  wrap.innerHTML = `<div class="modal card cred" role="dialog" aria-modal="true" aria-labelledby="cred-t">
    <h2 id="cred-t">${esc(heading)}</h2>
    <p class="muted">Share these details privately with <b>${esc(email)}</b>. The password is shown only now.</p>
    <div class="cred-row"><span class="label">Work email</span><span class="cred-val" id="cred-email">${esc(email)}</span></div>
    <div class="cred-row"><span class="label">Temporary password</span><span class="cred-val num" id="cred-pw">${esc(password)}</span></div>
    <div class="cred-actions">
      <button class="btn btn-outline" id="cred-copy" type="button"><i data-lucide="copy" aria-hidden="true"></i> Copy</button>
      <a class="btn btn-wa" id="cred-wa" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener"><i data-lucide="message-circle" aria-hidden="true"></i> WhatsApp</a>
      ${canShare ? `<button class="btn btn-outline" id="cred-share" type="button"><i data-lucide="share-2" aria-hidden="true"></i> Share</button>` : ''}
    </div>
    <p class="muted cred-note">Recipient signs in, then must choose a new password. If they cannot sign in, reset the password from Staff Accounts.</p>
    <button class="btn btn-block" id="cred-done" type="button">Done</button>
  </div>`;
  document.body.appendChild(wrap);
  icons();
  const close = () => { document.removeEventListener('keydown', onKey); wrap.remove(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  wrap.querySelector('#cred-done').onclick = close;
  wrap.querySelector('#cred-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(text); toast('Copied. Paste it into WhatsApp or any app.'); }
    catch (e) { toast('Could not copy automatically. Select the password and copy it.', 'err'); }
  };
  if (canShare) wrap.querySelector('#cred-share').onclick = () => navigator.share({ title: 'Outlier Medical Consult sign-in', text }).catch(() => {});
  wrap.querySelector('#cred-done').focus();
}

window.staff = async function () {
  const isSuper = me.role === 'super_admin';
  const { data: people, error } = await sb.from('profiles')
    .select('id,full_name,email,role,department,status,status_reason,is_active').order('full_name');
  const all = people || [];
  const statusOf = p => p.status || (p.is_active ? 'active' : 'suspended');
  const roleOptions = (sel, allowAdmin) => Object.entries(ROLE_LABELS)
    .filter(([v]) => allowAdmin || !ADMIN_ROLE_SET.includes(v))
    .map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const roleFilter = Object.entries(ROLE_LABELS).map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('');
  const tally = s => all.filter(p => statusOf(p) === s).length;

  shell('Staff accounts', `
  <div class="page-head">
    <div><h1>Staff accounts</h1>
      <p>${isSuper ? 'Super administrator: you manage every account, including administrators.' : 'Administrator: you manage staff accounts. Administrator accounts are managed by the super administrator.'}</p></div>
    <button class="btn" id="st-add" type="button" aria-expanded="false" aria-controls="st-panel"><i data-lucide="user-plus" aria-hidden="true"></i> Add account</button>
  </div>

  <div class="grid stat-row">
    ${kpi('users', all.length, 'Total accounts')}
    ${kpi('check-circle', tally('active'), 'Active')}
    ${kpi('pause-circle', tally('suspended'), 'Suspended')}
    ${kpi('ban', tally('revoked'), 'Revoked')}
  </div>

  <section id="st-panel" class="card section" hidden aria-labelledby="create-title">
    <div class="card-head"><h2 id="create-title">New account</h2></div>
    <form id="sf" class="form-grid" novalidate>
      <div class="field"><label for="sn">Full name *</label><input id="sn" required autocomplete="off" maxlength="120"></div>
      <div class="field"><label for="se">Work email *</label><input id="se" type="email" required autocomplete="off" placeholder="name@organisation.org"></div>
      <div class="field"><label for="sr">Role *</label><select id="sr" required>${roleOptions('', isSuper)}</select></div>
      <div class="field"><label for="sd">Department</label><input id="sd" maxlength="80" placeholder="e.g. Outreach A"></div>
      <div class="form-actions full"><button class="btn" id="scb" type="submit">Create account</button><button class="btn btn-outline" id="sc-cancel" type="button">Close</button></div>
    </form>
    <div id="sout" aria-live="polite"></div>
  </section>

  <section class="card section" aria-labelledby="all-title">
    <div class="card-head">
      <h2 id="all-title">Accounts <span class="muted" id="st-count" style="font-weight:600;font-size:.95rem"></span></h2>
    </div>
    ${error ? `<div class="alert err">${esc(error.message)}</div>` : ''}
    <div class="toolbar">
      <div class="field"><label for="st-q">Search</label><input id="st-q" type="search" placeholder="Name or email" autocomplete="off"></div>
      <div class="field"><label for="st-role">Role</label><select id="st-role"><option value="">All roles</option>${roleFilter}</select></div>
      <div class="field"><label for="st-status">Status</label><select id="st-status"><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="revoked">Revoked</option></select></div>
    </div>
    <div class="table-wrap"><table class="responsive">
      <thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Department</th><th scope="col">Status</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
      <tbody id="st-body"></tbody>
    </table></div>
  </section>

  <details class="card section">
    <summary class="perm-summary"><h2 style="display:inline;font-size:1.05rem">Who can do what</h2></summary>
    <div class="table-wrap" style="margin-top:.75rem"><table class="responsive">
      <thead><tr><th scope="col">Action</th><th scope="col">Super administrator</th><th scope="col">Administrator</th></tr></thead>
      <tbody>
        <tr><td data-label="Action">Create accounts and assign roles</td><td data-label="Super administrator">Any role</td><td data-label="Administrator">Staff roles only</td></tr>
        <tr><td data-label="Action">Reset passwords</td><td data-label="Super administrator">Any account</td><td data-label="Administrator">Staff accounts</td></tr>
        <tr><td data-label="Action">Suspend or revoke</td><td data-label="Super administrator">Any account</td><td data-label="Administrator">Staff accounts</td></tr>
        <tr><td data-label="Action">Restore a revoked account</td><td data-label="Super administrator">Yes</td><td data-label="Administrator">No</td></tr>
        <tr><td data-label="Action">Create or manage administrators</td><td data-label="Super administrator">Yes</td><td data-label="Administrator">No</td></tr>
        <tr><td data-label="Action">Outreach, exports, inventory, audit log, notifications</td><td data-label="Super administrator">Yes</td><td data-label="Administrator">Yes</td></tr>
        <tr><td data-label="Action">Clinical records (diagnoses, results)</td><td data-label="Super administrator">No</td><td data-label="Administrator">No</td></tr>
      </tbody></table></div>
    <p class="muted" style="margin:.75rem 0 0;font-size:.9rem">Suspended and revoked accounts cannot sign in. The system always keeps at least one active super administrator.</p>
  </details>`);

  function rowHTML(p) {
    const self = p.id === me.id;
    const adminTarget = ADMIN_ROLE_SET.includes(p.role);
    const locked = self || (adminTarget && !isSuper);
    const s = statusOf(p);
    const [tone, label] = STATUS_BADGE[s] || STATUS_BADGE.active;
    const nm = esc(p.full_name);
    const acts = [];
    if (!locked) {
      acts.push(`<button class="btn btn-sm" data-act="save" data-id="${p.id}" type="button">Save</button>`);
      acts.push(`<button class="btn btn-outline btn-sm" data-act="reset" data-id="${p.id}" data-email="${esc(p.email)}" type="button">Reset password</button>`);
      if (isSuper) acts.push(`<button class="btn btn-danger btn-sm" data-act="delete" data-id="${p.id}" data-email="${esc(p.email)}" data-name="${nm}" type="button">Delete</button>`);
      if (s === 'active') {
        acts.push(`<button class="btn btn-outline btn-sm" data-act="suspend" data-id="${p.id}" data-name="${nm}" type="button">Suspend</button>`);
        acts.push(`<button class="btn btn-danger btn-sm" data-act="revoke" data-id="${p.id}" data-name="${nm}" type="button">Revoke</button>`);
      } else if (s === 'suspended') {
        acts.push(`<button class="btn btn-sm" data-act="reactivate" data-id="${p.id}" data-name="${nm}" type="button">Reactivate</button>`);
        acts.push(`<button class="btn btn-danger btn-sm" data-act="revoke" data-id="${p.id}" data-name="${nm}" type="button">Revoke</button>`);
      } else if (isSuper) {
        acts.push(`<button class="btn btn-sm" data-act="reactivate" data-id="${p.id}" data-name="${nm}" type="button">Restore</button>`);
      }
    }
    const edit = locked
      ? esc(ROLE_LABELS[p.role] || p.role)
      : `<label class="visually-hidden" for="r-${p.id}">Role for ${nm}</label><select id="r-${p.id}">${roleOptions(p.role, isSuper)}</select>`;
    const dept = locked
      ? esc(p.department || '-')
      : `<label class="visually-hidden" for="d-${p.id}">Department for ${nm}</label><input id="d-${p.id}" value="${esc(p.department || '')}" maxlength="80" placeholder="Department">`;
    return `<tr>
      <td data-label="Name"><b>${nm}</b>${self ? ' ' + badge('You', 'info') : ''}<br><span class="muted" style="font-size:.86rem">${esc(p.email)}</span></td>
      <td data-label="Role">${edit}</td>
      <td data-label="Department">${dept}</td>
      <td data-label="Status">${badge(label, tone)}${s !== 'active' && p.status_reason ? `<br><span class="muted" style="font-size:.82rem">${esc(p.status_reason)}</span>` : ''}</td>
      <td data-label="Actions"><div class="row-actions">${acts.join('') || '<span class="muted" style="font-size:.86rem">Locked</span>'}</div></td></tr>`;
  }

  const state = { q: '', role: '', status: '' };
  const tbody = $('#st-body');
  function render() {
    const q = state.q.trim().toLowerCase();
    const rows = all.filter(p => (!q || (p.full_name + ' ' + p.email).toLowerCase().includes(q))
      && (!state.role || p.role === state.role) && (!state.status || statusOf(p) === state.status));
    tbody.innerHTML = rows.map(rowHTML).join('') || `<tr><td colspan="5">${empty('search', 'No accounts match these filters.')}</td></tr>`;
    $('#st-count').textContent = `${rows.length} of ${all.length}`;
    icons();
  }
  $('#st-q').oninput = e => { state.q = e.target.value; render(); };
  $('#st-role').onchange = e => { state.role = e.target.value; render(); };
  $('#st-status').onchange = e => { state.status = e.target.value; render(); };
  render();

  const panel = $('#st-panel'), addBtn = $('#st-add');
  const togglePanel = show => { panel.hidden = !show; addBtn.setAttribute('aria-expanded', String(show)); if (show) $('#sn').focus(); };
  addBtn.onclick = () => togglePanel(panel.hidden);
  $('#sc-cancel').onclick = () => togglePanel(false);

  async function callStaff(body) {
    const { data, error } = await sb.functions.invoke('create-staff', { body });
    if (error) {
      let message = 'The request could not be completed. Please try again.';
      try { const j = await error.context.json(); if (j?.error) message = j.error; } catch (e) { /* keep default */ }
      throw new Error(message);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }
  const reveal = (d, intro) => `<div class="alert ok"><b>${esc(intro)} ${esc(d.email)}</b><br>
    Temporary password (shown once. Share it privately; it must be changed at first sign-in):
    <span class="num" style="font-size:1.05rem;user-select:all">${esc(d.temporary_password)}</span></div>`;

  $('#sf').onsubmit = async e => {
    e.preventDefault();
    if ($('#sr').value === 'super_admin' && !confirm('Create a SUPER ADMINISTRATOR? They will have full control, including managing other administrators and super administrators.')) return;
    const btn = $('#scb'); btn.disabled = true;
    try {
      const d = await callStaff({ action: 'create', full_name: $('#sn').value.trim(), email: $('#se').value.trim(),
        role: $('#sr').value, department: $('#sd').value.trim() || null });
      $('#sout').innerHTML = `<div class="alert ok">Account created for <b>${esc(d.email)}</b>. Share the temporary password from the panel.</div>`;
      showCredentials({ email: d.email, password: d.temporary_password, heading: 'Account created' });
      e.target.reset();
    } catch (err) { $('#sout').innerHTML = `<div class="alert err">${esc(err.message)}</div>`; }
    btn.disabled = false;
  };

  // One handler for every row action
  tbody.onclick = async e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const id = b.dataset.id, act = b.dataset.act;
    try {
      if (act === 'save') {
        b.disabled = true;
        await callStaff({ action: 'set_role', user_id: id, role: $(`#r-${id}`).value, department: $(`#d-${id}`).value.trim() || null });
        toast('Saved'); return staff();
      }
      if (act === 'reset') {
        if (!confirm(`Create a new temporary password for ${b.dataset.email}? Their current password will stop working.`)) return;
        const d = await callStaff({ action: 'reset_password', user_id: id });
        showCredentials({ email: d.email, password: d.temporary_password, heading: 'New temporary password' });
        return;
      }
      if (act === 'suspend' || act === 'revoke') {
        const revoke = act === 'revoke';
        const reason = await askReason(
          revoke ? `Revoke ${b.dataset.name}?` : `Suspend ${b.dataset.name}?`,
          revoke ? 'The account is blocked. Only the super administrator can restore it.' : 'The account is blocked until an administrator reactivates it.',
          revoke ? 'Revoke account' : 'Suspend account', revoke);
        if (!reason) return;
        await callStaff({ action: act, user_id: id, reason });
        toast(revoke ? 'Account revoked' : 'Account suspended');
        return staff();
      }
      if (act === 'delete') {
        const typed = prompt(`Delete ${b.dataset.name}?\nIf the account has recorded work, it is archived instead: personal details are removed, access is blocked, and patient records stay linked.\nType the email address to confirm:\n${b.dataset.email}`);
        if (typed === null) return;
        if (typed.trim().toLowerCase() !== b.dataset.email.toLowerCase()) return toast('The email did not match. Nothing was deleted.', 'err');
        const dr = await callStaff({ action: 'delete', user_id: id });
        toast(dr.archived ? 'Account archived: personal details removed, access blocked, records kept.' : 'Account deleted');
        return staff();
      }
      if (act === 'reactivate') {
        await callStaff({ action: 'reactivate', user_id: id });
        toast('Account restored');
        return staff();
      }
    } catch (err) { toast(err.message, 'err'); b.disabled = false; }
  };
};

/* ---------- BACKUPS (super administrator): encrypted, retained, verifiable ---------- */
ACCESS['/backups'] = ['super_admin'];
NAV.push({ href: '#/backups', label: 'Backups', icon: 'database', roles: ['super_admin'] });
window.backups = async function () {
  shell('Backups', `
  <div class="page-head"><div>
    <h1>Backups</h1>
    <p>Encrypted copies of all patient, staff, clinical and audit data. The newest 30 are kept.</p>
  </div></div>
  <section class="card" aria-labelledby="bk-title">
    <div class="card-head"><h2 id="bk-title">Create a backup</h2></div>
    <p class="muted">Run one before major changes and at least once a week. Each backup is encrypted with the project's backup key before it is stored.</p>
    <button class="btn" id="bk-run" type="button">Run backup now</button>
    <div id="bk-out" aria-live="polite" style="margin-top:.75rem"></div>
  </section>
  <section class="card section" aria-labelledby="bk-list">
    <div class="card-head"><h2 id="bk-list">Stored backups</h2></div>
    <div id="bk-table"><div class="empty">Loading…</div></div>
  </section>`);

  const fmtBytes = n => n == null ? '-' : n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  async function call(body) {
    const { data, error } = await sb.functions.invoke('backup-run', { body });
    if (error) {
      let message = 'The backup could not be completed. Please try again.';
      try { const j = await error.context.json(); if (j?.error) message = j.error; } catch (e) { /* keep default */ }
      throw new Error(message);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }
  async function loadList() {
    try {
      const { backups: list } = await call({ action: 'list' });
      $('#bk-table').innerHTML = list.length ? `<div class="table-wrap"><table class="responsive">
        <thead><tr><th scope="col">Backup</th><th scope="col">Created</th><th scope="col">Size</th><th scope="col">Status</th></tr></thead>
        <tbody>${list.map((b, i) => `<tr><td data-label="Backup" class="num">${esc(b.name)}</td>
          <td data-label="Created">${fmt(b.created)}</td><td data-label="Size">${fmtBytes(b.size)}</td>
          <td data-label="Status">${i === 0 ? badge('Latest', 'ok') : badge('Stored')}</td></tr>`).join('')}</tbody></table></div>`
        : empty('database', 'No backups yet. Run the first backup now.');
    } catch (err) { $('#bk-table').innerHTML = `<div class="alert err">${esc(err.message)}</div>`; }
  }
  $('#bk-run').onclick = async () => {
    if (!confirm('Create an encrypted backup now? This can take a minute on a large database.')) return;
    const btn = $('#bk-run'); btn.disabled = true; btn.textContent = 'Backing up…';
    try {
      const d = await call({ action: 'run' });
      const total = Object.values(d.counts).reduce((a, b) => a + b, 0);
      $('#bk-out').innerHTML = `<div class="alert ok">Backup saved: <b class="num">${esc(d.file)}</b> (${total.toLocaleString('en-GB')} records, ${fmtBytes(d.bytes)}).</div>`;
      loadList();
    } catch (err) { $('#bk-out').innerHTML = `<div class="alert err">${esc(err.message)}</div>`; }
    btn.disabled = false; btn.textContent = 'Run backup now';
  };
  loadList();
};

window.MU_PAGES['/backups'] = backups;


/* ---------- NOTIFICATIONS: broadcast to everyone, a group or a role; personal read receipts ---------- */
const AUDIENCES = [
  ['all', 'Everyone (all active staff)'],
  ['group:clinical', 'All clinical staff'],
  ['group:admins', 'Administrators only'],
  ['doctor', 'Doctors'], ['pharmacist', 'Pharmacists'], ['inventory_officer', 'Inventory officers'],
  ['registration_officer', 'Registration officers'], ['nursing_officer', 'Nursing officers'],
  ['outreach_coordinator', 'Outreach coordinators'],
];
const audienceLabel = a => (AUDIENCES.find(x => x[0] === a) || [null, ROLE_LABELS[a] || a])[1];

// Notifications this person can see, with their own read status
async function fetchNotifications(limit = 100) {
  const [{ data: list }, { data: reads }] = await Promise.all([
    sb.from('notifications').select('id,title,body,audience,sender_name,created_at,read_at,recipient_id')
      .order('created_at', { ascending: false }).limit(limit),
    sb.from('notification_reads').select('notification_id').eq('user_id', me.id),
  ]);
  const seen = new Set((reads || []).map(r => r.notification_id));
  return (list || []).map(n => ({ ...n, unread: !n.read_at && !seen.has(n.id) }));
}
async function markRead(ids) {
  if (!ids.length) return;
  await sb.from('notification_reads').upsert(ids.map(id => ({ notification_id: id, user_id: me.id })), { onConflict: 'notification_id,user_id', ignoreDuplicates: true });
}

window.updateBell = async function () {
  const b = document.getElementById('bell'); if (!b) return;
  const list = await fetchNotifications(100);
  const n = list.filter(x => x.unread).length;
  b.textContent = n > 9 ? '9+' : n;
  b.style.display = n ? 'grid' : 'none';
  b.setAttribute('aria-label', n ? `${n} unread notifications` : 'No unread notifications');
};

window.notifications = async function () {
  const list = await fetchNotifications(100);
  const isAdminUser = isAdminRole(me.role);
  let recipients = {};
  let sentReads = {};
  if (isAdminUser) {
    const sent = list.filter(n => n.sender_name).slice(0, 20);
    if (sent.length) {
      const { data: rd } = await sb.from('notification_reads').select('notification_id').in('notification_id', sent.map(s => s.id));
      (rd || []).forEach(r => { sentReads[r.notification_id] = (sentReads[r.notification_id] || 0) + 1; });
    }
    const { data: people } = await sb.from('profiles').select('role,status');
    const active = (people || []).filter(x => (x.status || 'active') === 'active');
    recipients = {
      all: active.length,
      'group:clinical': active.filter(x => CLINICAL.includes(x.role)).length,
      'group:admins': active.filter(x => ADMIN_ROLE_SET.includes(x.role)).length,
    };
    active.forEach(x => { recipients[x.role] = (recipients[x.role] || 0) + 1; });
  }

  const compose = isAdminUser ? `
  <section class="card" aria-labelledby="compose-title">
    <div class="card-head"><h2 id="compose-title">Send a notification</h2></div>
    <form id="nf" novalidate>
      <div class="form-grid">
        <div class="field"><label for="n-aud">Send to *</label>
          <select id="n-aud">${AUDIENCES.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select>
          <span class="muted" id="n-count" style="font-size:.86rem"></span></div>
        <div class="field"><label for="n-title">Title *</label><input id="n-title" maxlength="120" required placeholder="e.g. Outreach starts Monday"></div>
        <div class="field full"><label for="n-body">Message *</label><textarea id="n-body" maxlength="1000" required placeholder="Short, clear and without patient names or medical details."></textarea>
          <span class="muted" style="font-size:.86rem"><span id="n-len">0</span> / 1000 characters. Patient names and medical details must not be sent in notifications.</span></div>
      </div>
      <div class="row-actions"><button class="btn" id="n-send" type="submit">Send notification</button><span class="muted" style="font-size:.86rem">Up to 20 per hour.</span></div>
      <div id="n-out" aria-live="polite"></div>
    </form>
  </section>` : '';

  const history = isAdminUser ? `
  <section class="card section" aria-labelledby="hist-title">
    <div class="card-head"><h2 id="hist-title">Sent recently</h2></div>
    ${list.filter(n => n.sender_name).length ? `<div class="table-wrap"><table class="responsive">
      <thead><tr><th scope="col">Sent</th><th scope="col">To</th><th scope="col">Message</th><th scope="col">Read by</th></tr></thead>
      <tbody>${list.filter(n => n.sender_name).slice(0, 20).map(n => {
        const total = recipients[n.audience] ?? '-';
        const read = sentReads[n.id] || 0;
        return `<tr><td data-label="Sent">${fmt(n.created_at)}</td><td data-label="To">${esc(audienceLabel(n.audience))}</td>
          <td data-label="Message"><b>${esc(n.title)}</b><br><span class="muted" style="font-size:.88rem">${esc(n.body)}</span></td>
          <td data-label="Read by" class="num">${read} of ${total}</td></tr>`; }).join('')}</tbody></table></div>`
      : empty('bell', 'Nothing sent yet.')}
  </section>` : '';

  const unread = list.filter(n => n.unread);
  shell('Notifications', `
  <div class="page-head"><div><h1>Notifications</h1><p>${unread.length ? `${unread.length} unread` : 'You are up to date.'}</p></div>
    ${unread.length ? `<button class="btn btn-outline btn-sm" id="mark-all" type="button">Mark all as read</button>` : ''}</div>
  ${compose}
  <section class="card ${isAdminUser ? 'section' : ''}" aria-labelledby="inbox-title">
    <div class="card-head"><h2 id="inbox-title">Inbox</h2></div>
    ${list.length ? list.map(n => `
      <article class="note ${n.unread ? 'unread' : ''}" style="padding:.9rem 0">
        <div class="card-head" style="margin:0"><b>${esc(n.title)}</b>${n.unread ? badge('New', 'info') : ''}</div>
        <p style="margin:.25rem 0">${esc(n.body)}</p>
        <span class="muted" style="font-size:.86rem">${n.sender_name ? 'From ' + esc(n.sender_name) : 'System'} &middot; ${fmt(n.created_at)}</span>
        ${n.unread ? `<div style="margin-top:.5rem"><button class="btn btn-outline btn-sm mark" data-id="${n.id}" type="button">Mark as read</button></div>` : ''}
      </article>`).join('') : empty('bell', 'No notifications yet.')}
  </section>
  ${history}`);

  $$('.mark').forEach(b => b.onclick = async () => { await markRead([b.dataset.id]); notifications(); });
  if ($('#mark-all')) $('#mark-all').onclick = async () => { await markRead(unread.map(n => n.id)); notifications(); };

  if (isAdminUser) {
    const audSel = $('#n-aud');
    const showCount = () => { const k = audSel.value; $('#n-count').textContent = `Will reach about ${recipients[k] ?? 0} active ${recipients[k] === 1 ? 'person' : 'people'}.`; };
    audSel.onchange = showCount; showCount();
    $('#n-body').oninput = e => $('#n-len').textContent = e.target.value.length;
    $('#nf').onsubmit = async e => {
      e.preventDefault();
      const title = $('#n-title').value.trim(), body = $('#n-body').value.trim(), audience = audSel.value;
      if (!title || !body) return $('#n-out').innerHTML = `<div class="alert err">Enter a title and a message.</div>`;
      if (!confirm(`Send "${title}" to ${audienceLabel(audience)}? This cannot be unsent.`)) return;
      const btn = $('#n-send'); btn.disabled = true;
      const { error } = await sb.from('notifications').insert({ title, body, audience, sender_id: me.id, sender_name: me.full_name });
      btn.disabled = false;
      if (error) return $('#n-out').innerHTML = `<div class="alert err">${esc(errMsg(error))}</div>`;
      await audit('notification_sent', `${audience}: ${title}`);
      toast('Notification sent');
      notifications();
    };
  }
  updateBell();
};
window.MU_PAGES['/notifications'] = notifications;


/* ---------- OUTREACH: several campaigns, full details, saved and editable ---------- */
const OUTREACH_STATUS = { planned: ['info', 'Planned'], active: ['ok', 'Active'], completed: ['warn', 'Completed'] };
window.outreachPage = async function () {
  const canEdit = isAdminRole(me.role) || me.role === 'outreach_coordinator';
  const [{ data: camps, error }, { data: pts }, { data: staffList }] = await Promise.all([
    sb.from('outreach_campaigns').select('*').order('starts_on', { ascending: false, nullsFirst: false }),
    sb.from('patients').select('outreach_id'),
    sb.from('profiles').select('id,full_name,role,status').in('role', ['outreach_coordinator', 'admin', 'super_admin']),
  ]);
  const list = camps || [];
  const counts = {};
  (pts || []).forEach(x => { if (x.outreach_id) counts[x.outreach_id] = (counts[x.outreach_id] || 0) + 1; });
  const today = new Date().toISOString().slice(0, 10);
  const stateOf = c => c.status || 'planned';
  const tally = s => list.filter(c => stateOf(c) === s).length;
  const coordOptions = sel => `<option value="">Not assigned</option>` + (staffList || [])
    .filter(s => (s.status || 'active') === 'active')
    .map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.full_name)}</option>`).join('');
  const dt = d => d ? fmtD(d) : '-';

  const row = c => {
    const [tone, label] = OUTREACH_STATUS[stateOf(c)] || OUTREACH_STATUS.planned;
    const period = c.starts_on ? `${dt(c.starts_on)}${c.ends_on ? ' to ' + dt(c.ends_on) : ''}` : '-';
    const coord = (staffList || []).find(s => s.id === c.coordinator_id);
    return `<tr>
      <td data-label="Campaign"><b>${esc(c.name)}</b><br><span class="muted num" style="font-size:.84rem">${esc(c.code)}</span></td>
      <td data-label="Place">${esc(c.community || '-')}${c.location ? '<br><span class="muted" style="font-size:.86rem">' + esc(c.location) + '</span>' : ''}</td>
      <td data-label="Dates">${period}</td>
      <td data-label="Coordinator">${coord ? esc(coord.full_name) : '<span class="muted">Not assigned</span>'}</td>
      <td data-label="Patients" class="num">${counts[c.id] || 0}</td>
      <td data-label="Status">${badge(label, tone)}</td>
      <td data-label="Actions">${canEdit ? `<div class="row-actions"><button class="btn btn-outline btn-sm edit-camp" data-id="${c.id}" type="button">Edit details</button></div>` : ''}</td>
    </tr>`;
  };

  shell('Outreach', `
  <div class="page-head">
    <div><h1>Outreach campaigns</h1><p>Each outreach has its own dates, place, coordinator and records. Registrations are linked to one campaign.</p></div>
    ${canEdit ? `<button class="btn" id="oc-new" type="button" aria-expanded="false" aria-controls="oc-panel"><i data-lucide="plus" aria-hidden="true"></i> New outreach</button>` : ''}
  </div>
  <div class="grid stat-row">
    ${kpi('map-pin', list.length, 'All outreaches')}
    ${kpi('check-circle', tally('active'), 'Active')}
    ${kpi('clock', tally('planned'), 'Planned')}
    ${kpi('clipboard', tally('completed'), 'Completed')}
  </div>
  ${error ? `<div class="alert err">${esc(error.message)}</div>` : ''}

  ${canEdit ? `<section id="oc-panel" class="card section" hidden aria-labelledby="oc-title">
    <div class="card-head"><h2 id="oc-title">New outreach</h2></div>
    <form id="ocf" class="form-grid" novalidate>
      <input type="hidden" id="oc-id">
      <div class="field"><label for="oc-name">Outreach name *</label><input id="oc-name" required maxlength="120" placeholder="e.g. Ibadan North community outreach"></div>
      <div class="field"><label for="oc-code">Code *</label><input id="oc-code" required maxlength="24" placeholder="e.g. IBN-2027-01" style="text-transform:uppercase"></div>
      <div class="field"><label for="oc-comm">Community</label><input id="oc-comm" maxlength="120"></div>
      <div class="field"><label for="oc-loc">Venue or location</label><input id="oc-loc" maxlength="160"></div>
      <div class="field"><label for="oc-start">Start date *</label><input id="oc-start" type="date" required></div>
      <div class="field"><label for="oc-end">End date</label><input id="oc-end" type="date"></div>
      <div class="field"><label for="oc-status">Status</label><select id="oc-status"><option value="planned">Planned</option><option value="active">Active</option><option value="completed">Completed</option></select></div>
      <div class="field"><label for="oc-coord">Coordinator</label><select id="oc-coord">${coordOptions('')}</select></div>
      <div class="field full"><label for="oc-notes">Notes</label><textarea id="oc-notes" maxlength="2000" placeholder="Services offered, partners, logistics. Do not enter patient names."></textarea></div>
      <div class="form-actions full"><button class="btn" id="oc-save" type="submit">Create outreach</button><button class="btn btn-outline" id="oc-cancel" type="button">Close</button></div>
      <div id="oc-out" class="full" aria-live="polite"></div>
    </form>
  </section>` : ''}

  <section class="card section" aria-labelledby="oc-list">
    <div class="card-head"><h2 id="oc-list">All outreaches <span class="muted" style="font-weight:600;font-size:.95rem">${list.length}</span></h2></div>
    ${list.length ? `<div class="table-wrap"><table class="responsive">
      <thead><tr><th scope="col">Outreach</th><th scope="col">Place</th><th scope="col">Dates</th><th scope="col">Coordinator</th><th scope="col">Patients</th><th scope="col">Status</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
      <tbody>${list.map(row).join('')}</tbody></table></div>`
      : empty('map-pin', canEdit ? 'No outreaches yet. Create the first one.' : 'No outreaches have been created yet.')}
  </section>`);

  const panel = $('#oc-panel'), newBtn = $('#oc-new');
  const open = (show, focus = true) => { if (!panel) return; panel.hidden = !show; if (newBtn) newBtn.setAttribute('aria-expanded', String(show)); if (show && focus) $('#oc-name').focus(); };
  if (newBtn) newBtn.onclick = () => { resetForm(); open(panel.hidden); };
  if ($('#oc-cancel')) $('#oc-cancel').onclick = () => open(false);

  function resetForm() {
    $('#ocf').reset(); $('#oc-id').value = ''; $('#oc-save').textContent = 'Create outreach'; $('#oc-out').innerHTML = '';
    $('#oc-title').textContent = 'New outreach';
  }
  function fill(c) {
    $('#oc-id').value = c.id; $('#oc-name').value = c.name || ''; $('#oc-code').value = c.code || '';
    $('#oc-comm').value = c.community || ''; $('#oc-loc').value = c.location || '';
    $('#oc-start').value = c.starts_on || ''; $('#oc-end').value = c.ends_on || '';
    $('#oc-status').value = stateOf(c); $('#oc-coord').value = c.coordinator_id || '';
    $('#oc-notes').value = c.notes || '';
    $('#oc-save').textContent = 'Save changes'; $('#oc-title').textContent = 'Edit outreach';
    $('#oc-out').innerHTML = '';
  }
  $$('.edit-camp').forEach(b => b.onclick = () => {
    const c = list.find(x => x.id === b.dataset.id); if (!c) return;
    fill(c); open(true);
  });

  if ($('#ocf')) $('#ocf').onsubmit = async e => {
    e.preventDefault();
    const id = $('#oc-id').value;
    const start = $('#oc-start').value, end = $('#oc-end').value;
    const msg = t => { $('#oc-out').innerHTML = `<div class="alert err">${esc(t)}</div>`; };
    if (!$('#oc-name').value.trim() || !$('#oc-code').value.trim() || !start) return msg('Enter the name, code and start date.');
    if (end && end < start) return msg('The end date cannot be before the start date.');
    const row = {
      name: $('#oc-name').value.trim(), code: $('#oc-code').value.trim().toUpperCase(),
      community: $('#oc-comm').value.trim() || null, location: $('#oc-loc').value.trim() || null,
      starts_on: start, ends_on: end || null, status: $('#oc-status').value,
      coordinator_id: $('#oc-coord').value || null, notes: $('#oc-notes').value.trim() || null,
    };
    $('#oc-save').disabled = true;
    const res = id
      ? await sb.from('outreach_campaigns').update(row).eq('id', id)
      : await sb.from('outreach_campaigns').insert(row);
    $('#oc-save').disabled = false;
    if (res.error) return msg(res.error.message.includes('duplicate') ? 'That code is already used by another outreach.' : errMsg(res.error));
    await audit(id ? 'outreach_updated' : 'outreach_created', row.code);
    toast(id ? 'Outreach saved' : 'Outreach created');
    outreachPage();
  };
};
window.MU_PAGES['/outreach'] = outreachPage;

/* Start the application now that every screen is registered */
window.MU_READY();
})();
