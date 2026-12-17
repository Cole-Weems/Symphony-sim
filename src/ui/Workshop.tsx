import { useState } from 'react';
import type { DrivetrainType, RobotSpec } from '../types';
import { DRIVETRAIN_LABELS } from './labelData';
import { measurements } from './workshopModels';
import { butterflyTankRpm, driveParams, rpmLimits } from '../sim/drivetrain';

export const pages = {
  Models: 'Choose a starting robot, then change any part. Your name and team stay with you.',
  Drive: 'Choose how the wheels move. Lower wheel RPM helps you accelerate and push. Higher RPM raises top speed.',
  Mechanisms: 'Choose how to collect and score. Check the front arrow on the preview when positioning parts.',
  Frame:
    'A smaller frame turns faster. Extra weight helps you push, but slows acceleration. Limits follow your equipment.',
  Finish: 'Give your build a name, team number and colors. Save a copy to keep this version.',
  Assists: 'Robot-centric follows the front of your robot. Field-centric keeps the controls aligned with the field.',
  Compare: 'Keep one build as a reference, then change parts to see the difference. Values assume full power.',
};
export type Page = keyof typeof pages;
const descriptions: Record<DrivetrainType, string> = {
  mecanum: 'Slide sideways on angled rollers. A good first drive.',
  tank: 'Turn to steer. Strong in contact, no sideways motion.',
  xdrive: 'Diagonal wheels for quick sideways moves.',
  swerve: 'Each wheel steers. Allow time to change direction.',
  butterfly: 'Switch between rollers and traction wheels during play.',
};

function WheelPlan({ drive }: { drive: DrivetrainType }) {
  const dual = drive === 'butterfly';
  return (
    <svg viewBox="0 0 100 80" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="20" y="14" width="60" height="56" rx="4" />
      <path d="M34 25h32v34H34z M50 50V30m-6 6 6-6 6 6" />
      {[-1, 1].flatMap((x) =>
        (drive === 'tank' || dual ? [-1, 0, 1] : [-1, 1]).map((y) => {
          const roller = (drive === 'mecanum' || dual) && y !== 0;
          const angle = drive === 'xdrive' ? x * y * 45 : drive === 'swerve' ? 25 : 0;
          return (
            <g key={x + ',' + y} transform={`translate(${50 + x * 30} ${42 + y * 21}) rotate(${angle})`}>
              {drive === 'swerve' && <circle r="12" strokeDasharray="3 2" />}
              <rect x="-6" y="-9" width="12" height="18" rx="2" fill="var(--ds-panel)" />
              {[-5, 0, 5].map((i) => (
                <path key={i} d={`M-4 ${i}l8 ${roller ? x * y * 4 : 0}`} />
              ))}
            </g>
          );
        }),
      )}
    </svg>
  );
}

export function DriveOptions({
  spec,
  update,
  fixed,
}: {
  spec: RobotSpec;
  update: (patch: Partial<RobotSpec>) => void;
  fixed: boolean;
}) {
  const { min, max } = rpmLimits(spec.drivetrain);
  return (
    <>
      <div className="garage-wheels">
        {(Object.keys(DRIVETRAIN_LABELS) as DrivetrainType[]).map((d) => (
          <button key={d} aria-pressed={d === spec.drivetrain} onClick={() => update({ drivetrain: d })}>
            <WheelPlan drive={d} />
            <strong>{DRIVETRAIN_LABELS[d]}</strong>
            <span>{descriptions[d]}</span>
          </button>
        ))}
      </div>
      <h3 className="ds-subh">Gearing</h3>
      {fixed ? (
        <p className="ds-hint">
          The intake trainer uses a fixed gearbox. Pick a launcher in Mechanisms to unlock tank gearing.
        </p>
      ) : (
        <div className="garage-gears">
          {(
            [
              ['Control', 0.2],
              ['Balanced', 0.5],
              ['Sprint', 0.9],
            ] as const
          ).map(([name, ratio]) => {
            const driveRpm = Math.round((min + ratio * (max - min)) / 5) * 5;
            const speed = driveParams({ ...spec, driveRpm }).maxSpeed;
            return (
              <button key={name} aria-pressed={spec.driveRpm === driveRpm} onClick={() => update({ driveRpm })}>
                <strong>{name}</strong>
                <span>{driveRpm} RPM</span>
                <span>{speed.toFixed(1)} in/s</span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

export function Comparison({
  spec,
  base,
  pin,
  restore,
}: {
  spec: RobotSpec;
  base: RobotSpec;
  pin: () => void;
  restore: () => void;
}) {
  const [traction, setTraction] = useState(false);
  const butterfly = spec.drivetrain === 'butterfly' || base.drivetrain === 'butterfly';
  const reference = measurements(base, butterfly && traction);
  return (
    <>
      <div className="garage-actions">
        <button className="ds-btn small" onClick={pin}>
          Use current as reference
        </button>
        <button className="ds-btn small" onClick={restore}>
          Restore reference
        </button>
      </div>
      {butterfly && (
        <label>
          <input type="checkbox" checked={traction} onChange={(e) => setTraction(e.target.checked)} /> Compare Butterfly
          in traction mode
        </label>
      )}
      <div className="garage-comparison">
        <strong>Metric</strong>
        {[base, spec].map((s, i) => (
          <div key={i}>
            <strong>{i ? 'Current' : 'Reference'}</strong>
            <div>
              {DRIVETRAIN_LABELS[s.drivetrain]} ·{' '}
              {traction && s.drivetrain === 'butterfly' ? butterflyTankRpm(s) : s.driveRpm} RPM
            </div>
          </div>
        ))}
        {measurements(spec, butterfly && traction).map(([label, value, unit], i) => {
          const prev = reference[i][1];
          const max = Math.max(prev, value, 1);
          const delta = value - prev;
          return (
            <div key={label} className="garage-row">
              <span>
                {label}
                <small>{unit}</small>
              </span>
              <span>
                {prev.toFixed(1)}
                <progress max={max} value={prev} aria-label={label + ' reference'} />
              </span>
              <span>
                {value.toFixed(1)}{' '}
                {Math.abs(delta) >= 0.05 && (
                  <b>
                    ({delta > 0 ? '+' : ''}
                    {delta.toFixed(1)})
                  </b>
                )}
                <progress max={max} value={value} aria-label={label + ' current'} />
              </span>
            </div>
          );
        })}
      </div>
      <p className="ds-hint">
        Each pair shares a scale. Push force estimates how hard the tires can push against another robot. Acceleration
        is measured from rest.
      </p>
    </>
  );
}

/** Side views for launchers and top views for intake geometry. */
export function PartSketch({ part }: { part: string }) {
  const wheel = (x: number, y: number, r: number) => <circle cx={x} cy={y} r={r} fill="var(--ds-panel)" />;
  const turret = (x: number) => (
    <g transform={`translate(${x} 0)`}>
      <path d="M-9 35h18v5h-18zM0 34V20l19-12 4 6L4 26" />
      {wheel(0, 22, 8)}
      {wheel(0, 22, 2)}
    </g>
  );
  const roller = <path d="M12 15h60v9H12zM19 15v9m9-9v9m9-9v9m9-9v9m9-9v9m9-9v9" />;
  const drawing = () => {
    switch (part) {
      case 'turret':
        return turret(38);
      case 'twinturret':
        return (
          <>
            {turret(18)}
            {turret(51)}
          </>
        );
      case 'dumper':
      case 'robits':
        return (
          <>
            <path d="M10 40h62M21 40V26l43 9 5-12M21 26l22-19M53 8q13 2 15 12" />
            {wheel(21, 26, 4)}
            {wheel(56, 26, 6)}
            {part === 'dumper' && wheel(42, 23, 6)}
          </>
        );
      case 'drum':
      case 'gecko':
      case 'duo':
        return (
          <>
            <path d="M8 34h36l29-19M45 34v6H20v-6M57 15l12-7" />
            {wheel(47, 17, 11)}
            {wheel(47, 17, 3)}
            {wheel(28, 27, 6)}
            {part === 'duo' && <path d="M35 34V21" />}
            {part === 'drum' && wheel(14, 27, 6)}
          </>
        );
      case 'trainer':
        return <path d="M14 12v28h56V12M25 22v9h34v-9m-17 3V5m-5 5 5-5 5 5" />;
      case 'sloped':
        return <path d="M10 6l23 26h18L74 6M10 13l23 26h18l23-26" />;
      case 'triangle':
        return (
          <>
            <path d="M8 4l18 36h32L76 4" />
            {wheel(33, 13, 8)}
            {wheel(51, 13, 8)}
            {wheel(42, 29, 8)}
          </>
        );
      case 'siderollers':
        return (
          <>
            {roller}
            {wheel(20, 29, 9)}
            {wheel(64, 29, 9)}
          </>
        );
      case 'ramp':
        return (
          <>
            {roller}
            <path d="M18 24v15h48V24M25 24v8h34v-8" />
          </>
        );
      case 'vector':
        return (
          <>
            {roller}
            <path d="M12 33h20l-5-5m5 5-5 5m45-5H52l5-5m-5 5 5 5" />
          </>
        );
      default:
        return roller;
    }
  };
  return (
    <svg
      aria-hidden="true"
      className="garage-part"
      viewBox="0 0 84 46"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      {drawing()}
    </svg>
  );
}

export function FramePlan({
  spec,
  fit,
  update,
}: {
  spec: RobotSpec;
  fit: (patch: Partial<RobotSpec>) => RobotSpec;
  update: (patch: Partial<RobotSpec>) => void;
}) {
  const w = spec.width * 6,
    h = spec.length * 6;
  const x = 96 - w / 2,
    y = 83 - h / 2;
  const options = [
    ['Compact', 12, 12],
    ['Standard', 15, 16],
    ['Wide', 15, 18],
  ] as const;
  const floor = fit({ massLb: 0 }).massLb;
  return (
    <>
      <div className="garage-plan">
        <svg
          viewBox="0 0 208 164"
          role="img"
          aria-label={`Chassis ${spec.width} inches wide by ${spec.length} inches long inside an 18 inch square`}
        >
          <g stroke="currentColor" fill="none">
            <rect x="42" y="29" width="108" height="108" strokeDasharray="3 3" opacity=".45" />
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              stroke="var(--ds-accent)"
              fill="var(--ds-accent-soft)"
              strokeWidth="2"
            />
            <path d={`M${x} 21v6m0-3h${w}m0-3v6 M155 ${y}h6m-3 0v${h}m-3 0h6`} />
            <path d="M96 95V70m-8 8 8-8 8 8" strokeWidth="2" stroke="var(--ds-accent-soft-ink)" />
          </g>
          <g fill="currentColor" fontSize="11" textAnchor="middle">
            <text x="96" y="17">
              {spec.width} in
            </text>
            <text x="182" y="86">
              {spec.length} in
            </text>
            <text x="96" y="155">
              18 in reference
            </text>
          </g>
        </svg>
        <div>
          <strong>Chassis footprint</strong>
          <p>The arrow points forward. The outline shows the frame before intakes or lifts extend.</p>
          <p>
            Minimum mass with these parts <b>{floor} lb</b>
          </p>
          <button className="ds-btn small" disabled={floor === spec.massLb} onClick={() => update({ massLb: floor })}>
            Use minimum mass
          </button>
        </div>
      </div>
      <div className="garage-gears">
        {options.map(([name, l, w]) => {
          const { length, width } = fit({ length: l, width: w });
          return (
            <button
              key={name}
              aria-pressed={spec.length === length && spec.width === width}
              onClick={() => update({ length, width })}
            >
              <strong>{name}</strong>
              <span>
                {width} × {length} in
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
