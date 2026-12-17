import type { RobotSpec } from '../../types';
import { BB_DEFAULT_SCORE_MODE, BB_HOOD_DEFAULT_DEG, BB_PRESETS, BB_STORAGE_MAX, bbMassLimits } from './config';
import { bbIntakeMountOf, bbShooterMountOf } from './mounts';
import { BB_TRAINER_RPM, bbIntakeKindOf, type BbFeed, type BbMechSpec, bbLauncherOf, bbLiftOf } from './mechs';
import { bbCoerceSpec } from './robotConfig';

/**
 * BIOBUZZ PRESET ROBOTS — the StarterBot, then the archetype demos.
 *
 * ── WHY THIS FILE EXISTS SEPARATELY FROM `config.ts` ────────────────────────
 * `config.ts` holds `BB_PRESETS`, and it has to: `coerce.ts` reads `BB_PRESETS[0]` to build
 * `BB_DEFAULT_SPEC`, and `coerce.ts` is a LEAF — it is a dependency of `src/sim/spawn.ts`'s
 * `coerceSpec`, so it may not import anything that reaches back to the spawn chokepoint.
 * Everything in THIS file does reach it (the match test and the card lines are UI-side, and
 * `bbCoerceSpec` reaches the spawn chokepoint), so the display list lives here and the
 * coercer's base stays where the leaf can see it.
 *
 * Drive conversions and mechanisms follow the kit guide notes archived in d279948c.
 * Free speed = pi * wheel diameter (in) * motor RPM / 60. Divide by the sim's
 * 0.20367 in/s per RPM and 1.06 tank multiplier. Footprints and cycles are estimates.
 */

function kit(name: string, teamName: string, feed: BbFeed, driveRpm: number, length: number, width: number): RobotSpec {
  const spec: RobotSpec = {
    name, teamName, teamNumber: 0, length, width, driveRpm, drivetrain: 'tank',
    intake: 'sloped', massLb: 0, flywheelInertia: 0, canSort: false,
    scoreMode: 'dumper', intakeMount: 'front', shooterMount: 'front', ballStorage: BB_STORAGE_MAX,
    bbMech: {
      launcher: { kind: 'dumper', feed, mount: 'front', hoodDeg: BB_HOOD_DEFAULT_DEG },
      lift: null, intake: { kind: 'sweeper' },
    },
    assists: { fieldCentric: false, aimAssist: feed !== 'trainer', autoIntake: true, autoFire: false },
  };
  return bbCoerceSpec({ ...spec, massLb: bbMassLimits(spec).min });
}

export const BB_STARTER_BOTS: readonly RobotSpec[] = [
  kit('goBILDA StarterBot', '96 mm · Yellow Jacket 312 RPM', 'gecko', 286, 15, 16),
  kit('REV DUO StarterBot', '90 mm · HD Hex 318 RPM', 'duo', 273, 16, 15),
  kit('AndyMark Robits', '4 in · NeveRest 19.2:1', 'robits', 303, 15, 15.5),
  kit('Studica Trainer', '100 mm · Maverick 50.9:1', 'trainer', BB_TRAINER_RPM, 13.5, 14.5),
];

/** how many leading entries of `BB_PRESET_LIST` are real, buildable kit robots. The builder rules
 * off after these so "the robot a kit builds" is visibly a different kind of thing from "what a
 * double turret feels like". Mirrors `CHAIN_REAL_PRESETS`. */
export const BB_REAL_PRESETS = BB_STARTER_BOTS.length;

/**
 * A BOX TUBE for exactly one archetype demo, keyed by NAME.
 *
 * The demos (Pollinator / Forager / Skimmer / Sniper) are DEFINED in `config.ts`, not here —
 * `BB_PRESETS` is a dependency of the leaf `coerce.ts` (it reads `BB_PRESETS[0]` to build
 * `BB_DEFAULT_SPEC`), so it cannot move into this file without dragging a spawn-chokepoint import
 * into a leaf. A tube is therefore attached at THIS boundary instead — the display list this file
 * already owns. A launcher needs nothing here: a bare `scoreMode` + `shooterMount` already
 * migrates to the matching launcher (`bbLauncherOf`'s legacy path). A Box Tube has no such path —
 * `bbLiftOf` never migrates one into existence — which is why this map exists.
 *
 * THE POLLINATOR is the one that gets it, and it is `BB_PRESETS[0]`: nothing launched ever enters
 * a FLOWER, so the tube is the whole of that card's FLOWER half and the reason it is the
 * all-rounder. Keyed by NAME rather than array index so a reordering of `BB_PRESETS` cannot
 * silently hand the tube to the wrong card — which now matters more than it did, because the
 * entry sits on the card the default spec is taken from.
 */
const BB_DEMO_LIFT: Partial<Record<string, BbMechSpec['lift']>> = {
  // a Box Tube at the BACK: the turret is on `center` and a placement point has to sit past a
  // chassis edge, so the back cell is free and puts the tube opposite the sweeper that feeds it.
  Pollinator: { kind: 'vslide', mount: 'back' },
};

/**
 * What the builder's `Presets` section offers: the StarterBot, then the archetype demos in
 * `config.ts`.
 *
 * The demos exist to set a whole coherent playstyle in one click, which the StarterBot cannot:
 * it is a front-sweeper, front-launcher tank, because that is what a rookie kit builds.
 *
 * The demos are coerced here too, for the same reason the StarterBot is: `BB_PRESETS` is built
 * for `coerce.ts` to take its default from, not for a picker to compare against, and it carries
 * no legacy mirror fields. `BB_DEMO_LIFT`'s one entry rides through the same coercion, so the
 * tube it adds is mount-resolved exactly as a Builder edit would be.
 */
export const BB_PRESET_LIST: readonly RobotSpec[] = [
  ...BB_STARTER_BOTS,
  ...BB_PRESETS.map((p) => {
    const lift = BB_DEMO_LIFT[p.name];
    return bbCoerceSpec(lift ? { ...p, bbMech: { launcher: bbLauncherOf(p, BB_HOOD_DEFAULT_DEG), lift } } : p);
  }),
];

/**
 * Does `spec` carry `preset`'s BUILD?
 *
 * The shared chassis fields plus this game's whole loadout. Identity (name / team / number) is
 * excluded on purpose: applying a card keeps the player's own identity, so comparing it would
 * make every card stop reading as selected the instant it was clicked.
 */
export function bbSpecMatches(spec: RobotSpec, preset: RobotSpec): boolean {
  return (
    spec.length === preset.length &&
    spec.width === preset.width &&
    spec.massLb === preset.massLb &&
    spec.drivetrain === preset.drivetrain &&
    spec.driveRpm === preset.driveRpm &&
    (spec.tankRpm ?? 0) === (preset.tankRpm ?? 0) &&
    spec.intake === preset.intake &&
    (spec.scoreMode ?? BB_DEFAULT_SCORE_MODE) === (preset.scoreMode ?? BB_DEFAULT_SCORE_MODE) &&
    bbIntakeMountOf(spec) === bbIntakeMountOf(preset) &&
    bbShooterMountOf(spec) === bbShooterMountOf(preset) &&
    (spec.ballStorage ?? 0) === (preset.ballStorage ?? 0) &&
    bbMechMatches(spec, preset)
  );
}

/**
 * Does the MECHANISM LOADOUT match — the half of the comparison `scoreMode`/`shooterMount`
 * cannot see: a dumper's HOOD, a double turret's NECTAR-turret cell (`mount2`), and the Box
 * Tube, none of which has a flat field of its own.
 *
 * Read through the resolvers (`bbLauncherOf`/`bbLiftOf`), never the raw `bbMech` field, so a
 * spec still on the legacy migration path — no container yet, same archetype — reads as
 * matching a preset that has since been given one explicitly; the two describe the same robot.
 */
function bbMechMatches(spec: RobotSpec, preset: RobotSpec): boolean {
  const sl = bbLauncherOf(spec, BB_HOOD_DEFAULT_DEG);
  const pl = bbLauncherOf(preset, BB_HOOD_DEFAULT_DEG);
  const launcherEq = sl.feed === pl.feed && bbIntakeKindOf(spec) === bbIntakeKindOf(preset) && sl.hoodDeg === pl.hoodDeg && sl.mount2 === pl.mount2;
  const sf = bbLiftOf(spec);
  const pf = bbLiftOf(preset);
  const liftEq = sf === null || pf === null ? sf === pf : sf.mount === pf.mount;
  return launcherEq && liftEq;
}
