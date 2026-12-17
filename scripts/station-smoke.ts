import { readStationDrafts, loadStationDraft, saveStationDraft } from '../src/ui/stationDraft';
import { STATION_DRAFT_KEY } from '../src/storageKeys';
import assert from 'node:assert/strict';
import {
  STATION_ASSISTS,
  validRoutine,
  type Step,
  PracticeStation,
  autoCommand,
  neutral,
} from '../src/station';
import { initPhysics } from '../src/sim/physicsEngine';
import { initPhysics3d } from '../src/games/biobuzz/sim3d/engine';
import { ScoreHistory } from '../src/scoreHistory';
import { runRecordMatch, simulateReplay } from '../src/sim/replay';
import { worldHash } from '../src/net/checksum';
import { defaultSettings, switchGame } from '../src/settings';
import { BB_STARTER_BOTS } from '../src/games/biobuzz/presets';

const drive = { ...neutral(), driveY: 1, intake: true, fire: true };
const steps = [
  { action: 'forward', seconds: 1 },
  { action: 'turn', seconds: 0.5 },
] as const;
assert.equal(autoCommand([...steps], 59).driveY, 0.55);
assert.equal(autoCommand([...steps], 60).rotate, 0.4);
assert.deepEqual(autoCommand([...steps], 90), neutral());
const s = new PracticeStation([...steps], 10.8, [0, 1]);
assert.deepEqual(s.command('pre', drive), neutral());
s.state = 'running';
assert.equal(s.command('auto', drive).fire, false);
assert.deepEqual(s.command('transition', drive), neutral());
assert.deepEqual(s.command('teleop', drive), neutral());
s.command('teleop', neutral());
const limited = s.command('teleop', drive);
assert.ok(limited.driveY > 0 && limited.driveY < 1 && limited.fire);
s.fault = 'intake';
assert.equal(s.command('teleop', drive).intake, false);
s.fault = 'drive';
assert.equal(s.command('teleop', drive).driveY, 0);
s.checkLink([1], true);
assert.equal(s.state, 'stopped');
assert.deepEqual(s.command('teleop', drive), neutral());
assert.ok(validRoutine(steps));
assert.ok(!validRoutine([{ action: 'turn', seconds: 31 }]));
assert.ok(!validRoutine([{ action: 'eval', seconds: 1 }]));
assert.ok(!validRoutine(Array(13).fill(steps[0])));

assert.ok(validRoutine([{ action: 'wait', seconds: 0.1 + 0.2 }]));
for (const seconds of [NaN, Infinity, -1, 0, 0.15]) assert.ok(!validRoutine([{ action: 'wait', seconds }]));
assert.throws(() => new PracticeStation([{ action: 'wait', seconds: 31 }], 12.8, []));
assert.throws(() => new PracticeStation([], 12.8, [1, 1]));
assert.throws(() => new PracticeStation([], 0, []));
const mutableSteps = [{ action: 'wait', seconds: 1 }] as Step[];
const independent = new PracticeStation(mutableSteps, 12.8, [2]);
mutableSteps[0].seconds = 30;
assert.equal(independent.steps[0].seconds, 1);
independent.checkLink([0, 2], true);
assert.equal(independent.state, 'ready');
independent.checkLink([0, 2], false);
assert.equal(independent.stopReason, 'Window lost focus');
independent.stop('Match complete');
assert.equal(independent.stopReason, 'Window lost focus');
const storage = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  },
});
assert.ok(saveStationDraft('decode', { steps: [...steps], battery: 12.8 }));
assert.ok(saveStationDraft('biobuzz', { steps: [], battery: 10.8 }));
assert.deepEqual(loadStationDraft('decode').steps, steps);
assert.equal(loadStationDraft('biobuzz').battery, 10.8);
assert.equal(loadStationDraft('chain').battery, 12.8);
assert.ok(!saveStationDraft('decode', { steps: [], battery: 3 }));
assert.deepEqual(readStationDrafts('{'), {});
storage.set(
  STATION_DRAFT_KEY,
  JSON.stringify({
    version: 1,
    drafts: { decode: { steps: [{ action: 'eval', seconds: 1 }], battery: 12.8 } },
  }),
);
assert.deepEqual(loadStationDraft('decode'), { steps: [], battery: 12.8 });
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  get: () => {
    throw Error('Denied');
  },
});
assert.deepEqual(loadStationDraft('decode'), { steps: [], battery: 12.8 });
assert.equal(saveStationDraft('decode', { steps: [], battery: 12.8 }), false);
console.log('PASS validation, independent routines, disconnects and per-season storage');
await initPhysics();
await initPhysics3d();
for (const [game, physics] of [
  ['decode', '2d'],
  ['chain', '2d'],
  ['biobuzz', '2d'],
  ['biobuzz', '3d'],
] as const) {
  const spec = game === 'biobuzz' ? BB_STARTER_BOTS[0] : switchGame(defaultSettings(), game).spec;
  const station = new PracticeStation([...steps], 12.8, []);
  station.state = 'running';
  const run = runRecordMatch(
    29,
    [{ id: 0, alliance: 'red', startIndex: 0, spec, assists: STATION_ASSISTS }],
    (tick, w) => {
      station.observe(w);
      if (tick === 285) station.stop();
      const cmd = station.command(w.match.phase, drive);
      if (tick >= 285) assert.deepEqual(cmd, neutral());
      return new Map([[0, cmd]]);
    },
    { game, physics, stopTick: 340 },
  );
  const playback = simulateReplay(run.replay);
  assert.equal(worldHash(playback), worldHash(run.world));
  assert.deepEqual(playback.match.scores, run.world.match.scores);
  assert.ok(station.samples.length > 50 && station.distance > 0);
  const history = new ScoreHistory();
  const score = run.world.match.scores.blue;
  score.foulPoints += 5;
  score.total += 5;
  assert.ok(history.observe(run.world));
  assert.equal(history.observe(run.world), false);
  score.foulPoints -= 5;
  score.total -= 5;
  assert.ok(history.observe(run.world));
  assert.equal(history.changes.at(-1)?.delta, -5);
  assert.match(history.rows().at(-1)!, /Foul credit/);
  if (game === 'decode') {
    const latest = new ScoreHistory();
    const br = run.world.match.scores.blue;
    latest.observe(run.world);
    br.depot += 1;
    br.base -= 1;
    assert.ok(latest.observe(run.world));
    assert.equal(latest.changes.at(-1)?.delta, 0);
    assert.match(latest.changes.at(-1)!.categories, /Depot.*Base/);
    assert.equal(latest.observe(run.world), false);
  }
  console.log('PASS', game, physics, 'AUTO, stop, telemetry and replay');
}
