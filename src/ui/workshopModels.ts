import type { GameId, RobotSpec } from '../types';
import { coerceSpec } from '../sim/spawn';
import { driveParams, pushForce } from '../sim/drivetrain';
import { BB_HOOD_DEFAULT_DEG } from '../games/biobuzz/config';

/** Original practice models. The same validator used at spawn sets all coupled limits. */
const frames = [
  ['Scout', 'Learn to strafe at low speed', 'mecanum', 285, 14, 15, 21],
  ['Anchor', 'Hold a lane with extra traction', 'tank', 270, 15, 17, 34],
  ['Relay', 'Cross open space quickly', 'xdrive', 525, 15, 16, 23],
  ['Pivot', 'Turn in a small footprint', 'swerve', 445, 14, 15, 24],
  ['Switchback', 'Shift between strafing and pushing', 'butterfly', 425, 15, 17, 30],
  ['Courier', 'Carry a load on a wide chassis', 'mecanum', 390, 15, 18, 28],
] as const;

type Hardware = Partial<RobotSpec>;
const hoodDeg = BB_HOOD_DEFAULT_DEG;
const equipment: Record<GameId, Hardware[]> = {
  decode: [
    { intake: 'sloped', flywheelInertia: 0.25 },
    { intake: 'vector', flywheelInertia: 0.85 },
    { intake: 'triangle', flywheelInertia: 0.2, canSort: true },
    { intake: 'sloped', flywheelInertia: 0.4, canSort: true },
    { intake: 'triangle', flywheelInertia: 0.55 },
    { intake: 'vector', flywheelInertia: 0.75, canSort: true },
  ],
  chain: [
    { scoreMode: 'turret', shooterMount: 'center', catalystType: 'arm' },
    {
      scoreMode: 'dumper',
      shooterMount: 'front',
      catalystType: 'launcher',
      catalystMount: 'back',
    },
    {
      scoreMode: 'drum',
      shooterMount: 'front',
      intakeMount: 'side',
      catalystType: 'rail',
    },
    {
      scoreMode: 'twinturret',
      shooterMount: 'left',
      catalystType: 'turret',
      catalystMount: 'right',
    },
    {
      scoreMode: 'turret',
      shooterMount: 'center',
      intakeMount: 'frontback',
      catalystType: 'rail',
    },
    {
      scoreMode: 'dumper',
      shooterMount: 'back',
      intakeMount: 'frontback',
      catalystType: 'arm',
    },
  ],
  biobuzz: [
    {
      bbMech: {
        launcher: { kind: 'turret', mount: 'center', hoodDeg },
        lift: null,
      },
    },
    {
      bbMech: {
        launcher: { kind: 'dumper', mount: 'front', hoodDeg },
        intake: { kind: 'siderollers' },
        lift: null,
      },
    },
    {
      bbMech: {
        launcher: { kind: 'turret', mount: 'back', hoodDeg },
        intake: { kind: 'ramp' },
        lift: null,
      },
    },
    {
      bbMech: {
        launcher: {
          kind: 'twinturret',
          mount: 'left',
          mount2: 'right',
          hoodDeg,
        },
        lift: { kind: 'vslide', mount: 'back' },
      },
    },
    {
      intakeMount: 'frontback',
      bbMech: {
        launcher: { kind: 'dumper', mount: 'front', feed: 'gecko', hoodDeg },
        lift: { kind: 'vslide', mount: 'back' },
      },
    },
    {
      bbMech: {
        launcher: { kind: 'dumper', mount: 'front', hoodDeg },
        intake: { kind: 'ramp' },
        lift: { kind: 'vslide', mount: 'back' },
      },
    },
  ],
};

export function workshopModels(game: GameId) {
  return frames.map(([name, goal, drivetrain, driveRpm, length, width, massLb], i) => {
    const spec = coerceSpec(
      {
        name,
        teamName: '',
        teamNumber: 0,
        drivetrain,
        driveRpm,
        length,
        width,
        massLb,
        tankRpm: 275,
        intake: 'sloped',
        canSort: false,
        intakeMount: 'front',
        ballStorage: game === 'biobuzz' ? 4 : 24,
        assists: {
          fieldCentric: false,
          autoIntake: true,
          autoFire: false,
          aimAssist: true,
        },
        ...equipment[game][i],
      },
      undefined,
      game,
    );
    return { spec, goal };
  });
}

// Normalize optional fields before comparing saved builds, including cosmetics,
// mechanisms and assists. Preserve the raw name while it is being edited.
export function sameBuild(a: RobotSpec, b: RobotSpec, game: GameId) {
  return (
    a.name === b.name &&
    a.teamName === b.teamName &&
    JSON.stringify(coerceSpec(a, undefined, game)) === JSON.stringify(coerceSpec(b, undefined, game))
  );
}

export function measurements(spec: RobotSpec, traction = false) {
  const d = driveParams(spec, traction);
  return [
    ['Forward', d.maxSpeed, 'in/s'],
    ['Sideways', d.maxSpeed * d.strafeMult, 'in/s'],
    ['Acceleration', d.accel, 'in/s²'],
    ['Turning', (d.maxTurn * 180) / Math.PI, '°/s'],
    ['Push force', pushForce(spec, traction) / 386.09, 'lbf'],
    ['Mass', spec.massLb, 'lb'],
  ] as const;
}
