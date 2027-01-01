import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, PHASES, SETTLE } from '../js/data.js';
import { DEMOS, solve } from '../js/demo.js';
import * as L from '../js/logic.js';

const ok = { pain: 1, swelling: 'none', since: 'same', flags: [] };

test('daily check scales the session', () => {
  assert.equal(L.decide(ok), 'full');
  assert.equal(L.decide({ ...ok, pain: 4 }), 'light');
  assert.equal(L.decide({ ...ok, since: 'worse' }), 'light');
  assert.equal(L.decide({ ...ok, pain: 6 }), 'settle');
  assert.equal(L.decide({ ...ok, swelling: 'more' }), 'settle');
  assert.equal(L.decide({ ...ok, flags: ['giving'] }), 'stop');
  assert.equal(L.flagLevel(['giving', 'chest']), 'emergency');
  assert.deepEqual(L.buildSession(2, 'strength', 'stop'), []);
});

test('lighter sessions drop a set but never reach zero', () => {
  L.buildSession(1, 'light', 'light').forEach((x) => assert.ok(x.s >= 1));
  assert.equal(L.buildSession(1, 'strength', 'light')[0].s, PHASES[1].strength[0].s - 1);
});

test('weekly schedule', () => {
  assert.equal(L.dayType(0, '2027-01-03'), 'strength'); // Sunday, phase 1 is daily
  assert.equal(L.dayType(1, '2027-01-03'), 'rest');
  assert.equal(L.dayType(1, '2027-01-04'), 'strength');
  assert.equal(L.dayType(1, '2027-01-05'), 'light');
  assert.equal(L.monday('2027-01-03'), '2026-12-28');
  assert.equal(L.daysBetween('2027-03-27', '2027-03-29'), 2); // across a clock change
});

test('phase gate needs time, sessions, calm pain and self-checks', () => {
  const sessions = Array.from({ length: 10 }, (_, i) => ({ phase: 0, date: L.addDays('2027-01-01', i), painAfter: 2, mode: 'full' }));
  const s = { phase: 0, phaseStart: '2027-01-01', sessions, ticks: { '0:0': 1, '0:1': 1, '0:2': 1, '0:3': 1 } };
  assert.equal(L.gate(s, '2027-01-15').ready, true);
  assert.equal(L.gate(s, '2027-01-10').ready, false);
  assert.equal(L.gate({ ...s, ticks: {} }, '2027-01-15').ready, false);
  sessions[9].painAfter = 5;
  assert.equal(L.gate(s, '2027-01-15').ready, false);
});

test('every prescribed exercise exists and has an animation', () => {
  const ids = new Set([...PHASES.flatMap((p) => [...p.strength, ...(p.light || [])]), ...SETTLE].map((x) => x.id));
  ids.forEach((id) => { assert.ok(EXERCISES[id], id); assert.ok(DEMOS[id], id); });
  assert.deepEqual(Object.keys(EXERCISES).filter((id) => !ids.has(id)), []);
});

test('animated knees stay within anatomical and prescribed limits', () => {
  const max = { minisquat: 62, splitsquat: 72, stepdown: 70, hamcurl: 90, slr: 3 };
  for (const [id, demo] of Object.entries(DEMOS)) {
    for (const pose of Object.values(demo.poses)) {
      const j = solve(pose);
      for (const leg of [j.N, j.F]) if (leg.flex != null) assert.ok(leg.flex >= -1 && leg.flex <= 135, `${id} ${leg.flex}`);
      if (max[id]) assert.ok(j.N.flex <= max[id], `${id} ${j.N.flex}`);
    }
  }
});

test('backup validation', () => {
  const good = { v: 1, profile: { name: 'A', knee: 'right', findings: [] }, phase: 0, phaseStart: '2027-01-01', ticks: {}, sessions: [], tests: [] };
  assert.equal(L.validBackup(good), true);
  assert.equal(L.validBackup({ ...good, phase: 9 }), false);
  assert.equal(L.validBackup({ ...good, sessions: [{ date: '<img>' }] }), false);
  assert.equal(L.validBackup(null), false);
});
