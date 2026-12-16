import type { Alliance, World, MatchPhase } from './types';
import { bbScoreWorld } from './games/biobuzz/score';

export interface ScoreChange {
  tick: number;
  phase: MatchPhase;
  alliance: Alliance;
  total: number;
  delta: number;
  categories: string;
}

// Read settled and provisional totals directly from the season. Never apply
// these deltas back to the world, especially when ownership changes hands.
function lines(world: World, a: Alliance): Record<string, number> {
  const s = world.match.scores[a];
  const sanctions = { 'Foul credit': s.foulPoints, Voided: Number(!!s.voided) };
  if (world.biobuzz) {
    const b = bbScoreWorld(world)[a];
    return {
      Leave: b.leave,
      'Auto park': b.parkAuto,
      'TeleOp park': b.parkTele,
      Tips: b.tipPts,
      Cell: b.cellPts,
      Flowers: b.ownedPts,
      Bonus: b.bottomPts,
      Garden: b.gardenPts,
      ...sanctions,
    };
  }
  if (world.chain) {
    const particles = world.chain.particlePoints[a];
    return { Particles: particles, 'Stand and park': s.total - particles - s.foulPoints, ...sanctions };
  }
  return {
    Leave: s.leave,
    'Auto classified': s.autoClassified,
    'Auto overflow': s.autoOverflow,
    'Auto pattern': s.autoPattern,
    Classified: s.teleClassified,
    Overflow: s.teleOverflow,
    Pattern: s.telePattern,
    Depot: s.depot,
    Base: s.base,
    ...sanctions,
  };
}

export class ScoreHistory {
  readonly changes: ScoreChange[] = [];
  private totals = { red: 0, blue: 0 };
  private previous: Record<Alliance, Record<string, number>> = { red: {}, blue: {} };

  observe(world: World): boolean {
    const before = this.changes.length;
    for (const alliance of ['red', 'blue'] as const) {
      const score = world.match.scores[alliance];
      const prior = this.previous[alliance];
      const delta = score.total - this.totals[alliance];
      if (
        !delta &&
        Number(!!score.voided) === (prior.Voided ?? 0) &&
        score.foulPoints === (prior['Foul credit'] ?? 0)
      )
        continue;
      const now = lines(world, alliance);
      const categories = Object.keys(now)
        .filter((key) => now[key] !== (prior[key] ?? 0))
        .map((key) => (key === 'Voided' ? 'Card ruling' : key))
        .join(' / ');
      this.changes.push({
        tick: world.tick,
        phase: world.match.phase,
        alliance,
        total: score.total,
        delta,
        categories,
      });
      this.totals[alliance] = score.total;
      this.previous[alliance] = now;
    }
    return before !== this.changes.length;
  }

  rows() {
    return [
      'tick,phase,alliance,total,delta,categories',
      ...this.changes.map((e) => [e.tick, e.phase, e.alliance, e.total, e.delta, e.categories].join(',')),
    ];
  }
}
