const $ = id => document.getElementById(id);
const KEY = 'finance-tracker-v1';
const CARD_H = 190, SPREAD_AT = 250, TIGHT = 40, OPEN = 110;

let state = { theme: 'original', name: '', savings: 0, expenses: [], incomes: [], cards: [], salt: null, pinHash: null, sms: {on: false, card: 'auto', seen: [], balD: 0, v: 2}, subs: [] };
let pinFirst = '', entered = '', flipped = false, curIdx = -1, tab = 'home', busy = false, locked = false, rmArmed = null;

const BKEY = KEY + '-backup';
function clean(s){
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  const num = v => (typeof v === 'number' && isFinite(v)) ? v : (isFinite(parseFloat(v)) ? parseFloat(v) : 0);
  const str = (v, d) => typeof v === 'string' ? v : d;
  const ent = (x, d) => (x && typeof x === 'object') ? Object.assign({t: str(x.t, d), a: Math.abs(num(x.a)), c: str(x.c, ''), d: num(x.d)}, typeof x.sid === 'string' ? {sid: x.sid, src: str(x.src, '')} : {}) : null;
  return {
    name: str(s.name, ''), savings: num(s.savings),
    expenses: (Array.isArray(s.expenses) ? s.expenses : []).map(x => ent(x, 'Expense')).filter(Boolean),
    incomes: (Array.isArray(s.incomes) ? s.incomes : []).map(x => ent(x, 'Income')).filter(Boolean).map(({c, ...r}) => r),
    cards: (Array.isArray(s.cards) ? s.cards : []).filter(c => c && typeof c === 'object').map(c => ({net: str(c.net, 'Visa'), bank: str(c.bank, 'Card'), last: str(c.last, '0000'), em: str(c.em, 'Not set'), style: str(c.style, '')})),
    salt: str(s.salt, null), pinHash: str(s.pinHash, null),
    theme: THEMES[s.theme] ? s.theme : 'original', savedAt: num(s.savedAt),
    subs: (Array.isArray(s.subs) ? s.subs : []).filter(x => x && typeof x === 'object').map(x => ({id: str(x.id, Math.random().toString(36).slice(2, 10)), n: str(x.n, 'Subscription'), a: Math.abs(num(x.a)), cyc: ['m', 'y', 'w'].includes(x.cyc) ? x.cyc : 'm', s: num(x.s), c: str(x.c, ''), rem: [-1, 0, 1, 3, 7].includes(num(x.rem)) ? num(x.rem) : 1})),
    sms: {on: !!(s.sms && s.sms.on === true), card: str(s.sms && s.sms.card, 'auto'), seen: (s.sms && Array.isArray(s.sms.seen) ? s.sms.seen : []).filter(x => typeof x === 'string').slice(-400), balD: num(s.sms && s.sms.balD), v: num(s.sms && s.sms.v)}
  };
}
function readSlot(k){ try { return clean(JSON.parse(localStorage.getItem(k))); } catch(e){ return null; } }
function load(){
  const main = readSlot(KEY), bk = readSlot(BKEY);
  const pick = main || bk;
  if (!main && localStorage.getItem(KEY)) { try { localStorage.setItem(KEY + '-corrupt', localStorage.getItem(KEY)); } catch(e){} }
  if (pick) state = Object.assign(state, pick);
  if (!main && bk) save();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch(e){}
}
/* second copy in Android's native storage (SharedPreferences) */
const NATIVE = () => { try { return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Preferences; } catch(e){ return null; } };
function mirror(){ const P = NATIVE(); if (!P || blank(state)) return; try { P.set({key: KEY, value: JSON.stringify(state)}).catch(() => {}); } catch(e){} }
async function nativeRestore(){
  const P = NATIVE(); if (!P) return;
  try {
    const r = await P.get({key: KEY});
    const n = r && r.value ? clean(JSON.parse(r.value)) : null;
    if (n && !blank(n) && (n.savedAt || 0) > (state.savedAt || 0)) {
      localStorage.setItem(KEY, JSON.stringify(n));
      location.reload(); return true;
    }
    mirror();
  } catch(e){}
}
const blank = s => !s || (!s.name && !s.savings && !s.expenses.length && !s.incomes.length && !s.cards.length && !(s.subs || []).length);
let wiping = false;
function save(){
  if (wiping) return;
  try {
    const prev = localStorage.getItem(KEY), prevObj = readSlot(KEY);
    if (blank(state) && !blank(prevObj)) return;
    const body = s => JSON.stringify(Object.assign(clean(s), {savedAt: 0}));
    if (prevObj && body(prevObj) === body(state)) { mirror(); return; }
    state.savedAt = Date.now();
    if (prevObj) localStorage.setItem(BKEY, prev);
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch(e){ toast('Could not save. Storage is full'); }
  mirror();
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Math.abs(n).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
const money = n => (n < 0 ? '-LKR ' : 'LKR ') + fmt(n);
const MAXAMT = 1e12;
const r2 = n => Math.round(n * 100) / 100;
const okAmt = a => isFinite(a) && a > 0 && a <= MAXAMT;
const TICON = {
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  warn: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.5"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6.5 3 8 3 8H3s3-1.5 3-8"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  bank: '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>'
};
const toastKind = m => /^(Enter|Pick|Could|Android|Nothing|Allow|Turn)/.test(m) ? 'warn' : /HNB|SMS/.test(m) ? 'bank' : /[Rr]eminder|[Nn]otification/.test(m) ? 'bell' : 'ok';
function toast(m, sub, kind){
  const t = $('toast'), k = kind || toastKind(m), dur = sub ? 2800 : 2200;
  t.innerHTML = `<svg class="ti" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TICON[k]}</svg><span class="tt"><span>${esc(m)}</span>${sub ? '<small>' + esc(sub) + '</small>' : ''}</span><i class="tl"></i>`;
  t.style.setProperty('--tdur', dur + 'ms');
  t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
  if (k === 'ok') buzz(8);
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), dur);
}
const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch(e){} };
(function toastSwipe(){
  const t = $('toast'); let y0 = null;
  t.addEventListener('pointerdown', e => { y0 = e.clientY; });
  t.addEventListener('pointermove', e => { if (y0 != null && y0 - e.clientY > 14) { y0 = null; t.classList.remove('on'); } });
  t.addEventListener('pointerup', () => { if (y0 != null) t.classList.remove('on'); y0 = null; });
})();

async function hashPin(pin, salt){
  const data = new TextEncoder().encode(salt + ':' + pin);
  if (window.crypto && crypto.subtle) {
    const h = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381; for (const b of data) h = ((h << 5) + h + b) >>> 0;
  return 'f' + h.toString(16);
}
function newSalt(){
  const a = new Uint8Array(16);
  (window.crypto || {getRandomValues: x => x.forEach((_, i) => x[i] = Math.random() * 256)}).getRandomValues(a);
  return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
}

function fitBal(){
  const b = $('bal'); let s = 42; b.style.fontSize = s + 'px';
  while (b.scrollWidth > b.clientWidth && s > 24) { s -= 1; b.style.fontSize = s + 'px'; }
}
function greeting(){
  const h = new Date().getHours();
  $('greet').textContent = h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/* ---- nav pill: each edge rides its own spring, so a new tap retargets it mid-flight from
   wherever it is, keeping its speed. The leading edge is stiffer than the trailing one, so the
   pill stretches as it travels and pulls its tail in when it arrives. Units: one tab width. ---- */
const pill = {L: 0, R: 1, vL: 0, vR: 0, t: 0, raf: 0, last: 0};
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let pillW = 0;
function pillPaint(){
  const ind = $('ind');
  if (!pillW) pillW = (ind.parentElement.clientWidth - 20) / 3;   // measured once, not every frame
  const w = pillW;
  ind.style.transform = `translate3d(${(pill.L * w).toFixed(2)}px,0,0)`;
  ind.style.width = ((pill.R - pill.L) * w).toFixed(2) + 'px';
}
function pillJump(p){
  cancelAnimationFrame(pill.raf); pill.raf = 0;
  pill.L = pill.t = p; pill.R = p + 1; pill.vL = pill.vR = 0; pillPaint();
}
function pillGlide(p){
  pill.t = p;
  if (reducedMotion()) { pillJump(p); return; }
  if (!pill.raf) { pill.last = performance.now(); pill.raf = requestAnimationFrame(pillStep); }
}
function pillStep(now){
  let dt = Math.min(48, now - pill.last) / 1000; pill.last = now;
  const right = pill.t + .5 > (pill.L + pill.R) / 2;
  const LEAD = [520, 2 * Math.sqrt(520) * .78], TRAIL = [190, 2 * Math.sqrt(190) * .98];
  const [kL, cL] = right ? TRAIL : LEAD, [kR, cR] = right ? LEAD : TRAIL;
  for (; dt > 0; dt -= .004) {
    const h = Math.min(.004, dt);
    pill.vL += (kL * (pill.t - pill.L) - cL * pill.vL) * h; pill.L += pill.vL * h;
    pill.vR += (kR * (pill.t + 1 - pill.R) - cR * pill.vR) * h; pill.R += pill.vR * h;
    if (pill.R - pill.L < .82) { const m = (pill.L + pill.R) / 2; pill.L = m - .41; pill.R = m + .41; }
  }
  const settled = Math.abs(pill.t - pill.L) < .002 && Math.abs(pill.t + 1 - pill.R) < .002 && Math.abs(pill.vL) < .02 && Math.abs(pill.vR) < .02;
  if (settled) { pill.raf = 0; pillJump(pill.t); return; }
  pillPaint(); pill.raf = requestAnimationFrame(pillStep);
}
addEventListener('resize', () => { pillW = 0; pillPaint(); });
// tabs answer on touch-down, not on release; the click that follows is ignored
(function navTaps(){
  let eatUntil = 0;
  document.querySelectorAll('.nav button').forEach(b => {
    const id = b.id.slice(2);
    b.addEventListener('pointerdown', e => { if (e.button) return; eatUntil = performance.now() + 700; if (tab !== id) showTab(id); });
    b.addEventListener('click', e => { if (performance.now() < eatUntil) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  });
})();
let lastSwitch = 0, leftHome = 0;
const ORDER = {home:0, cards:1, detail:1.5, subs:2, subd:2.5};
function showTab(id){
  const prev = tab; tab = id;
  const now = performance.now(), quick = now - lastSwitch < 450; lastSwitch = now;
  if (prev === 'home' && id !== 'home') leftHome = now;
  ['home','cards','detail','subs','subd'].forEach(s => { const el = $(s); if (s === prev && s !== id) el.hiddenAt = now; el.classList.toggle('on', s === id); el.classList.toggle('left', ORDER[s] < ORDER[id]); });
  if (prev !== id && !$('phone').classList.contains('swiping')) {
    const el = $(id);
    el.style.setProperty('--dir', ORDER[id] > ORDER[prev] ? 1 : -1);
    // a fast run of taps: let pages simply slide, so nothing blanks out and re-enters each time
    const stillShowing = now - (el.hiddenAt || -1e9) < 260;   // it was on screen a moment ago and hasn't faded out yet
    document.querySelectorAll('.screen.enter').forEach(x => { clearTimeout(x.enterT); x.classList.remove('enter'); });
    const nb = $({home: 'n-home', cards: 'n-cards', subs: 'n-subs'}[id] || 'x');
    if (nb) nb.classList.remove('hop');
    // restart the entrance on the next frame instead of forcing a layout here
    requestAnimationFrame(() => {
      if (tab !== id) return;
      if (!quick && !stillShowing && id !== 'cards' && id !== 'detail' && id !== 'subd' && !(id === 'subs' && prev === 'subd')) { el.classList.add('enter'); el.enterT = setTimeout(() => el.classList.remove('enter'), 900); }
      if (nb && !quick) nb.classList.add('hop');
    });
  }
  if (id === 'home' && prev !== 'home' && now - leftHome > 1500) refillBar();
  $('n-home').classList.toggle('on', id === 'home');
  $('n-cards').classList.toggle('on', id === 'cards' || id === 'detail');
  $('n-subs').classList.toggle('on', id === 'subs' || id === 'subd');
  const ip = id === 'home' ? 0 : id === 'subs' || id === 'subd' ? 2 : 1;
  pillGlide(ip);
  if (id === 'subs') renderSubs();
  const full = id === 'detail' || id === 'subd';
  $('phone').classList.toggle('nofade', full);
  const nav = document.querySelector('.nav');
  if (nav.style.opacity !== (full ? '0' : '1')) { nav.style.opacity = full ? '0' : '1'; nav.style.pointerEvents = full ? 'none' : 'auto'; }
}

function cardFace(c){
  return `<div class="top"><span class="pill">${esc(c.net)}</span><span>${esc(c.bank)}</span></div>
    <div class="num">•••• •••• •••• ${esc(c.last)}</div>
    <div class="bot"><span class="chip"></span><span>${esc(c.net)}</span></div>`;
}


function openCard(i){
  const c = state.cards[i]; if (!c) return;
  curIdx = i; rmArmed = null; $('rmbtn').textContent = 'Remove card';
  $('d-title').textContent = c.bank;
  $('d-last').textContent = '•••• ' + c.last;
  $('d-net').textContent = c.net;
  $('d-bank').textContent = c.bank;
  $('d-em').textContent = c.em;
  const f = $('front');
  f.className = 'face' + (c.style ? ' ' + c.style : '');
  f.innerHTML = cardFace(c);
  $('back').innerHTML = `<div class="stripe"></div><div class="sig">Emergency: ${esc(c.em)}</div><div class="note" style="color:#F3EBDD;opacity:.85">CVV is never stored. Read it from your card when needed.</div>`;
  $('flipper').classList.remove('back');
  flipped = false; entered = ''; $('pinbox').style.display = 'none';
  $('flipbtn').textContent = 'Flip card';
  showTab('detail');
}
function removeCard(){
  if (rmArmed !== curIdx) { rmArmed = curIdx; $('rmbtn').textContent = 'Tap again to remove'; setTimeout(() => { if (rmArmed === curIdx) { rmArmed = null; $('rmbtn').textContent = 'Remove card'; } }, 3000); return; }
  state.cards.splice(curIdx, 1); rmArmed = null; save(); renderStack(); showTab('cards'); toast('Card removed');
}

function startFlip(){
  if (flipped) { $('flipper').classList.remove('back'); flipped = false; $('flipbtn').textContent = 'Flip card'; return; }
  entered = ''; pinFirst = ''; buildPad(); updateDots();
  $('pinbox').style.display = 'block';
  $('flipbtn').textContent = state.pinHash ? 'Enter PIN' : 'Set a 4-digit PIN';
}
function buildPad(){
  const p = $('pad'); p.innerHTML = '';
  [1,2,3,4,5,6,7,8,9,'',0,'⌫'].forEach(k => {
    const b = document.createElement('button');
    b.textContent = k;
    if (k === '') b.style.visibility = 'hidden';
    b.onclick = () => press(k);
    p.appendChild(b);
  });
}
async function press(k){
  if (locked) return;
  if (k === '⌫') entered = entered.slice(0, -1);
  else if (entered.length < 4) entered += k;
  updateDots();
  if (entered.length < 4) return;
  locked = true;
  try {
    if (!state.pinHash) {
      if (!pinFirst) { pinFirst = entered; entered = ''; updateDots(); $('flipbtn').textContent = 'Confirm your PIN'; return; }
      if (pinFirst !== entered) { pinFirst = ''; entered = ''; updateDots(); $('flipbtn').textContent = 'Set a 4-digit PIN'; toast("PINs didn't match. Try again"); return; }
      state.salt = newSalt();
      state.pinHash = await hashPin(entered, state.salt);
      pinFirst = ''; save(); toast('PIN saved');
    } else if (await hashPin(entered, state.salt) !== state.pinHash) {
      toast('Incorrect PIN'); entered = ''; updateDots(); return;
    }
    entered = '';
    setTimeout(() => { updateDots(); $('flipper').classList.add('back'); flipped = true; $('pinbox').style.display = 'none'; $('flipbtn').textContent = 'Show front'; }, 200);
  } finally { locked = false; }
}
function updateDots(){ document.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('f', i < entered.length)); }

function openSheet(w){
  closeSheet();
  $({exp:'sh-exp', inc:'sh-inc', bal:'sh-bal', addcard:'sh-addcard', name:'sh-name', edit:'sh-edit', menu:'sh-menu', theme:'sh-theme', sms:'sh-sms', sub:'sh-sub', clear:'sh-clear'}[w]).classList.add('on');
  if (w === 'sms') renderSms();
  if (w === 'clear') { clearArmed = false; $('clear-btn').textContent = 'Clear everything'; $('clear-btn').classList.remove('armed'); }
  $('sbg').classList.add('on');
  $('phone').classList.add('sheeted');
  if (w === 'exp') renderExp();
  if (w === 'name') $('n-val').value = state.name || '';
  if (w === 'theme' || w === 'menu') markTheme();
}
const THEMES = {original:'Original', coral:'Coral Velvet', mint:'Mint Breeze', forest:'Forest Glow', aurora:'Aurora Blend', ivory:'Ivory Taupe', sunset:'Sunset Drift', velvet:'Burgundy Velvet', shades:'Burgundy Shades'};
const DARK_THEMES = {forest:1, shades:1};
const barStyle = () => DARK_THEMES[state.theme] ? 'DARK' : 'LIGHT';
function applyTheme(t){
  if (t && t !== 'original' && THEMES[t]) document.documentElement.setAttribute('data-theme', t);
  else document.documentElement.removeAttribute('data-theme');
}
function markTheme(){
  document.querySelectorAll('.th-opt').forEach(b => b.classList.toggle('on', b.dataset.t === state.theme));
  $('th-cur').textContent = THEMES[state.theme] || 'Original';
}
function setTheme(t){
  if (!THEMES[t] || t === state.theme) { markTheme(); return; }
  state.theme = t; save();
  const go = () => { applyTheme(t); markTheme(); };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(go); else go();
  try { sysBars(barStyle()); } catch(e){}
  syncIcon();
  toast(THEMES[t] + ' applied');
}
/* ---- HNB SMS alerts -> transactions. parseHNB(body, ts) -> {k:'out'|'in'|'bal', a, t, d, acct, bal, src} or null.
   bal is the account balance HNB reports in the alert (null if none). ts is when the phone received it. ---- */
function parseHNB(body, ts){
  const s = String(body || '').replace(/\s+/g, ' ').trim();
  const num = v => parseFloat(String(v).replace(/,/g, ''));
  const money2 = v => { const n = num(v); return isFinite(n) ? Math.round(n * 100) / 100 : null; };
  // Dates are dd.mm.yy. If the phone's receive time is known, the reading closest to it wins (yy.mm.dd is tried too),
  // and a date more than a week away from it is not trusted.
  const when = (x, y, z, h, mi, sec) => {
    const mk = (dd, mm, yy) => (+mm >= 1 && +mm <= 12 && +dd >= 1 && +dd <= 31) ? new Date(2000 + +yy, +mm - 1, +dd, +(h || 0), +(mi || 0), +(sec || 0)).getTime() : NaN;
    const c = [mk(x, y, z), mk(z, y, x)].filter(isFinite);
    if (!ts) return c.length ? c[0] : Date.now();
    c.sort((p, q) => Math.abs(p - ts) - Math.abs(q - ts));
    return c.length && Math.abs(c[0] - ts) < 7 * 864e5 ? c[0] : ts;
  };
  const tidy = t => t.replace(/\s*,\s*[A-Z]{2}$/, '').replace(/\s+/g, ' ').trim();
  // Card / account debit alerts:
  // "HNB SMS ALERT:INTERNET, Account:0020***2146,Location:PickMe Ride, LK,Amount(Approx.):1502.26 LKR,Av.Bal:381014.79 LKR,Date:21.11.26,Time:21:43, ..."
  let m = s.match(/^HNB SMS ALERT\s*:\s*([A-Z][A-Z ]*?)\s*,(.*?)Location\s*:\s*(.*?)\s*,\s*Amount(?:\s*\(Approx\.?\))?\s*:\s*([\d,]+(?:\.\d+)?)\s*([A-Z]{3})\b(.*)$/i);
  if (m) {
    const type = m[1].toUpperCase(), cur = m[5].toUpperCase(), a = num(m[4]);
    if (cur !== 'LKR' || !(a > 0)) return null;
    const acct = (m[2].match(/(\d{4})\s*,?\s*$/) || [])[1] || '';
    const dt = m[6].match(/Date\s*:\s*(\d{1,2})\.(\d{1,2})\.(\d{2})\s*,?\s*Time\s*:\s*(\d{1,2}):(\d{2})/i);
    const d = dt ? when(dt[1], dt[2], dt[3], dt[4], dt[5]) : (ts || Date.now());
    const bm = m[6].match(/Av\.?\s*Bal\s*:\s*(-?[\d,]+(?:\.\d+)?)\s*LKR/i);
    const place = tidy(m[3]) || 'HNB';
    const refund = /REV|REFUND|CREDIT/.test(type);
    const t = type === 'ATM' ? 'ATM · ' + place : place;
    return {k: refund ? 'in' : 'out', a: Math.round(a * 100) / 100, t: refund ? 'Refund · ' + place : t, d, acct, bal: bm ? money2(bm[1]) : null, src: 'card'};
  }
  // Account credits / debits:
  // "LKR 2,461.60 credited to Ac No:00202XXXXX46 on 21/11/26 07:36:46 Reason:ECOM REV/521594/ID:113007 Bal:LKR 383,225.27 ..."
  m = s.match(/^LKR\s*([\d,]+(?:\.\d+)?)\s*(credited to|debited from)\s*Ac(?:count)?\s*No\s*:?\s*([\dX*]+)\s*on\s*(\d{1,2})\/(\d{1,2})\/(\d{2})\s*(?:(\d{1,2}):(\d{2})(?::(\d{2}))?)?(?:\s*Reason\s*:\s*(.*?))?\s*(?:Bal\s*:|Protect|Hotline|$)/i);
  if (m) {
    const a = num(m[1]);
    if (!(a > 0)) return null;
    const credit = /credited/i.test(m[2]);
    const reason = (m[10] || '').trim();
    const base = reason.split('/')[0].trim().toUpperCase();
    const NAMES = {'ECOM REV': 'Online refund', 'SALARY': 'Salary', 'SAL': 'Salary', 'CEFT': 'Bank transfer', 'SLIPS': 'Bank transfer', 'INT': 'Interest', 'INTEREST': 'Interest'};
    const t = NAMES[base] || (base ? reason.split('/')[0].trim() : (credit ? 'HNB credit' : 'HNB debit'));
    const bm = s.match(/Bal\s*:\s*LKR\s*(-?[\d,]+(?:\.\d+)?)/i);
    return {k: credit ? 'in' : 'out', a: Math.round(a * 100) / 100, t, d: when(m[4], m[5], m[6], m[7], m[8], m[9]), acct: (m[3].match(/(\d+)$/) || [])[1] || '', bal: bm ? money2(bm[1]) : null, src: 'acct'};
  }
  // Balance notices: "Your Balance in Ac No 00202XXXXX46 has exceeded ... Balance as at 22/11/26 07:15:15 is LKR 381,014.79."
  m = s.match(/Balance as at\s*(\d{1,2})\/(\d{1,2})\/(\d{2})\s*(?:(\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*is\s*LKR\s*(-?[\d,]+(?:\.\d+)?)/i);
  if (m && /^Your Balance/i.test(s)) {
    const bal = money2(m[7]);
    return bal == null ? null : {k: 'bal', a: 0, t: '', d: when(m[1], m[2], m[3], m[4], m[5], m[6]), acct: '', bal, src: 'bal'};
  }
  return null;   // OTPs, promotions: not transactions
}
/* ---- Bank SMS: the SmsBank plugin queues HNB alerts natively; they become transactions here ---- */
const smsPlugin = () => { try { const C = window.Capacitor; if (!C || !C.isNativePlatform || !C.isNativePlatform()) return null; return (C.Plugins && C.Plugins.SmsBank) || (C.registerPlugin ? C.registerPlugin('SmsBank') : null); } catch(e){ return null; } };
function smsCardFor(acct){
  const c = state.sms.card;
  if (c === 'auto') return (state.cards.find(k => acct && k.last.endsWith(acct.slice(-4))) || {}).last || '';
  return state.cards.some(k => k.last === c) ? c : '';
}
/* Adds the alerts not seen before, oldest first. The savings balance follows the bank: the newest alert that reports a
   balance sets it. An older alert (a 30-day import) never moves it, because the bank's balance already includes it.
   Only an alert with no balance in it, newer than the last balance taken, adds or subtracts its amount. */
function smsApply(list){
  const st = {added: 0, out: 0, outSum: 0, inc: 0, incSum: 0, bal: null, balD: 0};
  let changed = false;
  const known = new Set(state.sms.seen), items = [];
  (list || []).forEach(m => {
    if (!m || !m.id) return;
    const fresh = !known.has(m.id);
    if (fresh) { known.add(m.id); state.sms.seen.push(m.id); changed = true; }
    const p = parseHNB(m.body, m.ts);
    if (p) items.push({p, fresh, id: m.id});
  });
  items.sort((x, y) => x.p.d - y.p.d);
  items.forEach(({p, fresh, id}) => {
    if (fresh && p.k !== 'bal' && okAmt(p.a)) {
      const arr = p.k === 'out' ? state.expenses : (state.incomes = state.incomes || []);
      // HNB can send a card alert and an account alert for the same payment: count it once
      const twin = arr.some(e => e.sid && e.src && e.src !== p.src && Math.abs(e.a - p.a) < 0.005 && Math.abs((e.d || 0) - p.d) <= 15 * 60e3);
      if (!twin) {
        const e = {t: p.t, a: p.a, d: p.d, sid: id, src: p.src};
        if (p.k === 'out') { e.c = smsCardFor(p.acct); st.out++; st.outSum = r2(st.outSum + p.a); } else { st.inc++; st.incSum = r2(st.incSum + p.a); }
        arr.push(e); st.added++; changed = true; st.last = {e, k: p.k};
        if (p.bal == null && p.d > (state.sms.balD || 0)) state.savings = r2(state.savings + (p.k === 'out' ? -p.a : p.a));
      }
    }
    if (p.bal != null && p.d >= (state.sms.balD || 0)) {
      if (state.savings !== p.bal || state.sms.balD !== p.d) changed = true;
      state.savings = r2(p.bal); state.sms.balD = p.d; st.bal = p.bal; st.balD = p.d;
    }
  });
  if (!changed) return st;
  state.sms.seen = state.sms.seen.slice(-400);
  if (st.added) { state.expenses.sort((a, b) => (b.d || 0) - (a.d || 0)); state.incomes.sort((a, b) => (b.d || 0) - (a.d || 0)); }
  save(); refreshAll();
  return st;
}
const smsWhen = d => new Date(d).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
function smsSummary(st){
  const parts = [];
  if (st.out) parts.push(st.out + (st.out === 1 ? ' expense' : ' expenses') + ' (' + money(st.outSum) + ')');
  if (st.inc) parts.push(st.inc + (st.inc === 1 ? ' income' : ' incomes') + ' (' + money(st.incSum) + ')');
  let h = parts.length ? 'Added ' + parts.join(' and ') + '.' : 'No new HNB transactions.';
  if (st.bal != null) h += ' Balance set to <b>' + esc(money(st.bal)) + '</b>, from HNB’s alert of ' + esc(smsWhen(st.balD)) + '.';
  return h;
}
let smsBusy = Promise.resolve();
function smsSync(){
  const P = smsPlugin(); if (!P) return smsBusy;
  return smsBusy = smsBusy.then(async () => {
    try {
      const r = await P.pending(), list = (r && r.messages) || [];
      if (!list.length) return;
      if (state.sms.on) {
        const show = tab === 'home' && !sheetOpen() && document.visibilityState === 'visible' && !!document.body.animate;
        holdNew = show;
        const st = smsApply(list);
        if (st.added === 1 && show) arrive(st.last);
        else {
          if (holdNew) { holdNew = false; releaseNew(); }
          if (st.added) toast(st.added === 1 ? 'Added 1 HNB transaction' : 'Added ' + st.added + ' HNB transactions');
          else if (st.bal != null) toast('Balance updated from HNB');
        }
      }
      await P.ack({ids: list.map(m => m.id)});    // when Bank SMS is off, queued alerts are dropped
    } catch(e){}
  });
}
function releaseNew(){
  holdNew = false;
  document.querySelectorAll('#recent .row.wait').forEach(r => r.classList.remove('wait'));
  renderBal();
}
// the alert drops in as a pill, then travels down into Recent activity and becomes the new row
function arrive(last){
  const {e, k} = last, el = document.createElement('div');
  el.className = 'arrive';
  el.innerHTML = `<span class="hb">HNB</span><span class="at"><b>${esc(e.t)}</b><small>${k === 'in' ? 'Money in' : e.c ? 'Card •••• ' + esc(e.c) : 'From your account'}</small></span><span class="aa">${k === 'in' ? '+' : '−'}${esc(fmt(e.a))}</span>`;
  $('phone').appendChild(el); buzz(12);
  el.animate([{opacity: 0, transform: 'translateY(-70px) scale(.7)'}, {opacity: 1, transform: 'none'}], {duration: 600, easing: 'cubic-bezier(.34,1.3,.64,1)', fill: 'both'});
  setTimeout(() => {
    const row = document.querySelector('#recent .row.wait'), pr = $('phone').getBoundingClientRect(), er = el.getBoundingClientRect();
    let dy = 160;
    if (row) { const r = row.parentElement.getBoundingClientRect(); dy = Math.max(40, Math.min(pr.height - 200, r.top - er.top)); }
    const a = el.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: `translateY(${dy}px) scale(.88)`}], {duration: 520, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards'});
    setTimeout(releaseNew, 260);
    a.onfinish = () => el.remove();
  }, 1700);
}
async function smsPermission(P){ try { const r = await P.checkPermissions(); return r && r.sms; } catch(e){ return 'denied'; } }
async function renderSms(){
  const P = smsPlugin(), on = state.sms.on;
  $('sms-cur').textContent = on ? 'Updating automatically' : 'Off';
  $('sms-sw').classList.toggle('on', on); $('sms-btn').setAttribute('aria-checked', on ? 'true' : 'false');
  $('sms-more').style.display = P ? '' : 'none';
  const sel = $('sms-card');
  sel.innerHTML = '<option value="auto">Match by last four digits</option><option value="">No card</option>' + state.cards.map(c => `<option value="${esc(c.last)}">${esc(c.bank)} •••• ${esc(c.last)}</option>`).join('');
  sel.value = state.sms.card; if (sel.value !== state.sms.card) sel.value = 'auto';
  let note = '';
  if (!P) note = 'Bank SMS works in the Android app.';
  else if (on && await smsPermission(P) !== 'granted') note = SMS_BLOCKED;
  else if (on && state.sms.balD) note = 'Balance last taken from HNB’s alert of ' + esc(smsWhen(state.sms.balD)) + '.';
  $('sms-note').innerHTML = note;
}
const SMS_BLOCKED = 'Android is blocking SMS access for Larp Ledger. Open <b>App info</b>, tap <b>⋮</b> → <b>Allow restricted settings</b> if you see it, then <b>Permissions</b> → <b>SMS</b> → <b>Allow</b>.<button class="submit sms-alt" onclick="smsPlugin().openSettings()">Open App info</button>';
async function smsToggle(){
  const P = smsPlugin();
  if (!P) { toast('Bank SMS works in the Android app'); return; }
  if (state.sms.on) { state.sms.on = false; save(); renderSms(); toast('Automatic updates off'); return; }
  let st = await smsPermission(P);
  if (st !== 'granted') { try { const r = await P.requestPermissions({permissions: ['sms']}); st = r && r.sms; } catch(e){ st = 'denied'; } }
  if (st !== 'granted') { $('sms-note').innerHTML = SMS_BLOCKED; return; }
  state.sms.on = true; state.sms.v = 2; save(); renderSms(); toast('Automatic updates on');
  smsSync();
}
function smsSetCard(v){ state.sms.card = v; save(); }
async function smsImport(){
  const P = smsPlugin(); if (!P) return;
  if (await smsPermission(P) !== 'granted') {
    let st = 'denied';
    try { const r = await P.requestPermissions({permissions: ['sms']}); st = r && r.sms; } catch(e){}
    if (st !== 'granted') { $('sms-note').innerHTML = SMS_BLOCKED; return; }
  }
  try {
    const r = await P.inbox({days: 30});
    const st = smsApply((r && r.messages) || []);
    $('sms-note').innerHTML = smsSummary(st);
    toast(st.added ? (st.added === 1 ? 'Added 1 HNB transaction' : 'Added ' + st.added + ' HNB transactions') : 'No new HNB transactions');
  } catch(e){ $('sms-note').innerHTML = SMS_BLOCKED; }
}
/* v1.5-beta subtracted every imported alert from a balance that already included it, and could misread dates.
   Once, on update: re-date the transactions it added and take the balance from the newest HNB alert in the inbox. */
async function smsRepair(P){
  if (!state.sms.on || state.sms.v >= 2) return;
  try {
    const r = await P.inbox({days: 45}), list = (r && r.messages) || [], seen = new Set(state.sms.seen);
    list.forEach(m => {
      if (!m || !seen.has(m.id)) return;
      const old = parseHNB(m.body, 0), p = parseHNB(m.body, m.ts);
      if (!old || !p || p.k === 'bal') return;
      const e = (p.k === 'out' ? state.expenses : state.incomes).find(x => !x.sid && x.t === old.t && Math.abs(x.a - old.a) < 0.005 && x.d === old.d);
      if (e) { e.d = p.d; e.sid = m.id; e.src = p.src; }
    });
    state.sms.v = 2; state.sms.balD = 0;
    const st = smsApply(list.filter(m => m && seen.has(m.id)));   // only alerts it already handled: nothing new is added here
    save(); refreshAll();
    if (st.bal != null) toast('Balance synced with HNB: ' + money(st.bal));
  } catch(e){}
}
function smsInit(){
  const P = smsPlugin(); if (!P) return;
  try { P.addListener('sms', () => smsSync()); } catch(e){}
  document.addEventListener('visibilitychange', () => { if (!document.hidden) smsSync(); });
  $('sms-cur').textContent = state.sms.on ? 'Updating automatically' : 'Off';
  smsBusy = smsBusy.then(() => smsRepair(P));
  smsSync();
}
/* ---- Subscriptions: folder tiles, next renewal, reminders ---- */
const DAY = 864e5;
const day0 = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
// the k-th renewal after the start date; a month or year keeps the start's day, clamped to short months (Jan 31 -> Feb 28)
function subAt(sub, k){
  const d = new Date(sub.s);
  if (sub.cyc === 'w') return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * k).getTime();
  const y = d.getFullYear(), m = d.getMonth() + (sub.cyc === 'y' ? 12 : 1) * k;
  return new Date(y, m, Math.min(d.getDate(), new Date(y, m + 1, 0).getDate())).getTime();
}
// the next charge on or after today: the start date itself while it is still ahead, otherwise the next renewal after it
function subNext(sub, from){
  const t0 = day0(from || Date.now());
  if (!sub.s) return t0;
  if (day0(sub.s) > t0) return day0(sub.s);
  const per = sub.cyc === 'w' ? 7 : sub.cyc === 'y' ? 366 : 31;   // never overshoots; the loop walks the rest
  let k = Math.max(1, Math.floor((t0 - day0(sub.s)) / DAY / per) - 1);
  while (subAt(sub, k) < t0 && k < 100000) k++;
  return subAt(sub, k);
}
const subMonthly = s => s.cyc === 'y' ? s.a / 12 : s.cyc === 'w' ? s.a * 52 / 12 : s.a;
const CYC = {m: 'mo', y: 'yr', w: 'wk'};
const BRANDS = [[/spotify/i, '#1DB954', '#0E7A37'], [/netflix/i, '#E50914', '#7A0710'], [/youtube/i, '#FF2D2D', '#A3121B'], [/disney/i, '#1A49D6', '#0B246E'],
  [/prime|amazon/i, '#1AA6E0', '#0A5C86'], [/apple|icloud/i, '#5E6A78', '#2B323B'], [/chatgpt|openai/i, '#10A37F', '#075E49'], [/claude|anthropic/i, '#C96F4A', '#7C3D24'],
  [/google|gemini/i, '#4285F4', '#1E4FA8'], [/adobe/i, '#E0301E', '#86160C'], [/canva/i, '#00A8B5', '#4B2BB0'], [/xbox/i, '#16A016', '#0A560A'], [/playstation|psn/i, '#1650C4', '#0A2A6E'],
  [/microsoft|office|365/i, '#D2531E', '#7E2A0B'], [/dialog|mobitel|hutch|airtel|slt/i, '#B3477C', '#5E1F42'], [/gym|fitness/i, '#E08A1E', '#874C07']];
const SOFT = [['#B08A4A', '#6E5426'], ['#6F8C6A', '#3C5338'], ['#8C6A86', '#4E3549'], ['#5F7F94', '#2F4657'], ['#B4775A', '#6A3E2A'], ['#6E6B94', '#3A3858']];
function subColor(sub){
  const b = BRANDS.find(x => x[0].test(sub.n)); if (b) return [b[1], b[2]];
  let h = 0; for (const ch of sub.n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SOFT[h % SOFT.length];
}
const inDays = n => n <= 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days';
const shortDate = t => new Date(t).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
function renderSubs(){
  const subs = (state.subs || []).map((s, i) => ({s, i, next: subNext(s)})).sort((a, b) => a.next - b.next);
  const t0 = day0(Date.now());
  $('folders').innerHTML = subs.map(({s, i, next}) => {
    const n = Math.round((next - t0) / DAY), [c, d] = subColor(s), soon = n <= Math.max(1, s.rem);
    return `<div class="folder${soon ? ' soon' : ''}" data-i="${i}" style="--fc:${c};--fd:${d}" onclick="openSubDetail(${i})">
      <div class="f-n">${esc(s.n)}</div>
      <div class="f-a">${esc(money(s.a))} <small>/ ${CYC[s.cyc]}</small></div>
      <div class="f-r"><span>${esc(shortDate(next))}</span><span class="f-d">${esc(inDays(n))}</span></div>
    </div>`;
  }).join('');
  const has = subs.length > 0;
  $('empty-subs').style.display = has ? 'none' : 'block';
  $('subs-note').style.display = has ? '' : 'none';
  const month = r2((state.subs || []).reduce((t, s) => t + subMonthly(s), 0));
  $('sub-sum').innerHTML = has ? `<span><b>${esc(money(month))}</b> a month</span><span>${subs.length} ${subs.length === 1 ? 'subscription' : 'subscriptions'}</span>` : '';
}
// Home: what renews in the next 7 days
function renderUpnext(){
  const t0 = day0(Date.now());
  const soon = (state.subs || []).map((s, i) => ({s, i, next: subNext(s)})).filter(x => x.next - t0 <= 7 * DAY).sort((a, b) => a.next - b.next);
  $('upnext').innerHTML = soon.length ? '<div class="tx">' + soon.map(({s, i, next}) => {
    const [c] = subColor(s);
    return `<div class="row" onclick="openSubDetail(${i})"><span style="display:flex;align-items:center;min-width:0"><i class="dot" style="background:${c}"></i><span style="min-width:0"><b class="t1">${esc(s.n)}</b><small>Renews ${esc(inDays(Math.round((next - t0) / DAY)))} · ${esc(shortDate(next))}</small></span></span><span>${esc(money(s.a))}</span></div>`;
  }).join('') + '</div>' : '';
}
/* ---- 07 subscription page: the tapped folder grows into the page's header ---- */
let sdIdx = -1;
function subPast(sub){
  const t0 = day0(Date.now()), out = [];
  if (!sub.s) return out;
  for (let k = 0; k < 6000; k++) { const t = subAt(sub, k); if (t >= t0) break; out.push(t); }
  return out;
}
const REM = r => r < 0 ? 'Off' : r === 0 ? 'On the day' : r === 1 ? 'Day before' : r + ' days before';
function renderSubDetail(){
  const s = state.subs[sdIdx]; if (!s) return;
  const [c, d] = subColor(s), t0 = day0(Date.now()), next = subNext(s), past = subPast(s);
  const y0 = new Date(new Date().getFullYear(), 0, 1).getTime(), year = r2(past.filter(t => t >= y0).length * s.a);
  $('subd').style.setProperty('--fc', c); $('subd').style.setProperty('--fd', d);
  $('sd-k').textContent = {m: 'Monthly', y: 'Yearly', w: 'Weekly'}[s.cyc];
  $('sd-n').textContent = s.n;
  $('sd-v').textContent = money(s.a) + ' / ' + {m: 'month', y: 'year', w: 'week'}[s.cyc];
  $('sd-grid').innerHTML = `<div>Next charge<b>${esc(shortDate(next))}</b>${esc(inDays(Math.round((next - t0) / DAY)))}</div><div>This year<b>${esc(money(year))}</b>${past.filter(t => t >= y0).length} charges</div><div>Reminder<b>${esc(REM(s.rem))}</b>at 9:00</div><div>Paid with<b>${s.c ? '•••• ' + esc(s.c) : 'No card'}</b>${esc(money(subMonthly(s)))} a month</div>`;
  $('sd-past').innerHTML = past.slice(-6).reverse().map(t => `<div class="row"><span>${esc(new Date(t).toLocaleDateString(undefined, {month: 'short', day: 'numeric', year: 'numeric'}))}</span><span class="neg">−${money(s.a)}</span></div>`).join('') || '<div class="row"><span class="label">No charges yet. The first is on ' + esc(shortDate(next)) + '.</span></div>';
}
function fly(fromEl, toEl, colors, back, done){
  const ph = $('phone').getBoundingClientRect(), a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
  if (!a.width || !b.width || !document.body.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
  const f = document.createElement('div'); f.className = 'fly';
  f.style.setProperty('--fc', colors[0]); f.style.setProperty('--fd', colors[1]);
  Object.assign(f.style, {left: (a.left - ph.left) + 'px', top: (a.top - ph.top) + 'px', width: a.width + 'px', height: a.height + 'px'});
  $('phone').appendChild(f);
  const sx = b.width / a.width, sy = b.height / a.height, dx = b.left - a.left, dy = b.top - a.top;
  const r0 = back ? '24px' : '6px 18px 18px 18px', r1 = back ? '6px 18px 18px 18px' : '24px';
  f.animate([{transform: 'none', borderRadius: r0, opacity: 1}, {transform: `translate(${dx}px,${dy}px)`, width: b.width + 'px', height: b.height + 'px', borderRadius: r1, opacity: 1}],
    {duration: 480, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards'}).onfinish = () => {
    done();
    f.animate([{opacity: 1}, {opacity: 0}], {duration: 160, fill: 'forwards'}).onfinish = () => f.remove();
  };
}
function openSubDetail(i){
  const s = state.subs[i]; if (!s) return;
  sdIdx = i; renderSubDetail(); $('subd').scrollTop = 0;
  const tile = document.querySelector(`#folders .folder[data-i="${i}"]`);
  if (tab !== 'subs' || !tile) { showTab('subd'); return; }
  $('subs').classList.add('dim'); $('subd').classList.add('hold');
  showTab('subd');
  requestAnimationFrame(() => fly(tile, $('sd-head'), subColor(s), false, () => { $('subd').classList.remove('hold'); $('subs').classList.remove('dim'); }));
}
function closeSubDetail(){
  const s = state.subs[sdIdx];
  renderSubs();
  const tile = document.querySelector(`#folders .folder[data-i="${sdIdx}"]`), head = $('sd-head');
  if (!s || !tile) { showTab('subs'); return; }
  const colors = subColor(s);
  tile.style.visibility = 'hidden';
  fly(head, tile, colors, true, () => { tile.style.visibility = ''; });
  head.style.visibility = 'hidden';
  showTab('subs');
  setTimeout(() => { head.style.visibility = ''; }, 600);
}
let subEdit = -1, subDelArmed = false;
const isoDay = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function subForm(){
  const v = $('sb-s').value, m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return {n: $('sb-n').value.trim(), a: r2(parseFloat($('sb-a').value)), cyc: $('sb-cyc').value, s: m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0, c: $('sb-c').value, rem: +$('sb-rem').value};
}
function subPreview(){
  const f = subForm();
  $('sb-next').textContent = f.s ? 'Next charge: ' + new Date(subNext(f)).toLocaleDateString(undefined, {weekday: 'short', month: 'long', day: 'numeric', year: 'numeric'}) + '.' : '';
}
function openSub(i){
  const s = state.subs[i];
  subEdit = s ? i : -1; subDelArmed = false;
  $('sb-title').textContent = s ? 'Edit subscription' : 'Add subscription';
  $('sb-n').value = s ? s.n : ''; $('sb-a').value = s ? s.a : '';
  $('sb-cyc').value = s ? s.cyc : 'm';
  $('sb-s').value = isoDay(s && s.s ? s.s : Date.now());
  fillCardSelect($('sb-c')); $('sb-c').value = s ? s.c : ''; if ($('sb-c').value !== (s ? s.c : '')) $('sb-c').value = '';
  $('sb-rem').value = String(s ? s.rem : 1);
  $('sb-del').style.display = s ? '' : 'none'; $('sb-del').textContent = 'Delete subscription'; $('sb-del').classList.remove('armed');
  openSheet('sub'); subPreview();
}
['sb-s', 'sb-cyc'].forEach(id => $(id).addEventListener('change', subPreview));
async function saveSub(){
  const f = subForm();
  if (!f.n) { toast('Enter a name'); return; }
  if (!okAmt(f.a)) { toast('Enter an amount'); return; }
  if (!f.s) { toast('Pick a start date'); return; }
  if (subEdit >= 0 && state.subs[subEdit]) Object.assign(state.subs[subEdit], f);
  else state.subs.push(Object.assign({id: Math.random().toString(36).slice(2, 10)}, f));
  save(); closeSheet(); renderSubs(); renderUpnext(); if (tab === 'subd') renderSubDetail();
  toast(subEdit >= 0 ? 'Subscription updated' : 'Subscription added');
  if (f.rem >= 0) await remindersAsk();
  syncReminders();
}
function deleteSub(){
  if (subEdit < 0) return;
  if (!subDelArmed) { subDelArmed = true; $('sb-del').textContent = 'Tap again to delete'; $('sb-del').classList.add('armed'); return; }
  state.subs.splice(subEdit, 1); subEdit = -1;
  save(); closeSheet(); renderSubs(); renderUpnext(); syncReminders(); toast('Subscription deleted');
  if (tab === 'subd') { sdIdx = -1; showTab('subs'); }
}
/* Native reminders: the next few renewals of every subscription, at 9:00 on the chosen day. Scheduled ahead,
   so reminders keep coming even if the app isn't opened for a while. */
const remPlugin = () => { try { const C = window.Capacitor; if (!C || !C.isNativePlatform || !C.isNativePlatform()) return null; return (C.Plugins && C.Plugins.Reminders) || (C.registerPlugin ? C.registerPlugin('Reminders') : null); } catch(e){ return null; } };
function reminderItems(now){
  now = now || Date.now();
  const items = [];
  (state.subs || []).forEach(s => {
    if (s.rem < 0 || !s.s) return;
    let next = subNext(s, now);
    for (let k = 0; k < 6 && items.length < 120; k++) {
      const d = new Date(next), at = new Date(d.getFullYear(), d.getMonth(), d.getDate() - s.rem, 9, 0).getTime();
      if (at > now) {
        const card = s.c ? ' to •••• ' + s.c : '';
        items.push({at, title: s.n + ' renews ' + (s.rem === 0 ? 'today' : s.rem === 1 ? 'tomorrow' : 'in ' + s.rem + ' days'),
          body: money(s.a) + ' will be charged' + card + ' on ' + new Date(next).toLocaleDateString(undefined, {weekday: 'long', month: 'short', day: 'numeric'}) + '.'});
      }
      next = subNext(s, next + DAY);
    }
  });
  return items.sort((a, b) => a.at - b.at).slice(0, 120);
}
function syncReminders(){ const P = remPlugin(); if (!P) return; try { P.set({items: reminderItems()}).catch(() => {}); } catch(e){} }
async function remindersAsk(){
  const P = remPlugin(); if (!P) return;
  try {
    let r = await P.status();
    if (!r.granted) r = await P.ask();
    if (!r.granted) toast('Allow notifications to get renewal reminders');
  } catch(e){}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderUpnext(); if (tab === 'subs') renderSubs(); } });
/* ---- Clear everything: every copy of the data on this phone, then a fresh start ---- */
let clearArmed = false;
async function clearAll(){
  if (!clearArmed) { clearArmed = true; $('clear-btn').textContent = 'Tap again to clear everything'; $('clear-btn').classList.add('armed'); return; }
  wiping = true;
  $('clear-btn').textContent = 'Clearing…';
  const C = window.Capacitor, Pl = (C && C.Plugins) || {};
  try { const R = remPlugin(); if (R) await R.set({items: []}); } catch(e){}
  try { const S = smsPlugin(); if (S) { const r = await S.pending(); const ids = ((r && r.messages) || []).map(m => m.id); if (ids.length) await S.ack({ids}); } } catch(e){}
  try { if (Pl.Preferences) await Pl.Preferences.remove({key: KEY}); } catch(e){}
  try { if (Pl.AppIcon) await Pl.AppIcon.setIcon({icon: 'original'}); } catch(e){}
  try { [KEY, BKEY, KEY + '-corrupt'].forEach(k => localStorage.removeItem(k)); } catch(e){}
  location.hash = ''; location.reload();
}
/* ---- launcher icon follows the theme: the native AppIcon plugin swaps it when the app goes to the background ---- */
function syncIcon(){
  try {
    const C = window.Capacitor;
    if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
    const P = (C.Plugins && C.Plugins.AppIcon) || (C.registerPlugin ? C.registerPlugin('AppIcon') : null);
    if (P && THEMES[state.theme]) P.setIcon({icon: state.theme}).catch(() => {});
  } catch(e){}
}
function closeSheet(){
  document.querySelectorAll('.sheet').forEach(s => s.classList.remove('on'));
  $('sbg').classList.remove('on');
  $('phone').classList.remove('sheeted');
}
const sheetOpen = () => $('sbg').classList.contains('on');

const dateLabel = e => e.d ? new Date(e.d).toLocaleDateString(undefined, {month:'short', day:'numeric'}) : '';
const subLabel = e => esc([dateLabel(e), e.c ? '•••• ' + e.c : 'No card'].filter(Boolean).join(' · '));
function renderExp(){
  $('exp-list').innerHTML = state.expenses.map((e, i) => `<div class="row lp" data-k="out" data-i="${i}"><span><b class="t1" style="font-weight:400">${esc(e.t)}</b><small>${subLabel(e)}</small></span><span class="neg">−${money(e.a)}</span></div>`).join('') || '<div class="row"><span class="label">No expenses yet</span></div>';
}
const RECEIPT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>';
const ARROW = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
function fillCardSelect(sel){
  sel.innerHTML = '<option value="">No card</option>' + state.cards.map(c => `<option value="${esc(c.last)}">${esc(c.bank)} •••• ${esc(c.last)}</option>`).join('');
}
let seenRows = null;
const rowKey = e => e.k + (e.sid || (e.d + '|' + e.a + '|' + e.t));
function renderRecent(){
  const all = state.expenses.map((e, i) => ({...e, k:'out', i})).concat((state.incomes || []).map((e, i) => ({...e, k:'in', i}))).sort((a, b) => (b.d || 0) - (a.d || 0));
  const prev = seenRows; seenRows = new Set(all.map(rowKey));
  $('recent').innerHTML = all.map(e => {
    const fresh = prev && !prev.has(rowKey(e));
    return `<div class="row lp${fresh ? ' new' + (holdNew ? ' wait' : '') : ''}" data-k="${e.k}" data-i="${e.i}"><span style="display:flex;align-items:center;min-width:0"><span class="ico">${e.k === 'in' ? ARROW : RECEIPT}</span><span style="min-width:0"><b class="t1" style="font-weight:400">${esc(e.t)}</b><small>${fresh && e.sid ? '<span class="sms-tag">From HNB SMS</span>' : ''}${e.k === 'in' ? esc(dateLabel(e)) : subLabel(e)}</small></span></span><span class="neg">${e.k === 'in' ? '+' : '−'}${money(e.a)}</span></div>`;
  }).join('') || '<div class="row"><span class="label">No activity yet</span></div>';
}
/* ---- edit / delete an activity (long-press) ---- */
let editing = null, delArmed = false, delTimer = null;
function openEdit(k, i){
  const list = k === 'in' ? state.incomes : state.expenses, e = list && list[i];
  if (!e) return;
  editing = {k, i}; delArmed = false;
  $('ed-title').textContent = k === 'in' ? 'Edit income' : 'Edit expense';
  $('ed-tl').textContent = k === 'in' ? 'Source' : 'Category or note';
  $('ed-amt').value = e.a; $('ed-t').value = e.t || '';
  $('ed-cardwrap').style.display = k === 'in' ? 'none' : '';
  if (k === 'out') { fillCardSelect($('ed-card')); $('ed-card').value = e.c || ''; if ($('ed-card').value !== (e.c || '')) $('ed-card').value = ''; }
  $('ed-del').textContent = 'Delete activity'; $('ed-del').classList.remove('armed');
  openSheet('edit');
  if (navigator.vibrate) try { navigator.vibrate(12); } catch(_){}
}
function saveEdit(){
  if (!editing) return;
  const list = editing.k === 'in' ? state.incomes : state.expenses, e = list[editing.i];
  const a = Math.round(parseFloat($('ed-amt').value) * 100) / 100;
  if (!okAmt(a)) { toast('Enter an amount'); return; }
  if (editing.k === 'in') { state.savings += a - e.a; e.t = $('ed-t').value.trim() || 'Income'; }
  else { state.savings += e.a - a; e.t = $('ed-t').value.trim() || 'Expense'; e.c = $('ed-card').value; }
  e.a = a; state.savings = Math.round(state.savings * 100) / 100;
  save(); refreshAll(); editing = null; closeSheet(); toast('Activity updated');
}
function deleteEntry(){
  if (!editing) return;
  const btn = $('ed-del');
  if (!delArmed) {
    delArmed = true; btn.textContent = 'Tap again to delete'; btn.classList.add('armed');
    clearTimeout(delTimer); delTimer = setTimeout(() => { delArmed = false; btn.textContent = 'Delete activity'; btn.classList.remove('armed'); }, 3000);
    return;
  }
  const list = editing.k === 'in' ? state.incomes : state.expenses, e = list[editing.i];
  if (e) { state.savings += editing.k === 'in' ? -e.a : e.a; list.splice(editing.i, 1); state.savings = Math.round(state.savings * 100) / 100; }
  save(); refreshAll(); editing = null; delArmed = false; closeSheet(); toast('Activity deleted');
}
(function longPress(){
  let t = null, sx = 0, sy = 0, row = null, fired = false;
  const clear = () => { clearTimeout(t); t = null; if (row) row.classList.remove('pressing'); row = null; };
  [$('recent'), $('exp-list')].forEach(box => {
    box.addEventListener('pointerdown', ev => {
      const r = ev.target.closest('.lp'); if (!r || swipeLock) return;
      row = r; sx = ev.clientX; sy = ev.clientY; fired = false;
      r.classList.add('pressing');
      t = setTimeout(() => { fired = true; const k = r.dataset.k, i = +r.dataset.i; clear(); openEdit(k, i); }, 480);
    });
    box.addEventListener('pointermove', ev => { if (t && (Math.abs(ev.clientX - sx) > 8 || Math.abs(ev.clientY - sy) > 8)) clear(); });
    ['pointerup','pointercancel','pointerleave'].forEach(n => box.addEventListener(n, clear));
    box.addEventListener('contextmenu', ev => { if (ev.target.closest('.lp')) ev.preventDefault(); });
  });
})();
function addIncome(){
  const a = r2(parseFloat($('i-amt').value));
  if (!okAmt(a)) { toast('Enter an amount'); return; }
  (state.incomes = state.incomes || []).unshift({t: $('i-src').value.trim() || 'Income', a, d: Date.now()});
  state.savings = r2(state.savings + a);
  $('i-amt').value = ''; $('i-src').value = '';
  save(); refreshAll(); closeSheet(); toast('Income saved');
}
function saveName(){
  const n = $('n-val').value.trim();
  if (!n) { toast('Enter a name'); return; }
  state.name = n; save(); applyName(n);
  $('uname').animate([{opacity:0, transform:'translateY(8px)'}, {opacity:1, transform:'none'}], {duration:600, easing:'cubic-bezier(.22,.9,.3,1)'});
  closeSheet(); toast('Name updated');
}
function addExpense(){
  const a = r2(parseFloat($('e-amt').value));
  const t = $('e-cat').value.trim() || 'Expense';
  if (!okAmt(a)) { toast('Enter an amount'); return; }
  state.expenses.unshift({t, a, c: $('e-card').value, d: Date.now()});
  state.savings = r2(state.savings - a);
  save(); refreshAll();
  $('e-amt').value = ''; $('e-cat').value = '';
  closeSheet(); toast('Expense saved');
}
function saveBalance(){
  const v = r2(parseFloat($('b-val').value));
  if (!isFinite(v) || Math.abs(v) > MAXAMT) { toast('Enter a balance'); return; }
  state.savings = v; $('b-val').value = '';
  save(); refreshAll(); closeSheet(); toast('Balance updated');
}
/* ---- 01 balance: digits roll to the new value, the difference floats off the card ---- */
let shownBal = null, holdNew = false;
const balHTML = v => (v < 0 ? '-' : '') + '<span class="cur">LKR</span> ' + fmt(v).replace(/\.(\d\d)$/, '<span class="dec">.$1</span>');
const strip = (from, to) => `<span class="dg"><span style="transform:translateY(${-from * 1.2}em)" data-to="${to}">${'0123456789'.split('').map(n => '<i>' + n + '</i>').join('')}</span></span>`;
function renderBal(){
  if (holdNew) return;
  const v = state.savings, old = shownBal; shownBal = v;
  const b = $('bal');
  if (old == null || old === v || tab !== 'home' || (old < 0) !== (v < 0) || matchMedia('(prefers-reduced-motion: reduce)').matches) { b.innerHTML = balHTML(v); fitBal(); if (old != null && old !== v) floatDiff(v - old); return; }
  const d0 = sheetOpen() ? 240 : 0;
  let a = fmt(old), z = fmt(v);
  while (a.length < z.length) a = ' ' + a;
  while (z.length < a.length) z = ' ' + z;
  let k = 0;
  const parts = z.split('').map((c, i) => {
    if (!/\d/.test(c)) return c === ' ' ? '' : c;
    const f = /\d/.test(a[i]) ? +a[i] : 0;
    return f === +c && a.slice(0, i) === z.slice(0, i) ? c : strip(f, +c).replace('style="', `style="transition-delay:${d0 + (k++) * 45}ms;`);
  });
  const dot = z.lastIndexOf('.');
  b.innerHTML = (v < 0 ? '-' : '') + '<span class="cur">LKR</span> ' + parts.slice(0, dot).join('') + '<span class="dec">' + parts.slice(dot).join('') + '</span>';
  fitBal();
  requestAnimationFrame(() => requestAnimationFrame(() => b.querySelectorAll('.dg > span').forEach(sp => { sp.style.transform = `translateY(${-sp.dataset.to * 1.2}em)`; })));
  clearTimeout(renderBal.t); renderBal.t = setTimeout(() => { if (shownBal === v) { b.innerHTML = balHTML(v); fitBal(); } }, 1500 + d0);
  setTimeout(() => floatDiff(v - old), d0);
}
function floatDiff(d){
  if (!d || tab !== 'home' || !document.body.animate) return;
  const c = document.createElement('div'); c.className = 'bal-chip';
  c.textContent = (d < 0 ? '−' : '+') + fmt(d);
  c.style.top = ($('bal').offsetTop + 4) + 'px';
  $('hero').appendChild(c);
  c.animate([{opacity: 0, transform: 'translateY(10px)'}, {opacity: 1, transform: 'none', offset: .2}, {opacity: 1, transform: 'translateY(-4px)', offset: .55}, {opacity: 0, transform: 'translateY(-30px)'}], {duration: 1700, easing: 'cubic-bezier(.22,1,.36,1)'}).onfinish = () => c.remove();
}
/* ---- 06 pace: last month's spending by this same day, as a marker on the bar ---- */
const monthSpent = (y, m, upto) => state.expenses.filter(e => { const d = new Date(e.d || 0); return d.getFullYear() === y && d.getMonth() === m && (upto == null || (e.d || 0) <= upto); }).reduce((s, e) => s + e.a, 0);
function renderPace(spent, base){
  const now = new Date(), pm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const dim = new Date(pm.getFullYear(), pm.getMonth() + 1, 0).getDate();
  const same = new Date(pm.getFullYear(), pm.getMonth(), Math.min(now.getDate(), dim), now.getHours(), now.getMinutes()).getTime();
  const had = state.expenses.some(e => { const d = new Date(e.d || 0); return d.getFullYear() === pm.getFullYear() && d.getMonth() === pm.getMonth(); });
  const mk = $('pace-mk'), ov = $('pace-ov'), line = $('pace');
  if (!had || base <= 0) { mk.classList.remove('on'); ov.classList.remove('on'); line.textContent = ''; line.classList.remove('on'); return; }
  const last = r2(monthSpent(pm.getFullYear(), pm.getMonth(), same)), fill = Math.min(1, spent / base), at = Math.min(1, last / base);
  mk.style.left = (at * 100) + '%'; mk.classList.add('on');
  if (fill > at) { ov.style.left = (at * 100) + '%'; ov.style.width = ((fill - at) * 100) + '%'; ov.classList.add('on'); } else ov.classList.remove('on');
  const diff = r2(spent - last), when = new Date(same).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
  line.textContent = Math.abs(diff) < 1 ? 'Same as by ' + when : money(Math.abs(diff)) + (diff > 0 ? ' more' : ' less') + ' than by ' + when;
  line.classList.add('on');
}
function refillBar(){
  const f = $('barfill'), to = f.style.transform;
  f.style.transition = 'none'; f.style.transform = 'scaleX(0)'; void f.offsetWidth;
  f.style.transition = ''; f.style.transform = to;
  ['pace-mk', 'pace-ov', 'pace'].forEach(id => { const el = $(id); if (el.classList.contains('on')) { el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); } });
}
function refreshAll(){
  renderBal();
  const now = new Date();
  const spent = monthSpent(now.getFullYear(), now.getMonth());
  $('spent').textContent = money(spent);
  $('spent-l').textContent = 'Spent in ' + now.toLocaleDateString(undefined, {month: 'long'});
  const base = state.savings + spent;
  $('barfill').style.transform = 'scaleX(' + (base > 0 ? Math.min(1, spent / base) : 0) + ')';
  renderPace(spent, base);
  renderRecent(); renderExp(); renderUpnext();
}
function addCard(){
  const bank = $('c-bank').value.trim();
  const last = $('c-last').value.trim();
  const em = $('c-em').value.trim();
  if (!bank || !/^\d{4}$/.test(last)) { toast('Enter bank and last four digits'); return; }
  const styles = ['', 'c2', 'c3'];
  state.cards.push({net: $('c-net').value, bank, last, em: em || 'Not set', style: styles[state.cards.length % 3]});
  ['c-bank','c-last','c-em'].forEach(id => $(id).value = '');
  save(); closeSheet(); renderStack(); toast('Card added');
}

function stackSpacing(){ return TIGHT + Math.min(1, $('cards').scrollTop / SPREAD_AT) * (OPEN - TIGHT); }
function placeStack(){
  const n = state.cards.length, sp = stackSpacing();
  [...$('stack').children].forEach((d, k) => { d.style.setProperty('--y', ((n - 1 - k) * sp) + 'px'); d.style.zIndex = n - k; });
}
function layoutStack(){
  const n = state.cards.length;
  $('stack').style.height = n ? (CARD_H + (n - 1) * OPEN) + 'px' : '0px';
  $('empty-cards').style.display = n ? 'none' : 'block';
  $('cards-note').style.display = n ? 'none' : 'block';
  placeStack();
}
function renderStack(){
  const s = $('stack'); s.innerHTML = '';
  state.cards.forEach((c, i) => {
    const d = document.createElement('div');
    d.className = 'wcard ' + c.style;
    d.innerHTML = '<div class="wc-in">' + cardFace(c) + '</div>';
    bindDrag(d, i);
    s.appendChild(d);
  });
  fillCardSelect($('e-card'));
  layoutStack();
  sizeSpace();
}
function sizeSpace(){
  const c = $('cards'), sp = $('cspace');
  sp.style.height = '0px';
  const base = sp.offsetTop + parseFloat(getComputedStyle(c).paddingBottom);
  sp.style.height = (state.cards.length > 1 ? Math.max(0, c.clientHeight + SPREAD_AT - base) : 0) + 'px';
}
window.addEventListener('resize', () => { sizeSpace(); fitBal(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else greeting(); });
window.addEventListener('pagehide', save);
function bindDrag(el, i){
  const inner = el.firstElementChild;
  let startY = null, dy = 0, moved = false;
  el.addEventListener('pointerdown', e => {
    if (busy) return;
    startY = e.clientY; dy = 0; moved = false;
    el.setPointerCapture(e.pointerId);
    inner.style.transition = 'none';
  });
  el.addEventListener('pointermove', e => {
    if (startY === null) return;
    if (swipeLock) { startY = null; inner.style.transition = 'transform .3s ease'; inner.style.transform = ''; return; }
    dy = e.clientY - startY;
    if (Math.abs(dy) > 6) moved = true;
    if (!moved) return;
    inner.style.transform = `translate3d(0,${dy > 0 ? Math.min(dy * 0.45, 140) : Math.max(dy * 0.15, -20)}px,0)`;
  });
  const end = () => {
    if (startY === null) return;
    startY = null;
    if (!moved) { openCard(i); return; }
    if (dy < -30 && i !== 0) return reorder(el, i, 'front');
    if (dy > 6 && i === 0 && state.cards.length > 1) return reorder(el, i, 'back');
    inner.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)';
    inner.style.transform = '';
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
function reorder(el, idx, to){
  busy = true;
  const s = $('stack'), n = state.cards.length, inner = el.firstElementChild;
  inner.style.transition = 'transform .3s ease-' + (to === 'front' ? 'out' : 'in');
  inner.style.transform = to === 'front' ? 'translate3d(0,-30px,0)' : 'translate3d(0,300px,0)';
  if (to === 'front') el.style.zIndex = n + 2;
  setTimeout(() => {
    const els = [...s.children];
    const [c] = state.cards.splice(idx, 1);
    const [e] = els.splice(idx, 1);
    if (to === 'front') { state.cards.unshift(c); els.unshift(e); }
    else { state.cards.push(c); els.push(e); e.style.zIndex = 0; }
    save();
    const sp = stackSpacing();
    els.forEach((d, k) => {
      d.style.transition = 'transform .6s cubic-bezier(.2,.8,.2,1)';
      d.style.setProperty('--y', ((n - 1 - k) * sp) + 'px');
      if (d !== e) d.style.zIndex = n - k;
    });
    if (to === 'front') e.style.zIndex = n + 2;
    inner.style.transition = 'transform .6s cubic-bezier(.2,.8,.2,1)';
    inner.style.transform = '';
    setTimeout(() => { renderStack(); busy = false; }, 640);
  }, 300);
}
let placeQueued = false;
$('cards').addEventListener('scroll', () => {
  if (placeQueued) return;
  placeQueued = true;
  requestAnimationFrame(() => { placeQueued = false; placeStack(); });
}, {passive:true});

const hero = $('hero');
let heroHeld = false, heroLetGo = 0;
function heroMove(e){
  const r = hero.getBoundingClientRect();
  const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
  hero.style.setProperty('--mx', (x * 100) + '%');
  hero.style.setProperty('--my', (y * 100) + '%');
  hero.style.transform = `perspective(800px) rotateX(${(0.5 - y) * 10}deg) rotateY(${(x - 0.5) * 12}deg) scale(1.02)`;
}
function heroRelease(){
  heroHeld = false; heroLetGo = performance.now();
  hero.style.transition = 'transform .7s cubic-bezier(.2,.8,.2,1)';
  hero.style.transform = '';
  hero.style.setProperty('--go', 0);
}
hero.addEventListener('pointerdown', e => {
  if (e.target.closest('button')) return;
  hero.setPointerCapture(e.pointerId);
  heroHeld = true;
  hero.style.transition = 'transform .18s ease-out';
  hero.style.setProperty('--go', 1);
  heroMove(e);
});
hero.addEventListener('pointermove', e => { if (swipeLock) { heroRelease(); return; } if (hero.hasPointerCapture(e.pointerId)) heroMove(e); });
hero.addEventListener('pointerup', heroRelease);
hero.addEventListener('pointercancel', heroRelease);

/* ---- foil glint: the card's foil catches the light as the phone tilts ---- */
(function foilGlint(){
  if (!('DeviceOrientationEvent' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const T = {ax: 0, ay: 0, x: 0, y: 0, vx: 0, vy: 0, base: null, raf: 0, last: 0};
  const clamp = v => Math.max(-1, Math.min(1, v));
  const live = () => tab === 'home' && !document.hidden;
  const vals = {}, glowEl = hero.querySelector('.hero-glow'), foilEl = hero.querySelector('.hero-foil'), glintEl = hero.querySelector('.hero-glint');
  // each value goes straight onto the one layer that uses it, so a change restyles that layer and not the whole card;
  // unchanged values are not written at all
  const put = (el, k, v) => { const id = el.className + k; if (vals[id] !== v) { vals[id] = v; el.style.setProperty(k, v); } };
  let W = hero.clientWidth, H = hero.clientHeight;          // the padding box the layers are laid out in
  new ResizeObserver(() => { W = hero.clientWidth; H = hero.clientHeight; for (const k in vals) delete vals[k]; wake(); }).observe(hero);
  addEventListener('deviceorientation', e => {
    if (e.gamma == null) return;                       // no tilt sensor: the foil keeps its slow drift
    const beta = e.beta == null ? 45 : e.beta;
    if (T.base === null) T.base = beta;
    T.base += (beta - T.base) * .015;                   // "flat" follows however you are holding the phone
    const ax = clamp(e.gamma / 30), ay = clamp((beta - T.base) / 25);   // turning left/right, tipping toward/away
    if (!hero.classList.contains('tilting')) hero.classList.add('tilting');
    // sensors report ~60 times a second with tiny jitter; under ~0.2 degrees there is nothing to see
    if (Math.abs(ax - T.ax) < .007 && Math.abs(ay - T.ay) < .008) return;
    T.ax = ax; T.ay = ay;
    wake();
  });
  function wake(){
    if (T.raf || !live()) return;
    T.last = performance.now();
    T.raf = requestAnimationFrame(tick);
  }
  function tick(now){
    const dt = Math.min((now - T.last) / 1000, 1 / 30); T.last = now;
    T.vx += (90 * (T.ax - T.x) - 14 * T.vx) * dt; T.x += T.vx * dt;
    T.vy += (90 * (T.ay - T.y) - 14 * T.vy) * dt; T.y += T.vy * dt;
    const x = T.x, y = T.y, s = hero.style;
    put(glowEl, '--gl', (-30.5 - x * 30.5).toFixed(2) + '%');   // the broad foil sheen
    put(hero, '--st', (105 - x * 235).toFixed(1) + '%');         // the bright stripe
    // the light spot: centre at (gx, gy), clear at 45% of the distance to the farthest corner
    const gx = W * +(50 - x * 55).toFixed(1) / 100, gy = H * +(35 - y * 55).toFixed(1) / 100;
    const far = Math.hypot(Math.max(gx, W - gx), Math.max(gy, H - gy)), r = .45 * far;
    put(glintEl, 'transform', `translate3d(${gx.toFixed(2)}px,${gy.toFixed(2)}px,0) scale(${(r / 200).toFixed(4)})`);
    // the rainbow band: background-position p% of a 300% image puts it at -2 x size x p
    const fx = +(50 + x * 60 + y * 20).toFixed(1) / 100, fy = +(50 + y * 40).toFixed(1) / 100;
    put(foilEl, 'transform', `translate3d(${(-2 * W * fx).toFixed(2)}px,${(-2 * H * fy).toFixed(2)}px,0)`);
    if (!heroHeld && !swipeLock && now - heroLetGo > 700) {
      const tf = `perspective(800px) rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg)`;
      if (s.transition !== 'none') s.transition = 'none';
      if (T.tf !== tf || !s.transform) { T.tf = tf; s.transform = tf; }
    } else T.tf = '';
    const moving = Math.abs(T.vx) + Math.abs(T.vy) > .003 || Math.abs(T.ax - T.x) + Math.abs(T.ay - T.y) > .003;
    T.raf = moving && live() ? requestAnimationFrame(tick) : 0;
  }
})();

/* A swipe that starts at the very edge may be Android's back gesture. The app waits a little longer before
   moving anything for those, so the system can claim the touch first (it then cancels it) without the screen twitching. */
const EDGE = 28, EDGE_WAIT = 44;
const atEdge = x => x < EDGE || x > $('phone').clientWidth - EDGE;
/* ---- sheets: drag down by the handle/title, or swipe sideways anywhere to close ---- */
(function sheetGestures(){
  const sbg = $('sbg'), W = () => $('phone').clientWidth, EASE = 'cubic-bezier(.22,1,.36,1)';
  let sh = null, axis = null, x0 = 0, y0 = 0, dx = 0, dy = 0, handle = false, samples = [], eat = false, raf = 0, edge = false;
  document.addEventListener('click', e => { if (eat) { e.stopPropagation(); e.preventDefault(); } }, true);
  function start(el, x, y, target){
    if (sh || !el.classList.contains('on') || target.closest('input,select,textarea')) return;
    sh = el; x0 = x; y0 = y; dx = dy = 0; axis = null; handle = !!target.closest('.grab, h2'); edge = atEdge(x);
    samples = [{x, t: performance.now()}];
  }
  function paint(){
    raf = 0; if (!sh) return;
    if (axis === 'x') {
      const f = Math.min(1, Math.abs(dx) / W());
      sh.style.transform = `translate3d(${dx}px,0,0)`;
      sh.style.opacity = String(1 - f * .45);
      sbg.style.opacity = String(1 - f);
    } else { sh.style.transform = `translate3d(0,${Math.max(0, dy)}px,0)`; $('phone').style.setProperty('--sd', Math.min(1, Math.max(0, dy) / sh.offsetHeight).toFixed(3)); }
  }
  function move(x, y){
    if (!sh) return;
    dx = x - x0; dy = y - y0;
    samples.push({x, t: performance.now()}); if (samples.length > 5) samples.shift();
    if (!axis) {
      if (Math.hypot(dx, dy) < (edge ? EDGE_WAIT : 8)) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.1) axis = 'x';
      else if (handle && dy > 0) axis = 'y';
      else { sh = null; return; }               // vertical: let the sheet scroll
      sh.style.transition = 'none'; sbg.style.transition = 'none';
      if (axis === 'y') $('phone').classList.add('sheet-drag');
    }
    if (!raf) raf = requestAnimationFrame(paint);
  }
  function end(e){
    if (!sh) return;
    const el = sh; sh = null;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (!axis) return;
    if (e && e.type === 'touchcancel') {                // the phone's back gesture took the touch: put the sheet back, Back closes it
      $('phone').classList.remove('sheet-drag'); $('phone').style.removeProperty('--sd');
      sbg.style.transition = ''; sbg.style.opacity = '';
      el.style.transition = ''; el.style.transform = ''; el.style.opacity = '';
      return;
    }
    eat = true; setTimeout(() => { eat = false; }, 120);
    $('phone').classList.remove('sheet-drag'); $('phone').style.removeProperty('--sd');
    const s0 = samples[0], s1 = samples[samples.length - 1], v = (s1.x - s0.x) / Math.max(1, s1.t - s0.t);
    if (axis === 'x' && (Math.abs(dx) > W() * .28 || (Math.abs(v) > .45 && Math.sign(v) === Math.sign(dx)))) {
      el.style.transition = `transform .26s ${EASE}, opacity .26s ease`;
      el.style.transform = `translate3d(${(dx < 0 ? -1 : 1) * W()}px,0,0)`; el.style.opacity = '0';
      sbg.style.transition = 'opacity .26s ease'; sbg.style.opacity = '0';
      setTimeout(() => {
        el.style.transition = 'none'; closeSheet();
        el.style.transform = ''; el.style.opacity = ''; sbg.style.opacity = ''; sbg.style.transition = '';
        requestAnimationFrame(() => { el.style.transition = ''; });
      }, 270);
      return;
    }
    sbg.style.transition = ''; sbg.style.opacity = '';
    if (axis === 'y' && dy > 120) { el.style.transition = ''; el.style.transform = ''; closeSheet(); return; }
    el.style.transition = `transform .32s ${EASE}, opacity .3s ease`; el.style.transform = ''; el.style.opacity = '';
  }
  document.querySelectorAll('.sheet').forEach(el => {
    [el.querySelector('.grab'), el.querySelector('h2')].forEach(h => { h.style.touchAction = 'none'; });
    el.addEventListener('touchstart', e => { const t = e.touches[0]; start(el, t.clientX, t.clientY, e.target); }, {passive: true});
    el.addEventListener('touchmove', e => { const t = e.touches[0]; move(t.clientX, t.clientY); }, {passive: true});
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') start(el, e.clientX, e.clientY, e.target); });
  });
  document.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') move(e.clientX, e.clientY); });
  document.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') end(); });
})();

(function ripples(){
  const SEL = 'button, .row.lp, #upnext .row, .sec span';
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest && e.target.closest(SEL);
    if (!el || el.closest('.nav, .pad, #welcome') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
    const cs = getComputedStyle(el);
    if (cs.position === 'static') el.classList.add('rip-pos');
    if (cs.overflow === 'visible') el.classList.add('rip-clip');
    const d = document.createElement('span'); d.className = 'rip';
    Object.assign(d.style, {width: size + 'px', height: size + 'px', left: (e.clientX - r.left - size / 2) + 'px', top: (e.clientY - r.top - size / 2) + 'px'});
    el.appendChild(d); setTimeout(() => d.remove(), 600);
  }, {passive: true});
})();
let swipeAbort = () => {};
function goBack(){
  swipeAbort();
  if (obStep === 3 && !welcoming) { backToName(); return true; }
  if (sheetOpen()) { closeSheet(); return true; }
  if (tab === 'detail') { showTab('cards'); return true; }
  if (tab === 'subd') { closeSubDetail(); return true; }
  if (tab === 'cards' || tab === 'subs') { showTab('home'); return true; }
  return false;
}
try {
  const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (App) { App.addListener('backButton', () => { if (!goBack()) App.exitApp(); }); App.addListener('pause', save); App.addListener('resume', greeting); }
} catch(e){}

function applyName(n){
  $('uname').textContent = n;
  const w = n.trim().split(/\s+/);
  $('avatar').textContent = ((w[0] || '')[0] || '').toUpperCase() + (w.length > 1 ? (w[w.length - 1][0] || '').toUpperCase() : '');
}
let welcoming = false, swipeLock = false;
function startWelcome(base){
  const wel = $('welcome');
  $('uname').classList.add('hide');
  wel.style.display = 'block';
  setTimeout(() => wel.classList.add('go'), base);
  setTimeout(() => wel.classList.add('s2'), base);
  setTimeout(() => { try { $('w-name').focus({preventScroll:true}); } catch(e){} }, base + 1700);
  $('w-name').addEventListener('input', () => {
    const inp = $('w-name'); let s = 24; inp.style.fontSize = s + 'px';
    while (inp.scrollWidth > inp.clientWidth && s > 14) { s -= 1; inp.style.fontSize = s + 'px'; }
    wel.classList.toggle('ready', inp.value.trim().length > 0);
  });
  $('w-name').addEventListener('keydown', e => { if (e.key === 'Enter') finishWelcome(); });
  $('w-go').addEventListener('click', finishWelcome);
}
/* Name hand-off, in order: the keyboard goes down and the form settles with it, then the
   field dissolves around the name, the name glides up into its place on Home, and Home
   builds around it. The flying copy sits exactly on the typed text and the real name is
   shown in the same frame the copy is removed, so there's no swap and no dip. */
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
const wait = ms => new Promise(r => setTimeout(r, ms));
function keyboardDown(inp){
  // blur, then wait until the viewport has stopped resizing (or nothing happened)
  return new Promise(res => {
    let t = 0, done = false, lastH = innerHeight, quiet = 0;
    const finish = () => { if (done) return; done = true; clearInterval(t); res(); };
    inp.blur();
    t = setInterval(() => {
      const h = innerHeight;
      if (h === lastH) quiet += 1; else { quiet = 0; lastH = h; }
      if (quiet >= 4) finish();          // ~4 frames of no size change
    }, 16);
    setTimeout(finish, 600);
  });
}
// a copy of some text laid over `x,y` (phone coords) at font size `fs`
function textCopy(html, fs, x, y, color){
  const el = document.createElement('div');
  el.className = 'name-fly'; el.innerHTML = html;
  el.style.fontSize = fs + 'px'; el.style.left = x + 'px'; el.style.top = y + 'px';
  if (color) el.style.color = color;
  $('phone').appendChild(el);
  return el;
}
// glide a copy so its top-left lands on rect `to`, scaled to font size `tfs`
function glideTo(el, fs, to, tfs, dur, delay){
  const pr = $('phone').getBoundingClientRect();
  const dx = to.left - pr.left - parseFloat(el.style.left), dy = to.top - pr.top - parseFloat(el.style.top);
  if (!dur || !el.animate) { el.style.transform = `translate3d(${dx}px,${dy}px,0) scale(${tfs / fs})`; return Promise.resolve(); }
  return el.animate([{transform: 'translate3d(0,0,0)'}, {transform: `translate3d(${dx}px,${dy}px,0) scale(${tfs / fs})`}],
    {duration: dur, delay: delay || 0, easing: 'cubic-bezier(.45,0,.15,1)', fill: 'forwards'}).finished;
}
// where an element on Home will sit once Home has finished coming in
function finalRect(el){
  const home = $('home');
  if (!home.classList.contains('pre')) return el.getBoundingClientRect();
  home.classList.add('measure'); home.classList.remove('pre');
  const r = el.getBoundingClientRect();
  home.classList.add('pre'); void home.offsetWidth; home.classList.remove('measure');
  return r;
}
// swap a copy for the real element in one frame, so nothing dims
function land(copy, real){
  real.style.transition = 'none';
  real.classList.remove('hide'); real.style.visibility = 'visible';
  void real.offsetWidth;
  copy.remove();
  requestAnimationFrame(() => { real.style.transition = ''; });
}

/* ---- step 1 -> step 2: the name rises into "Nice to meet you" ---- */
let obStep = 1, obAmt = '';
async function finishWelcome(){
  const name = $('w-name').value.trim();
  if (!name || welcoming || obStep !== 1) return;
  welcoming = true;
  state.name = name; save();
  applyName(name);
  const wel = $('welcome'), inp = $('w-name'), layer = $('w-step2'), reduce = reducedMotion();
  wel.classList.remove('ready');

  // keyboard down first; slide the form from where it was to where it settles
  const before = inp.getBoundingClientRect().top;
  await keyboardDown(inp);
  const shift = before - inp.getBoundingClientRect().top;
  if (Math.abs(shift) > 1 && !reduce) {
    layer.style.transition = 'none';
    layer.style.transform = `translate3d(0,${shift}px,0)`;
    void layer.offsetWidth;
    layer.style.transition = 'transform .38s cubic-bezier(.22,1,.36,1)';
    layer.style.transform = 'translate3d(0,0,0)';
    await wait(380);
  }
  layer.style.transition = ''; layer.style.transform = '';
  await nextFrame();

  // set up step 2 before anything moves
  const hn = $('w-hiname'); hn.textContent = name;
  obAmt = state.savings > 0 ? String(state.savings) : ''; obRender();
  $('w-amt').style.color = getComputedStyle($('bal')).color;

  const pr = $('phone').getBoundingClientRect(), ir = inp.getBoundingClientRect(), cs = getComputedStyle(inp);
  const fs = parseFloat(cs.fontSize) || 24;
  const copy = textCopy(esc(name), fs, 0, 0);
  const fh = copy.getBoundingClientRect().height;
  copy.style.left = (ir.left - pr.left + parseFloat(cs.paddingLeft || 0)) + 'px';
  copy.style.top = (ir.top - pr.top + (ir.height - fh) / 2) + 'px';
  inp.style.opacity = '0';                              // same frame the copy appears
  wel.classList.add('s3');                              // the name form leaves, step 2 comes in
  await glideTo(copy, fs, hn.getBoundingClientRect(), parseFloat(getComputedStyle(hn).fontSize), reduce ? 0 : 760, reduce ? 0 : 80);
  land(copy, hn);
  obStep = 3; welcoming = false;
}

/* ---- step 2: the number pad ---- */
(function obPad(){
  const pad = $('w-pad'); if (!pad) return;
  const del = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 5H9l-6 7 6 7h12z"/><path d="M17 9l-5 6M12 9l5 6"/></svg>';
  ['1','2','3','4','5','6','7','8','9','.','0','del'].forEach(k => {
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = k === 'del' ? del : k; b.setAttribute('aria-label', k === 'del' ? 'Delete' : k === '.' ? 'Decimal point' : k);
    b.addEventListener('click', () => obKey(k));
    pad.appendChild(b);
  });
  $('w-go3').addEventListener('click', () => finishOnboarding());
})();
function obKey(k){
  let s = obAmt;
  if (k === 'del') s = s.slice(0, -1);
  else if (k === '.') { if (s.includes('.')) return; s = (s || '0') + '.'; }
  else {
    if (s.includes('.') && s.split('.')[1].length >= 2) return;
    if (s.replace('.', '').length >= 12) return;
    s = s === '0' ? k : s + k;
  }
  obAmt = s; obRender();
}
function obRender(){
  const s = obAmt, dot = s.includes('.'), [i, d] = s.split('.');
  const n = i ? Number(i).toLocaleString('en-US') : '0';
  const el = $('w-amt');
  el.innerHTML = `<span class="cur">LKR</span> <span class="n">${n}</span><span class="dec${dot ? ' on' : ''}">.${dot ? (d || '') : '00'}</span>`;
  const v = parseFloat(s) || 0;
  el.classList.toggle('zero', !v);
  $('w-go3').textContent = v ? 'Continue' : 'Skip for now';
  let f = 46; el.style.fontSize = f + 'px';
  const max = $('w-step3').clientWidth - 48;
  while (el.scrollWidth > max && f > 24) { f -= 1; el.style.fontSize = f + 'px'; }
}
function backToName(){
  const wel = $('welcome'), inp = $('w-name');
  obStep = 1; wel.classList.remove('s3');
  $('w-hiname').style.visibility = 'hidden';
  inp.style.opacity = '';
  wel.classList.toggle('ready', inp.value.trim().length > 0);
  setTimeout(() => { try { inp.focus({preventScroll: true}); } catch(e){} }, 350);
}

/* ---- step 2 -> Home: the name and the amount both glide into place ---- */
async function finishOnboarding(){
  if (welcoming || obStep !== 3) return;
  welcoming = true;
  const wel = $('welcome'), phone = $('phone'), reduce = reducedMotion(), D = reduce ? 0 : 1;
  const v = r2(parseFloat(obAmt) || 0), setBal = v > 0 && v <= MAXAMT;
  if (setBal) state.savings = v;
  save();
  shownBal = state.savings; refreshAll();              // Home shows the final figure, no roll

  const un = $('uname'), bal = $('bal'), hn = $('w-hiname'), am = $('w-amt');
  const tN = finalRect(un), tB = finalRect(bal);
  const pr = phone.getBoundingClientRect();
  const hr = hn.getBoundingClientRect(), hfs = parseFloat(getComputedStyle(hn).fontSize);
  const nc = textCopy(esc(state.name), hfs, hr.left - pr.left, hr.top - pr.top);
  hn.style.visibility = 'hidden';
  let ac = null, afs = 0;
  if (setBal) {
    am.innerHTML = balHTML(state.savings);              // the exact text Home will show
    const ar = am.getBoundingClientRect(); afs = parseFloat(am.style.fontSize) || 46;
    ac = textCopy(am.innerHTML, afs, ar.left - pr.left, ar.top - pr.top, getComputedStyle(bal).color);
    ac.style.letterSpacing = '-.02em';
    am.style.visibility = 'hidden'; bal.style.visibility = 'hidden';
  }
  wel.classList.add('done3');                           // question, pad and button step away

  const fN = glideTo(nc, hfs, tN, parseFloat(getComputedStyle(un).fontSize), 950 * D, 120 * D);
  const fA = ac ? glideTo(ac, afs, tB, parseFloat(getComputedStyle(bal).fontSize), 1250 * D, 380 * D) : null;
  wel.style.transition = `opacity ${reduce ? 200 : 700}ms ease ${reduce ? 0 : 260}ms`;
  wel.style.opacity = '0';
  setTimeout(() => $('home').classList.remove('pre'), 420 * D);   // greeting, card, rows follow in turn

  await fN; land(nc, un);
  const av = $('avatar');
  if (!reduce && av.animate) av.animate([{transform: 'scale(.4)', opacity: 0}, {transform: 'scale(1.08)', opacity: 1, offset: .6}, {transform: 'none', opacity: 1}], {duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)'});
  const nav = document.querySelector('.nav');
  nav.style.transition = 'opacity .8s ease';
  phone.classList.remove('intro');
  if (fA) { await fA; land(ac, bal); fitBal(); }
  setTimeout(() => { wel.remove(); nav.style.transition = ''; }, 900);
  obStep = 0;
}

(function swipeNav(){
  /* Two-pane swipe: the current screen and its neighbour both track the finger 1:1,
     painted once per frame, then settle with a spring-like ease. Home <-> Cards, and
     Card detail -> Cards (either direction). */
  const phone = $('phone'), ind = $('ind'), EASE = 'cubic-bezier(.22,1,.36,1)', DUR = 340;
  let phase = 'idle', sx = 0, sy = 0, dx = 0, from = null, cur = null, nbName = null, nb = null, W = 0, raf = 0, samples = [], suppress = false, edge = false, settleT = 0;
  // Back (key or gesture) arriving mid-swipe: put both screens straight back at once, so Back's own move is the only one
  swipeAbort = () => {
    if (phase === 'idle' || phase === 'skip' || phase === 'wait') { if (phase !== 'idle') phase = 'idle'; swipeLock = false; return; }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    clearTimeout(settleT); settleT = 0;
    [cur, nb].forEach(el => { if (el) { el.style.transition = 'none'; el.style.transform = ''; } });
    const c = cur, n = nb;
    if (n) n.classList.remove('peek');
    phone.classList.remove('swiping');
    pillGlide(from in POS ? POS[from] : 1);
    requestAnimationFrame(() => { [c, n].forEach(el => { if (el) el.style.transition = ''; }); });
    phase = 'idle'; swipeLock = false; nb = null; nbName = null;
  };
  const welcomeOpen = () => { const w = $('welcome'); return !!w && w.style.display === 'block'; };
  document.addEventListener('click', e => { if (suppress) { e.stopPropagation(); e.preventDefault(); } }, true);
  const POS = {home: 0, cards: 1, subs: 2};
  const neighbour = d => from === 'home' ? (d < 0 ? 'cards' : null) : from === 'cards' ? (d > 0 ? 'home' : 'subs') : from === 'subs' ? (d > 0 ? 'cards' : null) : (d ? 'cards' : null);
  const setX = (el, x) => { el.style.transform = `translate3d(${x}px,0,0)`; };

  function gStart(x, y, target){
    if (phase !== 'idle' || !(tab in POS || tab === 'detail')) return;
    if (busy || sheetOpen() || $('splash') || welcomeOpen()) return;
    if (target && target.closest && target.closest('input,select,textarea,.nav')) return;
    sx = x; sy = y; dx = 0; from = tab; cur = $(tab); nbName = null; nb = null; phase = 'wait'; edge = atEdge(x);
    samples = [{x, t: performance.now()}];
  }
  function swapNeighbour(n){
    if (nb) { nb.classList.remove('peek'); nb.style.transform = ''; nb.style.transition = ''; }
    nbName = n; nb = n ? $(n) : null;
    if (nb) { nb.style.transition = 'none'; nb.classList.add('peek'); }
  }
  function paint(){
    raf = 0;
    const d = Math.sign(dx), n = neighbour(d);
    if (n !== nbName) swapNeighbour(n);
    if (nb) { setX(cur, dx); setX(nb, dx - d * W); }
    else setX(cur, dx * .18);                                   // nothing that way: gentle rubber band
    if (from in POS) {
      const p = nb ? Math.min(1, Math.abs(dx) / W) : 0, to = nbName in POS ? POS[nbName] : POS[from];
      pillJump(POS[from] + (to - POS[from]) * p);
    }
  }
  function gMove(x, y){
    if (phase !== 'wait' && phase !== 'swipe') return;
    dx = x - sx;
    samples.push({x, t: performance.now()}); if (samples.length > 5) samples.shift();
    if (phase === 'wait') {
      const dy = y - sy;
      if (Math.hypot(dx, dy) < (edge ? EDGE_WAIT : 8)) return;
      if (Math.abs(dx) < Math.abs(dy) * 0.9) { phase = 'skip'; return; }
      phase = 'swipe'; swipeLock = true; W = phone.clientWidth;
      phone.classList.add('swiping');
      cur.style.transition = 'none';
      heroRelease();
    }
    if (!raf) raf = requestAnimationFrame(paint);
  }
  function gEnd(e){
    if (phase !== 'swipe') { phase = 'idle'; swipeLock = false; return; }
    phase = 'settle';
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    paint();
    suppress = true; setTimeout(() => { suppress = false; }, 160);
    const s0 = samples[0], s1 = samples[samples.length - 1], v = (s1.x - s0.x) / Math.max(1, s1.t - s0.t);
    const d = Math.sign(dx);
    // a cancelled touch (the phone's back gesture took over) springs back and never changes tab; Back does the rest
    const commit = !(e && e.type === 'touchcancel') && !!nb && (Math.abs(dx) > W * .3 || (Math.abs(v) > .4 && Math.sign(v) === d));
    // finish faster when flung, so the motion keeps the finger's momentum
    const rest = commit ? W - Math.abs(dx) : Math.abs(dx);
    const dur = Math.round(Math.max(180, Math.min(DUR, Math.abs(v) > .4 ? rest / Math.abs(v) * 1.6 : DUR)));
    const tr = `transform ${dur}ms ${EASE}`;
    cur.style.transition = tr;
    if (nb) nb.style.transition = tr;
    if (commit) { setX(cur, d * W); setX(nb, 0); }
    else { setX(cur, 0); if (nb) setX(nb, -d * W); }
    if (from in POS) pillGlide(commit && nbName in POS ? POS[nbName] : POS[from]);
    const c = cur, n = nb, target = commit ? nbName : from;
    settleT = setTimeout(() => {
      settleT = 0;
      [c, n].forEach(el => { if (el) { el.style.transition = 'none'; el.style.transform = ''; } });
      if (n) n.classList.remove('peek');
      if (target !== tab) showTab(target);
      phone.classList.remove('swiping');
      requestAnimationFrame(() => { [c, n].forEach(el => { if (el) el.style.transition = ''; }); });
      phase = 'idle'; swipeLock = false; nb = null; nbName = null;
    }, dur + 20);
  }

  phone.addEventListener('touchstart', e => { const t = e.touches[0]; gStart(t.clientX, t.clientY, e.target); }, {passive:true, capture:true});
  phone.addEventListener('touchmove', e => { const t = e.touches[0]; gMove(t.clientX, t.clientY); }, {passive:true, capture:true});
  phone.addEventListener('touchend', gEnd, {capture:true});
  phone.addEventListener('touchcancel', gEnd, {capture:true});

  phone.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') gStart(e.clientX, e.clientY, e.target); }, true);
  document.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') gMove(e.clientX, e.clientY); });
  document.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') gEnd(); });
})();

document.addEventListener('focusout', () => { setTimeout(() => { $('phone').scrollTop = 0; $('phone').scrollLeft = 0; const w = $('welcome'); if (w) { w.scrollTop = 0; w.scrollLeft = 0; } }, 50); });
load(); const restoring = nativeRestore(); applyTheme(state.theme); syncIcon(); greeting(); refreshAll(); renderStack(); showTab('home');
restoring.then(reloading => { if (!reloading) { smsInit(); syncReminders(); } });   // never apply SMS to a state that is about to be replaced
const SPLASH_HOLD = 2700, SPLASH_WIPE = 1300;
$('phone').classList.add('intro');
$('home').classList.add('pre');
const sysBars = st => { try { const sb = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SystemBars; if (sb && sb.setStyle) sb.setStyle({style: st}); } catch(e){} };
sysBars('DARK');
setTimeout(() => sysBars(barStyle()), 1900);
setTimeout(() => sysBars(barStyle()), SPLASH_HOLD);
setTimeout(() => $('splash').classList.add('wipe'), SPLASH_HOLD);
setTimeout(() => { const s = $('splash'); if (s) s.remove(); }, SPLASH_HOLD + SPLASH_WIPE + 250);
if (state.name && location.hash !== '#welcome') {
  applyName(state.name);
  $('home').classList.add('ret');
  setTimeout(() => $('home').classList.remove('pre'), SPLASH_HOLD + 450);
  setTimeout(() => {
    const nav = document.querySelector('.nav');
    nav.style.transition = 'opacity 1s ease';
    $('phone').classList.remove('intro');
    setTimeout(() => { nav.style.transition = ''; }, 1300);
  }, SPLASH_HOLD + 1000);
} else {
  startWelcome(SPLASH_HOLD + 250);
}
