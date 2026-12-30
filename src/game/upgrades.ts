export type BlessingId =
  | 'twin_cannon'
  | 'iron_hull'
  | 'gale_sails'
  | 'powder_kegs'
  | 'copper_plating'
  | 'salvage_magnet'
  | 'ramming_prow'
  | 'chain_shot'
  | 'storm_wake'
  | 'fleet_reload';

export interface BlessingDef {
  id: BlessingId;
  name: string;
  nameTr: string;
  tagline: string;
  taglineTr: string;
  statLabel: string;
  statLabelTr: string;
  accent: string;
  maxRank: number;
}

export const BLESSING_DEFS: BlessingDef[] = [
  {
    id: 'twin_cannon',
    name: 'Twin Broadsides',
    nameTr: 'İkiz Borda',
    tagline: 'Add flanking cannonballs to every volley.',
    taglineTr: 'Her atışa yan toplar ekle.',
    statLabel: '+1 Side Shot',
    statLabelTr: '+1 Yan Top',
    accent: '#FB923C',
    maxRank: 2,
  },
  {
    id: 'iron_hull',
    name: 'Ironclad Hull',
    nameTr: 'Zırhlı Gövde',
    tagline: 'Reinforce your sloop and patch battle damage.',
    taglineTr: 'Tekneni güçlendir ve hasarı onar.',
    statLabel: '+1 Max Hull & Repair',
    statLabelTr: '+1 Maks Can & Onarım',
    accent: '#E65345',
    maxRank: 3,
  },
  {
    id: 'gale_sails',
    name: 'Gale Sails',
    nameTr: 'Fırtına Yelkeni',
    tagline: 'Catch sharper wind for speed and faster dashes.',
    taglineTr: 'Daha hızlı seyir ve kısa dash süresi.',
    statLabel: '+12% Speed · -14% Dash CD',
    statLabelTr: '+%12 Hız · -%14 Dash',
    accent: '#2DD4BF',
    maxRank: 3,
  },
  {
    id: 'powder_kegs',
    name: 'Sunfire Powder',
    nameTr: 'Güneş Barutu',
    tagline: 'Supercharge cannons with heavy crit blasts.',
    taglineTr: 'Kritik vuruşlar ve hızlı yaylım dolumu.',
    statLabel: 'Crit Shots · +25% Broadside',
    statLabelTr: 'Kritik · +%25 Yaylım',
    accent: '#F0B446',
    maxRank: 3,
  },
  {
    id: 'copper_plating',
    name: 'Copper Plating',
    nameTr: 'Bakır Kaplama',
    tagline: 'Raise a brief ward when each new wave begins.',
    taglineTr: 'Her dalga başında koruyucu kalkan aç.',
    statLabel: 'Wave Shield · +Knockback',
    statLabelTr: 'Dalga Kalkanı · +İtiş',
    accent: '#38BDF8',
    maxRank: 3,
  },
  {
    id: 'salvage_magnet',
    name: 'Tide Magnet',
    nameTr: 'Gelgit Mıknatısı',
    tagline: 'Pull beacons and crates across the water.',
    taglineTr: 'Fenerleri ve sandıkları uzaktan çek.',
    statLabel: 'Strong Magnet · +25% Beacons',
    statLabelTr: 'Güçlü Mıknatıs · +%25 Fener',
    accent: '#A3E635',
    maxRank: 3,
  },
  {
    id: 'ramming_prow',
    name: 'Iron Ram',
    nameTr: 'Demir Mahmuz',
    tagline: 'Wake Dash rams hit harder and refund cooldown on KO.',
    taglineTr: 'Dash çarpmaları çok daha sert vurur ve süre iade eder.',
    statLabel: '+2 Ram DMG · KO Refund',
    statLabelTr: '+2 Çarpma · KO İadesi',
    accent: '#F43F5E',
    maxRank: 3,
  },
  {
    id: 'chain_shot',
    name: 'Ricochet Shot',
    nameTr: 'Seken Gülle',
    tagline: 'Cannonballs bounce off breakwater walls and hulls.',
    taglineTr: 'Gülleler duvarlardan ve gemilerden seker.',
    statLabel: '+1 Ricochet Bounce',
    statLabelTr: '+1 Sekme',
    accent: '#FACC15',
    maxRank: 3,
  },
  {
    id: 'storm_wake',
    name: 'Depth Mines',
    nameTr: 'Derinlik Mayını',
    tagline: 'Drop sea mines in your wake whenever you Dash.',
    taglineTr: 'Her Dash sonrası arkana patlayan mayın bırak.',
    statLabel: '+1 Dash Sea Mine',
    statLabelTr: '+1 Deniz Mayını',
    accent: '#C084FC',
    maxRank: 3,
  },
  {
    id: 'fleet_reload',
    name: 'Fleet Reload',
    nameTr: 'Seri Dolum',
    tagline: 'Fire faster cannon volleys with higher bolt speed.',
    taglineTr: 'Daha seri ve hızlı gülle atışı.',
    statLabel: '+16% Fire Rate · +12% Speed',
    statLabelTr: '+%16 Atış Hızı · +%12 Hız',
    accent: '#34D399',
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
    ramming_prow: 0,
    chain_shot: 0,
    storm_wake: 0,
    fleet_reload: 0,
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

export function getDashSmashDamage(ramRank: number): number {
  return 2 + Math.max(0, ramRank) * 2;
}

export function getDashHitRadiusBonus(ramRank: number): number {
  return Math.max(0, ramRank) * 6;
}

export function getShotBounces(chainRank: number): number {
  return Math.min(3, Math.max(0, chainRank));
}

export function getStormMineCount(stormRank: number): number {
  return Math.min(3, Math.max(0, stormRank));
}

export function getFireCooldownMult(reloadRank: number): number {
  return Math.pow(0.84, Math.max(0, reloadRank));
}

export function getBoltSpeedMult(reloadRank: number): number {
  return 1 + Math.max(0, reloadRank) * 0.12;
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
