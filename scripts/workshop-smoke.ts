import assert from 'node:assert/strict';
import { measurements, sameBuild, workshopModels } from '../src/ui/workshopModels';
import { coerceSpec } from '../src/sim/spawn';
import { initPhysics } from '../src/sim/physicsEngine';
import { initPhysics3d } from '../src/games/biobuzz/sim3d/engine';
import { runRecordMatch, simulateReplay } from '../src/sim/replay';
import { worldHash } from '../src/net/checksum';
import { neutral } from '../src/station';
import { BB_STARTER_BOTS } from '../src/games/biobuzz/presets';

await initPhysics();
await initPhysics3d();
for (const game of ['decode', 'chain', 'biobuzz'] as const) {
  const models = workshopModels(game).map((m) => m.spec);
  assert.equal(new Set(models.map((s) => s.name)).size, 6);
  assert.equal(new Set(models.map((s) => s.drivetrain)).size, 5);
  if (game === 'biobuzz') models.push(...BB_STARTER_BOTS);
  for (const spec of models) {
    const saved = coerceSpec(JSON.parse(JSON.stringify(spec)), undefined, game);
    assert.deepEqual(saved, spec);
    assert.ok(sameBuild(spec, saved, game));
    assert.ok(
      !sameBuild(spec, { ...spec, assists: { ...spec.assists!, autoIntake: !spec.assists!.autoIntake } }, game),
    );
    assert.ok(measurements(spec).every(([, n]) => Number.isFinite(n)));
    if (spec.drivetrain === 'tank') assert.equal(measurements(spec)[1][1], 0);
    if (spec.drivetrain === 'butterfly') assert.equal(measurements(spec, true)[1][1], 0);
    for (const physics of ['2d', '3d'] as const) {
      if (game !== 'biobuzz' && physics === '3d') continue;
      const run = runRecordMatch(
        32,
        [{ id: 0, alliance: 'blue', startIndex: 0, spec, assists: spec.assists! }],
        () => new Map([[0, { ...neutral(), driveY: 0.4, rotate: 0.2 }]]),
        { game, physics, stopTick: 275 },
      );
      assert.equal(worldHash(simulateReplay(run.replay)), worldHash(run.world));
      console.log('PASS', game, physics, spec.name);
    }
  }
}
const base = BB_STARTER_BOTS[0];
const alt = { ...base, bbMech: BB_STARTER_BOTS[1].bbMech };
assert.equal(sameBuild(base, alt, 'biobuzz'), false);
