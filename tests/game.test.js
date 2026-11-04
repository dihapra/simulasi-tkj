import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshState, transition, ORDER, restoreState, powerDiagnosis, missionState, scoreResult } from '../src/game.js';

const act = (s, type, rest = {}) => transition(s, { type, ...rest });
function assemblyStart() {
  let s = freshState();
  for (const type of ['START', 'COLLECT_ALL', 'CARRY', 'ASSEMBLE']) s = act(s, type).state;
  return s;
}
function assembled() {
  let s = assemblyStart();
  for (const id of ORDER) s = act(s, 'INSTALL', { id }).state;
  return act(s, 'POWER_TEST').state;
}
test('Incomplete inventory cannot advance; collection does not duplicate an item', () => {
  let s = act(freshState(), 'START').state;
  s = act(s, 'COLLECT', { id: 'ram' }).state;
  s = act(s, 'COLLECT', { id: 'ram' }).state;
  assert.deepEqual(s.inventory, ['ram']);
  const r = act(s, 'CARRY'); assert.equal(r.ok, false); assert.equal(r.state.stage, 'collect');
});
test('Wrong component is rejected without installing or mutating the source state', () => {
  const s = assemblyStart(), r = act(s, 'INSTALL', { id: 'ram' });
  assert.equal(r.ok, false); assert.match(r.message, /motherboard/);
  assert.deepEqual(r.state.installed, ['case']); assert.equal(s.mistakes, 0);
});
test('Premature power test provides a repairable diagnosis', () => {
  let s = assemblyStart();
  s = act(s, 'INSTALL', { id: 'motherboard' }).state;
  const r = act(s, 'POWER_TEST'); assert.equal(r.ok, false); assert.match(r.message, /ATX/);
  assert.equal(r.state.stage, 'assemble'); assert.deepEqual(r.state.installed, ['case', 'motherboard']);
});
test('Missing RAM and missing drive get distinct educational diagnostics', () => {
  const s = { ...assemblyStart(), installed: ['case', 'motherboard', 'psu', 'power_atx', 'power_cpu', 'cpu', 'cooler'] };
  assert.match(powerDiagnosis(s), /RAM/); s.installed.push('ram'); assert.match(powerDiagnosis(s), /SSD/);
});
test('No connection before deployment; uplink port and wrong PC cannot pass', () => {
  assert.equal(act(assembled(), 'CONNECT', { target: 'PC-01' }).ok, false);
  let s = act(assembled(), 'DEPLOY', { station: 'PC-01' }).state;
  assert.equal(act(s, 'SELECT_PORT', { port: 8 }).ok, false);
  assert.equal(act(s, 'CONNECT', { target: 'PC-01' }).ok, false);
  s = act(s, 'SELECT_PORT', { port: 1 }).state;
  assert.equal(act(s, 'CONNECT', { target: 'PC-02' }).ok, false);
});
test('One-PC tutorial completes only through valid assembly, placement, link and test', () => {
  let s = assembled();
  for (const a of [{ type: 'DEPLOY', station: 'PC-01' }, { type: 'SELECT_PORT', port: 1 }, { type: 'CONNECT', target: 'PC-01' }, { type: 'NETWORK_TEST' }]) {
    const r = transition(s, a); assert.equal(r.ok, true, r.message); s = r.state;
    assert.deepEqual(restoreState(JSON.stringify(s)), s);
  }
  assert.equal(s.stage, 'complete'); assert.equal(s.tested, true);
});
test('Corrupt saves, invalid order, and impossible completion reset safely', () => {
  assert.deepEqual(restoreState('invalid-json'), freshState());
  assert.deepEqual(restoreState(JSON.stringify({ ...freshState(), stage: 'complete' })), freshState());
  const s = assemblyStart(); s.installed.push('ram');
  assert.deepEqual(restoreState(JSON.stringify(s)), freshState());
});

test('Independent practice permits choosing and removing parts and survives reload', () => {
  let s = missionState('independent', 1000);
  for (const type of ['START', 'COLLECT_ALL', 'CARRY', 'ASSEMBLE']) s = act(s, type).state;
  s = act(s, 'INSTALL', { id: 'ram' }).state;
  assert.ok(s.installed.includes('ram'));
  assert.deepEqual(restoreState(JSON.stringify(s)), s);
  s = act(s, 'REMOVE', { id: 'ram' }).state;
  assert.ok(!s.installed.includes('ram'));
});

test('Power repair mission requires diagnosing and fixing the missing cable', () => {
  let s = missionState('repair-power', 1000);
  assert.equal(act(s, 'POWER_TEST').ok, false);
  s = act(s, 'INSTALL', { id: 'power_cpu' }).state;
  s = act(s, 'POWER_TEST').state;
  assert.equal(s.stage, 'complete');
  assert.deepEqual(restoreState(JSON.stringify(s)), s);
});

test('Network repair requires a valid cable connection and result rewards fewer errors and hints', () => {
  let s = missionState('repair-network', 1000);
  assert.equal(act(s, 'NETWORK_TEST').ok, false);
  s = act(s, 'SELECT_PORT', { port: 2 }).state;
  s = act(s, 'CONNECT', { target: 'PC-01' }).state;
  s = act(s, 'NETWORK_TEST', { now: 61000 }).state;
  assert.equal(s.stage, 'complete');
  assert.deepEqual(restoreState(JSON.stringify(s)), s);
  assert.ok(scoreResult({ mistakes: 0, hints: 0 }) > scoreResult({ mistakes: 1, hints: 1 }));
});
