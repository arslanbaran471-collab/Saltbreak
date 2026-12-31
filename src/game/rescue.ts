import { circlesOverlap, distanceSq } from './rules';
import type { Rescue, Vec2, WorldState } from './types';

export const RESCUE_SECONDS = 12;
export const DOCK_RADIUS = 38;
export const LIFEBELT_RADIUS = 24;

// Choose clear water on opposite sides of the basin. The finite grid avoids
// retry loops and keeps the labels away from the HUD, even on crowded waves.
export function createRescue(w: WorldState): Rescue | null {
  if (w.wave % 10 !== 2 && w.wave % 10 !== 7) return null;
  const { width, height } = w.arena;
  const occupied = [...w.seaProps, ...w.pickups];
  const startLeft = w.player.x > width / 2 || (w.player.x === width / 2 && w.wave % 2 === 0);
  function choosePoint(left: boolean): Vec2 {
    let best: Vec2;
    let bestGap = -1;
    for (const u of [0.22, 0.35]) {
      for (const v of [0.5, 0.31, 0.69]) {
        const x = width * (left ? u : 1 - u);
        const y = height * v;
        let gap = distanceSq(x, y, w.player.x, w.player.y);
        for (const item of occupied) gap = Math.min(gap, distanceSq(x, y, item.x, item.y));
        if (gap > bestGap) {
          best = { x, y };
          bestGap = gap;
        }
      }
    }
    return best!;
  }
  return {
    survivor: choosePoint(startLeft),
    dock: choosePoint(!startLeft),
    aboard: false,
    remaining: RESCUE_SECONDS,
  };
}

export function stepRescue(w: WorldState, dt: number) {
  const mission = w.rescue;
  const p = w.player;
  if (!mission || p.hp <= 0) return;
  mission.remaining -= dt;
  if (mission.remaining <= 0) {
    w.rescue = null;
    return { kind: 'expired' } as const;
  }
  const target = mission.aboard ? mission.dock : mission.survivor;
  const radius = mission.aboard ? DOCK_RADIUS : LIFEBELT_RADIUS;
  if (!circlesOverlap(p.x, p.y, p.radius, target.x, target.y, radius)) return;
  if (!mission.aboard) {
    mission.aboard = true;
    return { kind: 'aboard' } as const;
  }

  w.rescue = null;
  w.rescues++;
  const repaired = p.hp < p.maxHp;
  if (repaired) p.hp++;
  const points = repaired ? 300 : 500;
  w.score += points;
  return { kind: 'delivered', repaired, points } as const;
}
