import { PHASES, SETTLE, RED_FLAGS } from './data.js';

export const iso = (dt = new Date()) =>
  `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const monday = (s) => addDays(s, -((parse(s).getDay() + 6) % 7));

/** 'strength' | 'light' | 'rest'. The first phase is the same short session every day. */
export function dayType(phase, date) {
  if (phase === 0) return 'strength';
  const day = parse(date).getDay();
  if (day === 0) return 'rest';
  return day % 2 ? 'strength' : 'light';
}

/** Pre-session check -> how much to do today. */
export function decide({ pain, swelling, since, flags = [] }) {
  if (flags.length) return 'stop';
  if (pain >= 6 || swelling === 'more') return 'settle';
  if (pain >= 4 || since === 'worse') return 'light';
  return 'full';
}

export function flagLevel(flags) {
  const levels = RED_FLAGS.filter((f) => flags.includes(f.id)).map((f) => f.level);
  return ['emergency', 'urgent', 'soon'].find((l) => levels.includes(l)) || null;
}

export function buildSession(phase, type, mode) {
  if (mode === 'stop') return [];
  if (mode === 'settle') return SETTLE.map((x) => ({ ...x }));
  const list = PHASES[phase][type] || PHASES[phase].strength;
  return list.map((x) => ({ ...x, s: mode === 'light' ? Math.max(1, x.s - 1) : x.s }));
}

export function minutes(list) {
  const secs = list.reduce((sum, x) => {
    const sides = x.note?.includes('each side') ? 2 : 1;
    const work = x.m ? x.m * 60 : x.t ? x.t : x.r * 5 * sides;
    return sum + x.s * work + (x.s - 1) * (x.m ? 0 : x.rest) + 20;
  }, 0);
  return Math.max(5, Math.round(secs / 300) * 5);
}

/** What still has to be true before the next phase. */
export function gate(state, today) {
  const p = PHASES[state.phase];
  const inPhase = state.sessions.filter((s) => s.phase === state.phase && s.date >= state.phaseStart);
  const days = daysBetween(state.phaseStart, today);
  const last = inPhase.slice(-3);
  const calm = last.length === 3 && last.every((s) => s.painAfter <= 3 && s.mode === 'full');
  const auto = [
    { label: `At least ${p.minDays / 7} weeks in this phase`, ok: days >= p.minDays, detail: days >= p.minDays ? '' : `Day ${days + 1} of ${p.minDays}` },
    { label: `${p.minSessions} sessions completed`, ok: inPhase.length >= p.minSessions, detail: `${Math.min(inPhase.length, p.minSessions)} of ${p.minSessions}` },
    { label: 'Last 3 sessions were full sessions with pain of 3 or less', ok: calm, detail: '' },
  ];
  const manual = p.criteria.map((label, i) => ({ label, ok: !!state.ticks[`${state.phase}:${i}`], i }));
  return { auto, manual, ready: [...auto, ...manual].every((c) => c.ok) };
}

/** Basic shape check so that a bad backup file cannot break the app. */
export function validBackup(x) {
  const date = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  return !!(x && x.v === 1 && x.profile && typeof x.profile.name === 'string' && ['right', 'left'].includes(x.profile.knee)
    && Array.isArray(x.profile.findings) && Number.isInteger(x.phase) && x.phase >= 0 && x.phase < PHASES.length
    && date(x.phaseStart) && x.ticks && typeof x.ticks === 'object'
    && Array.isArray(x.sessions) && x.sessions.every((s) => date(s.date) && num(s.painBefore) && num(s.painAfter) && num(s.phase) && num(s.done) && num(s.total))
    && Array.isArray(x.tests) && x.tests.every((t) => date(t.date) && num(t.value) && typeof t.id === 'string'));
}
