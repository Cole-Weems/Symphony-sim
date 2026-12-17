import { ScoreHistory } from './scoreHistory';
import type { RobotCommand, World } from './types';
import { SIM_DT } from './config';

export interface StationAppearance { name: string; scheme: string; sound: boolean }

export type Fault = 'none' | 'drive' | 'intake' | 'imu' | 'link';
export const ACTIONS = ['forward', 'reverse', 'turn', 'wait', 'intake', 'score'] as const;
export type Step = { action: (typeof ACTIONS)[number]; seconds: number };
export const STATION_ASSISTS = { fieldCentric: false, autoIntake: false, autoFire: false, aimAssist: false };

export function validRoutine(data: unknown): data is Step[] {
  if (!Array.isArray(data) || data.length > 12) return false;
  let ticks = 0;
  for (const step of data) {
    if (
      !step ||
      !ACTIONS.includes(step.action) ||
      !Number.isFinite(step.seconds) ||
      step.seconds < 0.1 ||
      Math.abs(step.seconds * 10 - Math.round(step.seconds * 10)) > 1e-8
    )
      return false;
    ticks += Math.round(step.seconds / SIM_DT);
  }
  return ticks <= 30 / SIM_DT;
}

export const neutral = (): RobotCommand => ({
  driveX: 0,
  driveY: 0,
  rotate: 0,
  leftDrive: 0,
  rightDrive: 0,
  fire: false,
  intake: false,
});

export function autoCommand(steps: Step[], tick: number): RobotCommand {
  const cmd = neutral();
  for (const step of steps) {
    const duration = Math.round(step.seconds / SIM_DT);
    if (tick >= duration) {
      tick -= duration;
      continue;
    }
    const speed = step.action === 'forward' ? 0.55 : step.action === 'reverse' ? -0.55 : 0;
    cmd.rotate = step.action === 'turn' ? 0.4 : 0;
    cmd.driveY = speed;
    cmd.leftDrive = speed - cmd.rotate;
    cmd.rightDrive = speed + cmd.rotate;
    cmd.intake = step.action === 'intake';
    cmd.fire = step.action === 'score';
    break;
  }
  return cmd;
}

export function connectedPads() {
  return Array.from(typeof navigator === 'undefined' ? [] : (navigator.getGamepads?.() ?? [])).filter(
    (p): p is Gamepad => !!p?.connected,
  );
}

export class PracticeStation {
  state: 'ready' | 'running' | 'stopped' = 'ready';
  fault: Fault = 'none';
  stopReason = '';
  displayOpen = false;
  displaySettings: StationAppearance = {name:'12345-DS',scheme:'Red',sound:true};
  displayMode: 'auto' | 'teleop' = 'auto';
  private autoTick = 0;
  private armed = false;
  private charge = 0;
  readonly history = new ScoreHistory();
  amps = 0;
  volts: number;
  distance = 0;
  heading = 0;
  speed = 0;
  private leftTravel = 0;
  private rightTravel = 0;
  private lastHeading?: number;
  // Ideal virtual odometry pods, 48 mm diameter and 8192 counts/rev.
  get leftTicks() {
    return Math.round((this.leftTravel * 8192) / ((Math.PI * 48) / 25.4));
  }
  get rightTicks() {
    return Math.round((this.rightTravel * 8192) / ((Math.PI * 48) / 25.4));
  }
  samples = [
    'tick,phase,red,blue,x_in,y_in,imu_deg,speed_ips,volts_est,amps_est,fault,state,left_ticks,right_ticks',
  ];
  constructor(
    readonly steps: Step[],
    readonly battery: number,
    readonly pads: number[],
  ) {
    if (
      !validRoutine(steps) ||
      ![10.8, 12.8].includes(battery) ||
      pads.length > 2 ||
      new Set(pads).size !== pads.length ||
      pads.some((p) => !Number.isInteger(p) || p < 0)
    )
      throw new Error('Invalid station configuration');
    this.steps = steps.map((step) => ({ ...step }));
    this.pads = [...pads];
    this.volts = battery;
  }

  stop(reason = 'Operator pressed STOP') {
    if (this.state !== 'stopped') this.stopReason = reason;
    this.state = 'stopped';
  }

  checkLink(pads: number[], focused: boolean) {
    if (!focused || this.pads.some((id) => !pads.includes(id))) {
      this.fault = 'link';
      this.stop(focused ? 'Controller disconnected' : 'Window lost focus');
    }
  }

  command(phase: World['match']['phase'], input: RobotCommand): RobotCommand {
    let cmd = neutral();
    if (this.fault === 'link') this.stop('Communication lost');
    if (phase === 'post') this.stop('Match complete');
    if (this.state === 'running') {
      if (phase === 'auto') cmd = autoCommand(this.steps, this.autoTick++);
      if (phase === 'teleop') {
        // Require a neutral sample after AUTO before accepting held inputs.
        if (!this.armed) this.armed = !Object.values(input).some(Boolean);
        else cmd = { ...input };
      }
    }
    if (this.fault === 'intake') cmd.intake = false;
    if (this.fault === 'drive') cmd.driveX = cmd.driveY = cmd.rotate = cmd.leftDrive = cmd.rightDrive = 0;
    // Training approximation: a pack with series resistance and a load-dependent
    // drop. Limit drive demand only for low voltage, retain the sim's motor curve.
    const load = Math.max(
      ...[cmd.driveX, cmd.driveY, cmd.rotate, cmd.leftDrive, cmd.rightDrive].map(Math.abs),
    );
    this.amps = 0.4 + 14 * load + (cmd.intake ? 3 : 0) + (cmd.fire ? 6 : 0);
    this.charge += (this.amps * SIM_DT) / 3600;
    this.volts = this.battery - this.charge * 0.6 - 0.035 * this.amps;
    const limit = Math.max(0, Math.min(1, this.volts / 11.5));
    for (const key of ['driveX', 'driveY', 'rotate', 'leftDrive', 'rightDrive'] as const) cmd[key] *= limit;
    return cmd;
  }

  observe(world: World) {
    const { phase, scores } = world.match;
    const { tick } = world;
    const robot = world.robots.find((r) => r.id === 0)!;
    this.speed = Math.hypot(robot.vel.x, robot.vel.y);
    this.distance += this.speed * SIM_DT;
    const forward = robot.vel.x * Math.cos(robot.heading) + robot.vel.y * Math.sin(robot.heading);
    const yaw = robot.heading - (this.lastHeading ?? robot.heading);
    const arc = (Math.atan2(Math.sin(yaw), Math.cos(yaw)) * robot.spec.width) / 2;
    this.leftTravel += forward * SIM_DT - arc;
    this.rightTravel += forward * SIM_DT + arc;
    this.lastHeading = robot.heading;
    this.heading = (robot.heading * 180) / Math.PI;
    const totals = [scores.red.total, scores.blue.total];
    const changed = this.history.observe(world);
    if (changed || tick % 6 === 0)
      this.samples.push(
        [
          tick,
          phase,
          ...totals,
          robot.pos.x,
          robot.pos.y,
          this.fault === 'imu' ? '' : this.heading,
          this.speed,
          this.volts,
          this.amps,
          this.fault,
          this.state,
          this.leftTicks,
          this.rightTicks,
        ].join(','),
      );
  }
}
