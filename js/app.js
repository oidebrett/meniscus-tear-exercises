import { EXERCISES, PHASES, FINDINGS, RED_FLAGS, TESTS, SOURCES } from './data.js';
import * as L from './logic.js';
import { mount } from './demo.js';
import { lineChart, wire } from './chart.js';

const KEY = 'knee-rehab';
const app = document.getElementById('app'), tabs = document.getElementById('tabs'), toastEl = document.getElementById('toast');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const today = () => L.iso();
const nice = (s, o = { weekday: 'long', day: 'numeric', month: 'long' }) => L.parse(s).toLocaleDateString(undefined, o);

let state = null;
try { const raw = JSON.parse(localStorage.getItem(KEY)); if (L.validBackup(raw)) state = raw; } catch { /* start fresh */ }
let tab = 'today', view = null, timer = null, lock = null;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { toast('Could not save. Is this a private window?'); return false; }
}
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => toastEl.classList.remove('on'), 3200); }

const mirror = () => state?.profile.knee === 'left';
const painField = (name, label, v = 0) => `<fieldset><label class="lab" for="${name}">${label}</label><div class="pain"><input type="range" id="${name}" name="${name}" min="0" max="10" value="${v}"><output>${v}</output></div><div class="row"><small>0, no pain</small><small>10, worst possible</small></div></fieldset>`;
const radios = (name, opts, sel, h = true) => `<div class="opts ${h ? 'h' : ''}">${opts.map(([v, l]) => `<label class="opt"><input type="radio" name="${name}" value="${v}" ${v === sel ? 'checked' : ''} required>${l}</label>`).join('')}</div>`;
const checks = (name, opts, sel = []) => `<div class="opts">${opts.map(([v, l]) => `<label class="opt"><input type="checkbox" name="${name}" value="${v}" ${sel.includes(v) ? 'checked' : ''}>${l}</label>`).join('')}</div>`;
const dose = (x) => (x.m ? `${x.m} min` : x.t ? `${x.s} × ${x.t} s` : `${x.s} × ${x.r}`);
const back = (label = 'Back') => `<button class="link" data-act="close">← ${label}</button>`;
const exList = (list) => `<ul class="list">${list.map((x) => `<li><button class="ex" data-act="exercise" data-id="${x.id}"><span class="thumb" data-still="${x.id}"></span><span><b>${EXERCISES[x.id].name}</b><small>${dose(x)}${x.note ? `, ${x.note}` : ''}</small></span></button></li>`).join('')}</ul>`;

// ---------- screens ----------
function profileForm(p = {}) {
  return `<fieldset><label class="lab" for="name">First name</label><input class="text" id="name" name="name" autocomplete="given-name" maxlength="40" value="${esc(p.name)}"></fieldset>
  <fieldset><legend>Which knee is injured?</legend>${radios('knee', [['left', 'Left'], ['right', 'Right']], p.knee)}</fieldset>
  <fieldset><legend>What did your MRI show?</legend>${checks('findings', Object.entries(FINDINGS).map(([k, f]) => [k, f.label]), p.findings)}</fieldset>`;
}

const welcome = () => `<h1>Your knee rehab programme</h1>
  <p>A 12-week plan for a stable medial meniscus tear with a mild ligament sprain. Four phases, a daily check-in and a demonstration of every exercise.</p>
  <form data-form="setup">${profileForm()}
  <fieldset><legend>Do any of these apply today?</legend>${checks('flags', RED_FLAGS.map((f) => [f.id, f.label]))}</fieldset>
  <div class="note"><p>This plan follows common physiotherapy principles, but no physiotherapist has examined you or approved it. Show it to yours before you start. Your details stay on this device.</p></div>
  <button class="btn">Create my programme</button></form>
  <p style="text-align:center"><label class="link">Restore from a backup<input type="file" accept="application/json,.json" data-import hidden></label></p>`;

function flagAdvice(flags) {
  const level = L.flagLevel(flags);
  const text = {
    emergency: ['Call emergency services now', 'Chest pain or breathlessness needs emergency help. Call 999 or 112, or your local emergency number.'],
    urgent: ['Don’t exercise. Get medical help today', 'This needs checking the same day. Contact your GP, an out-of-hours service or a hospital emergency department. Call emergency services if you also get chest pain or breathlessness.'],
    soon: ['Don’t exercise today', 'A knee that keeps giving way should be examined before you load it. Contact your clinic or physiotherapist in the next day or two.'],
  }[level];
  return `<h1>${text[0]}</h1><div class="note bad"><b>You ticked:</b><ul>${RED_FLAGS.filter((f) => flags.includes(f.id)).map((f) => `<li>${f.label}</li>`).join('')}</ul></div><p>${text[1]}</p><button class="btn alt" data-act="close">Close</button>`;
}

function weekStrip() {
  const start = L.monday(today());
  return `<div class="week">${[...'MTWTFSS'].map((c, i) => {
    const day = L.addDays(start, i), done = state.sessions.some((s) => s.date === day), rest = L.dayType(state.phase, day) === 'rest';
    return `<div class="${done ? 'done' : ''} ${rest ? 'rest' : ''} ${day === today() ? 'now' : ''}">${c}<span aria-label="${nice(day)}${done ? ', done' : rest ? ', rest day' : ''}">${done ? '✓' : L.parse(day).getDate()}</span></div>`;
  }).join('')}</div>`;
}

function todayScreen() {
  const p = PHASES[state.phase], t = today();
  const doneToday = state.sessions.find((s) => s.date === t);
  const planned = L.dayType(state.phase, t), type = state.swap?.date === t ? state.swap.type : planned;
  const hour = new Date().getHours(), hi = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const week = Math.floor(L.daysBetween(state.start, t) / 7) + 1;
  let body;
  if (state.draft?.date === t) {
    const left = state.draft.items.filter((x) => x.done < x.s && !x.skip).length;
    body = `<div class="card"><h2 style="margin-top:0">Session in progress</h2><p>${left ? `${left} exercise${left > 1 ? 's' : ''} left.` : 'All exercises done. Save how it went.'}</p><button class="btn" data-act="resume">Continue</button><button class="link" data-act="discard">Discard this session</button></div>`;
  } else if (doneToday) {
    const high = doneToday.painAfter >= 6;
    body = `<div class="note ${high ? 'warn' : 'good'}"><b>Done for today</b><p>${high ? 'Your pain was high afterwards. Rest the knee, raise the leg and use a wrapped cold pack for up to 15 minutes. Tomorrow’s check-in will adjust the plan.' : 'Your knee adapts while it rests. Some ache is fine, as long as it settles by tomorrow morning.'}</p></div>`;
  } else if (type === 'rest') {
    body = `<div class="card"><h2 style="margin-top:0">Rest day</h2><p>A comfortable walk on flat ground is fine. Your next strength session is tomorrow.</p><button class="btn alt" data-act="swap" data-type="light">Do a light session instead</button></div>`;
  } else {
    const list = L.buildSession(state.phase, type, 'full');
    const title = state.phase === 0 ? 'Daily session' : type === 'strength' ? 'Strength session' : 'Light movement session';
    body = `<div class="card"><div class="row"><h2 style="margin:0">${title}</h2><span class="mute">About ${L.minutes(list)} min</span></div><button class="btn" data-act="check" data-type="${type}" style="margin:12px 0 8px">Start session</button>${exList(list)}
      ${state.phase ? `<button class="link" data-act="swap" data-type="${type === 'strength' ? 'light' : 'strength'}">Swap to a ${type === 'strength' ? 'light' : 'strength'} session</button>` : ''}</div>
      ${state.phase && type === 'strength' ? '<p class="mute">Leave a day between strength sessions.</p>' : ''}`;
  }
  const g = L.gate(state, t);
  return `<p class="mute" style="margin:0">${nice(t)}</p><h1>${hi}${state.profile.name ? `, ${esc(state.profile.name)}` : ''}</h1>
    <p>Week ${week}. Phase ${state.phase + 1}: ${p.name}.</p>${weekStrip()}
    ${g.ready && state.phase < 3 ? '<div class="note good"><b>You’re ready to move on</b><p>You have met every goal for this phase.</p><button class="btn" data-act="tab" data-tab="plan">Review next phase</button></div>' : ''}${body}`;
}

function planScreen() {
  const g = L.gate(state, today());
  return `<h1>Your plan</h1><p>You move on when your knee is ready, so the weeks are a guide.</p>${PHASES.map((p, i) => {
    const now = i === state.phase, cls = now ? 'now' : i < state.phase ? 'past' : '';
    return `<section class="card ph ${cls}"><div class="num" aria-hidden="true">${i < state.phase ? '✓' : i + 1}</div><div><h3>${p.name} <small>${p.weeks}</small></h3><p>${p.goal}</p>
    ${now ? `<h3>Goals before you move on</h3><ul class="chk">${g.auto.map((c) => `<li class="${c.ok ? 'ok' : ''}"><span>${c.label}${c.detail ? `<br><small>${c.detail}</small>` : ''}</span></li>`).join('')}</ul>
      <div class="opts" style="margin-bottom:14px">${g.manual.map((c) => `<label class="opt"><input type="checkbox" data-tick="${c.i}" ${c.ok ? 'checked' : ''}>${c.label}</label>`).join('')}</div>
      ${i < 3 ? `<button class="btn" data-act="advance" ${g.ready ? '' : 'disabled'}>Move to ${PHASES[i + 1].name}</button>` : g.ready ? '<div class="note good"><b>Programme complete</b><p>Keep two strength sessions a week to hold your gains. See a physiotherapist before you go back to running or sport.</p></div>' : ''}
      ${i > 0 ? '<button class="link" data-act="stepback">Go back a phase</button>' : ''}` : ''}
    <details><summary>${state.phase === i ? 'Exercises and rules' : 'See exercises'}</summary><p>${p.rule}</p>${p.light ? '<h3>Strength days</h3>' : ''}${exList(p.strength)}${p.light ? `<h3 style="margin-top:14px">Light days</h3>${exList(p.light)}` : ''}</details></div></section>`;
  }).join('')}`;
}

function progressScreen() {
  const s = state.sessions, wk = L.monday(today());
  const week = s.filter((x) => x.date >= wk).length, target = state.phase === 0 ? 7 : 6;
  const recent = s.slice(-5), avg = recent.length ? (recent.reduce((a, x) => a + x.painAfter, 0) / recent.length).toFixed(1).replace('.0', '') : '–';
  return `<h1>Your progress</h1>
  <div class="stats"><div><b>${s.length}</b>sessions in total</div><div><b>${week}/${target}</b>this week</div><div><b>${avg}</b>average pain, last 5</div></div>
  <section class="card"><h3>Pain after each session</h3>${s.length ? lineChart({ points: s.slice(-30).map((x) => ({ date: x.date, value: x.painAfter })), max: 10, unit: '/ 10', guide: { value: 3, label: 'Aim for 3 or less' }, label: 'Pain after session' }) : '<p class="mute">Your chart starts after your first session.</p>'}</section>
  <h2>Knee tests</h2><p>Repeat these every two weeks, before exercising.</p>
  ${Object.entries(TESTS).map(([id, t]) => {
    const pts = state.tests.filter((x) => x.id === id);
    const first = pts[0]?.value, last = pts.at(-1)?.value, diff = pts.length > 1 ? last - first : 0;
    const better = t.better === 'up' ? diff > 0 : diff < 0;
    return `<section class="card"><div class="row"><h3>${t.name}</h3>${diff ? `<b style="color:var(--${better ? 'good' : 'warn'})">${better ? 'Better' : 'Worse'} by ${Math.abs(diff)} ${t.unit}</b>` : ''}</div>
    ${pts.length ? lineChart({ points: pts, max: id === 'rating' ? 100 : Math.max(10, Math.ceil(Math.max(...pts.map((p) => p.value)) / 10) * 10), unit: t.unit, label: t.name }) : ''}
    <p><small>${t.how}</small></p><form data-form="test" data-id="${id}" class="row"><input class="text" name="value" type="number" inputmode="numeric" min="0" max="${t.max}" step="1" required aria-label="${t.name} in ${t.unit}" placeholder="${t.unit}"><button class="btn alt" style="width:auto">Save</button></form></section>`;
  }).join('')}
  ${s.length ? `<h2>Session diary</h2><section class="card"><ul class="list">${s.slice(-20).reverse().map((x) => `<li style="padding:12px 0"><b>${nice(x.date, { weekday: 'short', day: 'numeric', month: 'short' })}</b><br><small>${esc(PHASES[x.phase]?.name)}, ${x.done} of ${x.total} sets. Pain ${x.painBefore} before, ${x.painAfter} after.${x.mode !== 'full' ? ' Easier day.' : ''}${x.note ? `<br>“${esc(x.note)}”` : ''}</small></li>`).join('')}</ul></section>` : ''}
  <h2>For your physiotherapist</h2><button class="btn" data-act="report">Share a progress summary</button>`;
}

function kneeScreen() {
  const f = state.profile.findings;
  return `<h1>Your ${esc(state.profile.knee)} knee</h1>
  ${f.length ? `<section class="card"><h3>What your scan means</h3>${f.filter((k) => FINDINGS[k]).map((k) => `<details><summary>${FINDINGS[k].label}</summary><p>${FINDINGS[k].plain}</p><p>${FINDINGS[k].plan}</p></details>`).join('')}</section>` : ''}
  <h2>How much pain is OK?</h2>
  <div class="note good"><b>0 to 3: carry on</b><p>Mild discomfort is fine, as long as it settles by the next morning.</p></div>
  <div class="note warn"><b>4 to 5: ease off</b><p>Do fewer sets, use a smaller range or remove the band.</p></div>
  <div class="note bad"><b>6 or more, or any sharp catch: stop</b><p>Leave that exercise out today. If swelling or pain is up the next day, the app gives you an easier session.</p></div>
  <h2>Protect your knee for now</h2>
  <section class="card"><ul><li>Avoid deep squats, kneeling back on your heels and sitting cross-legged.</li><li>Don’t twist on a planted foot. Turn with small steps.</li><li>No running, jumping or pivoting sports until you’ve been tested for it.</li><li>Going upstairs, lead with the good leg. Going down, lead with the sore one.</li><li>For swelling, raise the leg and use a wrapped cold pack for 10 to 15 minutes.</li></ul></section>
  <h2>When to get help</h2>
  <div class="note bad"><b>Stop exercising and get checked the same day if:</b><ul>${RED_FLAGS.filter((x) => x.level === 'urgent').map((x) => `<li>${x.label}</li>`).join('')}</ul><p>For chest pain or breathlessness, call emergency services.</p></div>
  <p>Contact your clinic if the knee keeps giving way, or if you’re no better after 6 weeks.</p>
  <h2>About this plan</h2>
  <section class="card"><p>This plan follows common physiotherapy principles for stable tears: early quadriceps work, gradual loading, hip strength and balance. No physiotherapist has examined you or approved it, so follow yours if their advice differs.</p>
  <details><summary>Further reading</summary><ul>${SOURCES.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a></li>`).join('')}</ul></details></section>
  <h2>Your data</h2><section class="card"><p>Everything is stored only in this browser. Save a backup now and then, because clearing browser data deletes it.</p><button class="btn alt" data-act="export">Save a backup</button><label class="btn alt" style="margin-top:10px;cursor:pointer">Restore a backup<input type="file" accept="application/json,.json" data-import hidden></label>
  <button class="link" data-act="edit">Edit my details</button><br><button class="link" data-act="reset" style="color:var(--bad)">Delete everything and start again</button></section>`;
}

const demoBox = (id) => `<div class="stage" data-demo="${id}"></div>`;
function guide(id, open) {
  const e = EXERCISES[id];
  return `<details class="card" ${open ? 'open' : ''}><summary>How to do it</summary><ol>${e.steps.map((s) => `<li>${s}</li>`).join('')}</ol><p><b>You should feel:</b> ${e.feel}</p><p><b>Avoid:</b> ${e.avoid}</p><p><small>You need: ${e.kit}</small></p></details>
  ${e.yt ? `<section class="card" data-video="${id}"><h3>Watch a real demonstration</h3><p><small>${e.by}. Repetitions may differ, so follow the dose in this app.</small></p><button class="btn alt" data-act="video" data-id="${id}">▶ Play video</button><a class="link" style="display:inline-block" href="https://www.youtube.com/watch?v=${e.yt}" target="_blank" rel="noopener">Open in YouTube</a></section>` : ''}`;
}
const exerciseView = (id) => `${back()}<h1>${EXERCISES[id].name}</h1><p>${EXERCISES[id].why}</p>${demoBox(id)}${guide(id, true)}`;

const checkView = () => `${back()}<h1>How is your knee today?</h1><p>Your answers set the right amount for today.</p><form data-form="check">
  ${painField('pain', 'Pain right now')}
  <fieldset><legend>Swelling compared with yesterday</legend>${radios('swelling', [['none', 'None'], ['same', 'Same or less'], ['more', 'More']])}</fieldset>
  ${state.sessions.length ? `<fieldset><legend>The morning after your last session</legend>${radios('since', [['better', 'Better'], ['same', 'Same'], ['worse', 'Worse']])}</fieldset>` : ''}
  <fieldset><legend>Any of these? Leave blank if not.</legend>${checks('flags', RED_FLAGS.map((f) => [f.id, f.label]))}</fieldset>
  <button class="btn">Set today’s session</button></form>`;

const MODES = {
  full: ['good', 'Full session', 'Your knee is calm enough for the full plan.'],
  light: ['warn', 'Easier session', 'Each exercise has one set fewer today. Stay in a comfortable range.'],
  settle: ['bad', 'Settle-down session', 'Your knee is irritated. Today is gentle movement only, with no standing load. If it is like this for 3 days, contact your physiotherapist.'],
};
const readyView = () => { const [c, t, x] = MODES[state.draft.mode]; return `${back()}<h1>Today’s session</h1><div class="note ${c}"><b>${t}</b><p>${x}</p></div><div class="card">${exList(state.draft.items)}</div><button class="btn" data-act="resume">Begin</button>`; };

function sessionView() {
  const { items, i } = state.draft, x = items[i], e = EXERCISES[x.id], finished = x.done >= x.s;
  let dock;
  if (timer) dock = `<p class="mute" style="text-align:center;margin:0">${timer.kind === 'rest' ? 'Rest' : 'Hold'}</p><div class="timer" id="clock" role="timer"></div><button class="btn alt" data-act="${timer.kind === 'rest' ? 'skiprest' : 'stophold'}">${timer.kind === 'rest' ? 'Skip rest' : 'Stop early'}</button>`;
  else if (finished || x.skip) dock = `<button class="btn" data-act="next">${i === items.length - 1 ? 'Finish session' : `Next: ${EXERCISES[items[i + 1].id].name}`}</button>`;
  else if (x.t || x.m) dock = `<button class="btn" data-act="hold">${x.m ? `Start ${x.m} minutes` : `Start ${x.t} seconds, set ${x.done + 1}`}</button>${x.m ? '<button class="btn alt" data-act="set">Mark as done</button>' : ''}`;
  else dock = `<button class="btn" data-act="set">Set ${x.done + 1} of ${x.s} done</button>`;
  return `<div class="row"><button class="link" data-act="close">← Save and exit</button><span class="mute">${i + 1} of ${items.length}</span></div><div class="bar"><i style="width:${((i + (finished ? 1 : 0)) / items.length) * 100}%"></i></div>
  <h1>${e.name}</h1><div data-keep></div>
  <div class="dose"><div><b>${dose(x)}</b><small>${x.m ? 'easy pace' : x.t ? 'sets × seconds' : 'sets × reps'}</small></div>${x.note ? `<div><b>${x.note}</b></div>` : ''}</div>
  ${x.s > 1 ? `<div class="sets" role="img" aria-label="${x.done} of ${x.s} sets done">${Array.from({ length: x.s }, (_, k) => `<i class="${k < x.done ? 'on' : ''}"></i>`).join('')}</div>` : ''}
  ${guide(x.id, false)}
  <div class="row">${i ? '<button class="link" data-act="prev">Previous</button>' : '<span></span>'}${finished || x.skip ? '' : '<button class="link" data-act="skip">Skip, it hurts</button>'}</div>
  <div class="dock">${dock}</div>`;
}

const finishView = () => `<h1>How did that go?</h1><form data-form="finish">${painField('pain', 'Pain now', state.draft.check.pain)}
  <fieldset><legend>How hard was it?</legend>${radios('effort', [['easy', 'Easy'], ['right', 'About right'], ['hard', 'Too hard']])}</fieldset>
  <fieldset><label class="lab" for="note">Notes (optional)</label><textarea class="text" id="note" name="note" rows="3" maxlength="500"></textarea></fieldset><button class="btn">Save session</button></form><button class="link" data-act="resume">Back to the exercises</button>`;

const editView = () => `${back()}<h1>Your details</h1><form data-form="edit">${profileForm(state.profile)}<button class="btn">Save</button></form>`;

function reportText() {
  const s = state.sessions, p = state.profile, last = (id) => state.tests.filter((t) => t.id === id);
  return [`Knee rehab summary, ${nice(today())}`, p.name && `Name: ${p.name}`, `Knee: ${p.knee}`, p.findings.length && `MRI: ${p.findings.map((k) => FINDINGS[k]?.label).filter(Boolean).join('; ')}`,
    `Started: ${nice(state.start)}`, `Phase: ${state.phase + 1} of 4, ${PHASES[state.phase].name} (since ${nice(state.phaseStart)})`, `Sessions: ${s.length}`, '',
    'Tests (first to latest):', ...Object.entries(TESTS).map(([id, t]) => { const r = last(id); return `- ${t.name}: ${r.length ? `${r[0].value} to ${r.at(-1).value} ${t.unit}` : 'not tested'}`; }), '',
    'Last 10 sessions (pain before / after, sets done):', ...s.slice(-10).map((x) => `- ${x.date}: ${x.painBefore} / ${x.painAfter}, ${x.done} of ${x.total}${x.mode !== 'full' ? ', easier day' : ''}${x.skipped?.length ? `, skipped: ${x.skipped.map((id) => EXERCISES[id]?.name).join(', ')}` : ''}${x.note ? `, "${x.note}"` : ''}`),
  ].filter((x) => x !== false && x !== 0 && x != null && x !== '' || x === '').join('\n');
}
const reportView = () => `${back()}<h1>Progress summary</h1><textarea class="text" rows="18" readonly aria-label="Summary">${esc(reportText())}</textarea><div style="height:12px"></div><button class="btn" data-act="sendreport">Share or copy</button>`;

// ---------- render ----------
const ICONS = { today: 'M4 11l8-7 8 7v9H4zM9 20v-6h6v6', plan: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', progress: 'M4 20V4M4 20h16M8 15l4-5 3 3 5-7', knee: 'M8 3l7 8-5 10h5M15 11h.01' };
let keep = { id: null, el: null };
function render(scroll = true) {
  const views = { exercise: () => exerciseView(view.id), check: checkView, ready: readyView, session: sessionView, finish: finishView, edit: editView, report: reportView, flags: () => flagAdvice(view.flags) };
  const screens = { today: todayScreen, plan: planScreen, progress: progressScreen, knee: kneeScreen };
  app.innerHTML = view ? views[view.name]() : state ? screens[tab]() : welcome();
  // The running demo survives re-renders while the exercise stays the same
  const slot = app.querySelector('[data-keep]');
  if (slot) {
    const id = state.draft.items[state.draft.i].id;
    if (keep.id !== id) { keep = { id, el: document.createElement('div') }; keep.el.className = 'stage'; slot.replaceWith(keep.el); mount(keep.el, id, { mirror: mirror(), name: EXERCISES[id].name }); } else slot.replaceWith(keep.el);
  } else keep = { id: null, el: null };
  app.querySelectorAll('[data-demo]').forEach((el) => mount(el, el.dataset.demo, { mirror: mirror(), name: EXERCISES[el.dataset.demo].name }));
  app.querySelectorAll('[data-still]').forEach((el) => mount(el, el.dataset.still, { mirror: mirror(), still: true, name: EXERCISES[el.dataset.still].name }));
  wire(app);
  tabs.hidden = !state || !!view;
  tabs.innerHTML = Object.entries({ today: 'Today', plan: 'Plan', progress: 'Progress', knee: 'My knee' }).map(([k, l]) => `<button data-act="tab" data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>${l}</button>`).join('');
  if (scroll) { scrollTo(0, 0); app.focus({ preventScroll: true }); }
  paintClock();
}
function open(v) { stopTimer(); if (!view) history.pushState({ v: 1 }, ''); view = v; render(); if (v.name === 'session') wake(); else unwake(); }
function close() { if (view && history.state?.v) history.back(); else { view = null; render(); } }
addEventListener('popstate', () => { stopTimer(); unwake(); view = null; render(); });

// ---------- timers ----------
let audio = null;
function beep() {
  navigator.vibrate?.(200);
  try { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 740; g.gain.setValueAtTime(0.15, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.4); o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.4); } catch { /* no sound */ }
}
function startTimer(kind, secs) {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* no sound */ }
  stopTimer(); timer = { kind, end: Date.now() + secs * 1000 }; timer.h = setInterval(paintClock, 250);
}
function stopTimer() { if (timer) clearInterval(timer.h); timer = null; }
function paintClock() {
  const el = document.getElementById('clock'); if (!timer || !el) return;
  const left = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000));
  const txt = left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : String(left);
  if (el.textContent !== txt) el.textContent = txt;
  if (!left) { const kind = timer.kind; beep(); stopTimer(); if (kind === 'hold') setDone(); else render(false); }
}
async function wake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ } }
function unwake() { lock?.release?.().catch(() => {}); lock = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && view?.name === 'session') wake(); });

function setDone() {
  const x = state.draft.items[state.draft.i]; x.done = Math.min(x.s, x.done + 1); save();
  if (x.done < x.s) startTimer('rest', x.rest);
  render(false);
}

// ---------- actions ----------
const move = (n) => { stopTimer(); state.draft.i += n; save(); render(); };
const actions = {
  tab: (b) => { tab = b.dataset.tab; render(); },
  close, exercise: (b) => open({ name: 'exercise', id: b.dataset.id }),
  check: (b) => open({ name: 'check', type: b.dataset.type }),
  swap: (b) => { state.swap = { date: today(), type: b.dataset.type }; save(); render(false); },
  resume: () => open({ name: 'session' }),
  discard: () => { if (confirm('Discard this session?')) { delete state.draft; save(); render(); } },
  set: () => { stopTimer(); try { audio ??= new AudioContext(); } catch { /* no sound */ } setDone(); },
  hold: () => { const x = state.draft.items[state.draft.i]; startTimer('hold', x.t || x.m * 60); render(false); },
  stophold: () => { stopTimer(); render(false); }, skiprest: () => { stopTimer(); render(false); },
  prev: () => move(-1),
  skip: () => { const d = state.draft; d.items[d.i].skip = true; actions.next(); },
  next: () => { const d = state.draft; if (d.i < d.items.length - 1) move(1); else open({ name: 'finish' }); },
  video: (b) => { const e = EXERCISES[b.dataset.id]; b.outerHTML = `<iframe class="video" src="https://www.youtube-nocookie.com/embed/${e.yt}?autoplay=1&playsinline=1&rel=0" title="${e.name} video" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`; },
  advance: () => { if (!L.gate(state, today()).ready) return; state.phase++; state.phaseStart = today(); delete state.draft; delete state.swap; save(); toast(`Welcome to ${PHASES[state.phase].name}`); tab = 'today'; render(); },
  stepback: () => { if (confirm(`Go back to ${PHASES[state.phase - 1].name}? Your history is kept.`)) { state.phase--; state.phaseStart = today(); for (const k of Object.keys(state.ticks)) if (+k[0] >= state.phase) delete state.ticks[k]; delete state.draft; delete state.swap; save(); render(); } },
  edit: () => open({ name: 'edit' }), report: () => open({ name: 'report' }),
  sendreport: async () => { const text = reportText(); try { if (navigator.share) await navigator.share({ title: 'Knee rehab summary', text }); else { await navigator.clipboard.writeText(text); toast('Copied'); } } catch (e) { if (e.name !== 'AbortError') toast('Could not share. Select the text and copy it.'); } },
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' })); a.download = `knee-rehab-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  reset: () => { if (confirm('Delete your details and all progress? This can’t be undone.')) { localStorage.removeItem(KEY); state = null; tab = 'today'; render(); } },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) actions[b.dataset.act](b); });
document.addEventListener('input', (e) => { if (e.target.type === 'range') e.target.nextElementSibling.value = e.target.value; });
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.dataset.tick) { const k = `${state.phase}:${el.dataset.tick}`; if (el.checked) state.ticks[k] = 1; else delete state.ticks[k]; save(); render(false); app.querySelector(`[data-tick="${el.dataset.tick}"]`)?.focus(); }
  if ('import' in el.dataset && el.files[0]) {
    try { const x = JSON.parse(await el.files[0].text()); if (!L.validBackup(x)) throw 0; if (state && !confirm('Replace everything on this device with the backup?')) return; delete x.draft; x.start = /^\d{4}-\d\d-\d\d$/.test(x.start) ? x.start : x.phaseStart; state = x; save(); render(); toast('Backup restored'); } catch { toast('That file isn’t a knee rehab backup'); }
  }
});
const profileOf = (f) => ({ name: f.get('name').trim(), knee: f.get('knee'), findings: f.getAll('findings') });
const forms = {
  setup: (f) => {
    const flags = f.getAll('flags');
    state = { v: 1, profile: profileOf(f), start: today(), phase: 0, phaseStart: today(), ticks: {}, sessions: [], tests: [] };
    save(); navigator.storage?.persist?.(); if (flags.length) open({ name: 'flags', flags }); else render();
  },
  edit: (f) => { state.profile = profileOf(f); save(); close(); },
  check: (f) => {
    const check = { pain: +f.get('pain'), swelling: f.get('swelling'), since: f.get('since') || 'same', flags: f.getAll('flags') };
    const mode = L.decide(check);
    if (mode === 'stop') return open({ name: 'flags', flags: check.flags });
    state.draft = { date: today(), phase: state.phase, mode, check, i: 0, items: L.buildSession(state.phase, view.type, mode).map((x) => ({ ...x, done: 0 })) };
    save(); open({ name: 'ready' });
  },
  finish: (f) => {
    const d = state.draft, sum = (k) => d.items.reduce((a, x) => a + x[k], 0), done = sum('done');
    if (!done) { delete state.draft; save(); close(); return toast('No sets were done, so nothing was saved'); }
    state.sessions.push({ date: d.date, phase: d.phase, mode: d.mode, painBefore: d.check.pain, painAfter: +f.get('pain'), swelling: d.check.swelling, effort: f.get('effort'), note: f.get('note').trim(), done, total: sum('s'), skipped: d.items.filter((x) => x.skip && !x.done).map((x) => x.id) });
    delete state.draft; save(); tab = 'today'; close(); toast('Session saved');
  },
  test: (f, form) => { const id = form.dataset.id, value = +f.get('value'); state.tests = state.tests.filter((t) => !(t.id === id && t.date === today())); state.tests.push({ id, date: today(), value }); save(); render(false); toast('Result saved'); },
};
document.addEventListener('submit', (e) => { e.preventDefault(); forms[e.target.dataset.form](new FormData(e.target), e.target); });

if (history.state?.v) history.replaceState(null, '');
if (state?.draft && state.draft.date !== today()) { delete state.draft; save(); }
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
