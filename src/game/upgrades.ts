export type BlessingId =
  | 'twin_cannon'
  | 'iron_hull'
  | 'gale_sails'
  | 'powder_kegs'
  | 'copper_plating'
  | 'salvage_magnet';

export interface BlessingDef {
  id: BlessingId;
  name: string;
  tagline: string;
  statLabel: string;
  accent: string;
  maxRank: number;
}

export const BLESSING_DEFS: BlessingDef[] = [
  {
    id: 'twin_cannon',
    name: 'Twin Broadsides',
    tagline: 'Add flanking cannonballs to every volley.',
    statLabel: '+1 Side Shot',
    accent: '#FB923C',
    maxRank: 2,
  },
  {
    id: 'iron_hull',
    name: 'Ironclad Hull',
    tagline: 'Reinforce your sloop and patch battle damage.',
    statLabel: '+1 Max Hull & Repair',
    accent: '#E65345',
    maxRank: 3,
  },
  {
    id: 'gale_sails',
    name: 'Gale Sails',
    tagline: 'Catch sharper wind for speed and faster dashes.',
    statLabel: '+12% Speed · -14% Dash CD',
    accent: '#2DD4BF',
    maxRank: 3,
  },
  {
    id: 'powder_kegs',
    name: 'Sunfire Powder',
    tagline: 'Supercharge cannons with heavy crit blasts.',
    statLabel: 'Crit Shots · +25% Broadside',
    accent: '#F0B446',
    maxRank: 3,
  },
  {
    id: 'copper_plating',
    name: 'Copper Plating',
    tagline: 'Raise a brief ward when each new wave begins.',
    statLabel: 'Wave Shield · +Knockback',
    accent: '#38BDF8',
    maxRank: 3,
  },
  {
    id: 'salvage_magnet',
    name: 'Tide Magnet',
    tagline: 'Pull beacons and crates across the water.',
    statLabel: 'Strong Magnet · +25% Beacons',
    accent: '#A3E635',
    maxRank: 3,
  },
];

export const BLESSING_MAP: Record<BlessingId, BlessingDef> = BLESSING_DEFS.reduce(
  (acc, def) => {
    acc[def.id] = def;
    return acc;
  },
  {} as Record<BlessingId, BlessingDef>
);

export type BlessingRanks = Record<BlessingId, number>;

export function createEmptyBlessings(): BlessingRanks {
  return {
    twin_cannon: 0,
    iron_hull: 0,
    gale_sails: 0,
    powder_kegs: 0,
    copper_plating: 0,
    salvage_magnet: 0,
  };
}

export function isDraftWave(wave: number): boolean {
  const w = Math.max(1, Math.floor(wave));
  // Offer a Captain's Blessing after clearing waves 3, 6, 10, 13, 16, 20, etc.
  const mod = w % 10;
  return mod === 3 || mod === 6 || mod === 0;
}

export function pickBlessingChoices(
  ranks: BlessingRanks,
  count = 3,
  rand: () => number = Math.random
): BlessingDef[] {
  const pool = BLESSING_DEFS.filter((def) => (ranks[def.id] ?? 0) < def.maxRank);
  if (pool.length <= count) return pool.slice();

  const chosen: BlessingDef[] = [];
  const available = pool.slice();
  for (let i = 0; i < count && available.length > 0; i++) {
    const idx = Math.floor(Math.max(0, Math.min(0.9999, rand())) * available.length);
    chosen.push(available[idx]);
    available.splice(idx, 1);
  }
  return chosen;
}

export function getTotalBlessingCount(ranks: BlessingRanks): number {
  let sum = 0;
  for (const def of BLESSING_DEFS) {
    sum += ranks[def.id] ?? 0;
  }
  return sum;
}

export function getVolleyOffsets(multiShotActive: boolean, twinRank: number): number[] {
  const extraPairs = multiShotActive ? 1 + Math.min(2, twinRank) : Math.min(2, twinRank);
  if (extraPairs <= 0) return [0];
  if (extraPairs === 1) return [-0.17, 0, 0.17];
  if (extraPairs === 2) return [-0.28, -0.14, 0, 0.14, 0.28];
  return [-0.34, -0.2, -0.09, 0.09, 0.2, 0.34];
}

export function getPickupMagnetRadius(magnetRank: number): number {
  if (magnetRank <= 0) return 58;
  return 58 + magnetRank * 92;
}

export function getBroadsideChargeGain(base: number, powderRank: number): number {
  return Math.max(0, base * (1 + powderRank * 0.25));
}

export function getCritInterval(powderRank: number): number {
  if (powderRank <= 0) return 0; // no crits
  if (powderRank === 1) return 4; // every 4th volley crits
  if (powderRank === 2) return 3; // every 3rd volley crits
  return 2; // every 2nd volley crits!
}

export type RunGrade = 'S' | 'A' | 'B' | 'C';

export function calculateRunGrade(stats: {
  wave: number;
  score: number;
  maxCombo: number;
  perfectDodges: number;
}): RunGrade {
  const points =
    stats.wave * 110 +
    stats.score * 0.08 +
    stats.maxCombo * 65 +
    stats.perfectDodges * 90;
  if (points >= 2800) return 'S';
  if (points >= 1500) return 'A';
  if (points >= 700) return 'B';
  return 'C';
}
