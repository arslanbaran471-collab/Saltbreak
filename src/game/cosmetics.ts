import { MedalId } from './achievements';
import { WorldId } from './types';

export type HullSkinId = 'mahogany' | 'crimson' | 'obsidian' | 'jade' | 'frost' | 'gilded' | 'sovereign';
export type SailSkinId = 'azure' | 'ember' | 'skull' | 'bayou' | 'aurora' | 'kraken';
export type PennantSkinId = 'crimson' | 'gold' | 'emerald' | 'ice';
export type TrimSkinId = 'brass' | 'silver' | 'coral' | 'cyan';
export type WakeSkinId = 'foam' | 'gold' | 'venom' | 'aurora' | 'prismatic';

export interface BoatCosmetics {
  hull: HullSkinId;
  sail: SailSkinId;
  pennant: PennantSkinId;
  trim: TrimSkinId;
  wake: WakeSkinId;
}

export interface CosmeticProgress {
  bestScore: number;
  bestWave: number;
  unlockedMedals?: MedalId[];
}

export interface CosmeticOptionBase {
  label: string;
  swatch: string;
  accent: string;
  minScore?: number;
  minWave?: number;
  requiredMedal?: MedalId;
  unlockHint?: string;
}

export interface HullOption extends CosmeticOptionBase {
  id: HullSkinId;
  outline: string;
  gunwale: string;
  deck: string;
}

export interface SailOption extends CosmeticOptionBase {
  id: SailSkinId;
  base: string;
  stripe: string;
  emblem: 'stripe' | 'cross' | 'skull' | 'scale' | 'star';
}

export interface PennantOption extends CosmeticOptionBase {
  id: PennantSkinId;
  color: string;
}

export interface TrimOption extends CosmeticOptionBase {
  id: TrimSkinId;
  metal: string;
  highlight: string;
}

export interface WakeOption extends CosmeticOptionBase {
  id: WakeSkinId;
  foam: string;
  droplet: string;
  spark: string;
}

export const DEFAULT_COSMETICS: BoatCosmetics = {
  hull: 'mahogany',
  sail: 'azure',
  pennant: 'crimson',
  trim: 'brass',
  wake: 'foam',
};

export const HULL_OPTIONS: HullOption[] = [
  {
    id: 'mahogany',
    label: 'Classic Oak',
    swatch: '#7C4321',
    accent: '#D99B52',
    outline: '#1A120B',
    gunwale: '#7C4321',
    deck: '#D99B52',
  },
  {
    id: 'crimson',
    label: 'Crimson',
    swatch: '#991B1B',
    accent: '#FCA5A5',
    outline: '#1F0C0C',
    gunwale: '#991B1B',
    deck: '#C97B53',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    swatch: '#334155',
    accent: '#94A3B8',
    outline: '#090D16',
    gunwale: '#263142',
    deck: '#64748B',
    minScore: 1500,
    minWave: 5,
    unlockHint: 'Wave 5 or 1,500 pts',
  },
  {
    id: 'jade',
    label: 'Bayou Jade',
    swatch: '#166534',
    accent: '#86EFAC',
    outline: '#0B1F14',
    gunwale: '#1F5C3A',
    deck: '#7A9A6B',
    minWave: 11,
    unlockHint: 'Unlock Bayou Swamp',
  },
  {
    id: 'frost',
    label: 'Glacier',
    swatch: '#0369A1',
    accent: '#BAE6FD',
    outline: '#082032',
    gunwale: '#0E5A8A',
    deck: '#93C5FD',
    minWave: 21,
    unlockHint: 'Unlock Antarctic Drift',
  },
  {
    id: 'gilded',
    label: 'Sunburst',
    swatch: '#B45309',
    accent: '#FDE047',
    outline: '#271705',
    gunwale: '#B45309',
    deck: '#F5C451',
    minScore: 10000,
    unlockHint: '10,000 pts',
  },
  {
    id: 'sovereign',
    label: 'Sovereign',
    swatch: '#4C1D95',
    accent: '#FDE047',
    outline: '#1E1B4B',
    gunwale: '#5B21B6',
    deck: '#C084FC',
    requiredMedal: 's_rank',
    unlockHint: 'Earn S-Rank Medal',
  },
];

export const SAIL_OPTIONS: SailOption[] = [
  {
    id: 'azure',
    label: 'Sky Stripe',
    swatch: '#F6FBF9',
    accent: '#0284C7',
    base: '#F6FBF9',
    stripe: '#0284C7',
    emblem: 'stripe',
  },
  {
    id: 'ember',
    label: 'Ember Cross',
    swatch: '#FEF3C7',
    accent: '#DC2626',
    base: '#FEF3C7',
    stripe: '#DC2626',
    emblem: 'cross',
  },
  {
    id: 'skull',
    label: 'Jolly Bones',
    swatch: '#18181B',
    accent: '#F8FAFC',
    base: '#18181B',
    stripe: '#E65345',
    emblem: 'skull',
    minScore: 800,
    minWave: 3,
    unlockHint: 'Wave 3 or 800 pts',
  },
  {
    id: 'bayou',
    label: 'Venom Scale',
    swatch: '#1A2E05',
    accent: '#A3E635',
    base: '#1A2E05',
    stripe: '#A3E635',
    emblem: 'scale',
    minWave: 11,
    unlockHint: 'Unlock Bayou Swamp',
  },
  {
    id: 'aurora',
    label: 'Polar Star',
    swatch: '#0C4A6E',
    accent: '#67E8F9',
    base: '#0C4A6E',
    stripe: '#67E8F9',
    emblem: 'star',
    minWave: 21,
    unlockHint: 'Unlock Antarctic Drift',
  },
  {
    id: 'kraken',
    label: 'Kraken Crest',
    swatch: '#450A0A',
    accent: '#FB7185',
    base: '#450A0A',
    stripe: '#FB7185',
    emblem: 'cross',
    requiredMedal: 'ironbeard_bane',
    unlockHint: 'Beat Wave 10 Boss',
  },
];

export const PENNANT_OPTIONS: PennantOption[] = [
  {
    id: 'crimson',
    label: 'Signal Red',
    swatch: '#E65345',
    accent: '#FCA5A5',
    color: '#E65345',
  },
  {
    id: 'gold',
    label: 'Royal Gold',
    swatch: '#F0B446',
    accent: '#FEF08A',
    color: '#F0B446',
  },
  {
    id: 'emerald',
    label: 'Marsh Lime',
    swatch: '#84CC16',
    accent: '#ECFCCB',
    color: '#84CC16',
    minWave: 11,
    unlockHint: 'Unlock Bayou Swamp',
  },
  {
    id: 'ice',
    label: 'Frost Silk',
    swatch: '#38BDF8',
    accent: '#E0F2FE',
    color: '#38BDF8',
    minWave: 21,
    unlockHint: 'Unlock Antarctic Drift',
  },
];

export const TRIM_OPTIONS: TrimOption[] = [
  {
    id: 'brass',
    label: 'Brass',
    swatch: '#F0B446',
    accent: '#FFF5D1',
    metal: '#F0B446',
    highlight: '#FFF5D1',
  },
  {
    id: 'silver',
    label: 'Silver',
    swatch: '#CBD5E1',
    accent: '#F8FAFC',
    metal: '#CBD5E1',
    highlight: '#FFFFFF',
  },
  {
    id: 'coral',
    label: 'Coral',
    swatch: '#FB7185',
    accent: '#FFE4E6',
    metal: '#FB7185',
    highlight: '#FFE4E6',
    minScore: 2500,
    unlockHint: '2,500 pts',
  },
  {
    id: 'cyan',
    label: 'Cryo Glow',
    swatch: '#22D3EE',
    accent: '#ECFEFF',
    metal: '#22D3EE',
    highlight: '#ECFEFF',
    minWave: 21,
    unlockHint: 'Unlock Antarctic Drift',
  },
];

export const WAKE_OPTIONS: WakeOption[] = [
  {
    id: 'foam',
    label: 'Sea Foam',
    swatch: '#E2F6F5',
    accent: '#7DD3FC',
    foam: '#FFFFFF',
    droplet: '#7DD3FC',
    spark: '#FDE68A',
  },
  {
    id: 'gold',
    label: 'Gold Spark',
    swatch: '#FDE047',
    accent: '#F59E0B',
    foam: '#FEF9C3',
    droplet: '#FDE047',
    spark: '#F97316',
    minScore: 3000,
    unlockHint: '3,000 pts',
  },
  {
    id: 'venom',
    label: 'Bayou Mist',
    swatch: '#A3E635',
    accent: '#ECFCCB',
    foam: '#ECFCCB',
    droplet: '#A3E635',
    spark: '#D9F99D',
    minWave: 11,
    unlockHint: 'Unlock Bayou Swamp',
  },
  {
    id: 'aurora',
    label: 'Frost Star',
    swatch: '#67E8F9',
    accent: '#E0F2FE',
    foam: '#F0F9FF',
    droplet: '#38BDF8',
    spark: '#C084FC',
    minWave: 21,
    unlockHint: 'Unlock Antarctic Drift',
  },
  {
    id: 'prismatic',
    label: 'Prismatic',
    swatch: '#EC4899',
    accent: '#67E8F9',
    foam: '#FDF2F8',
    droplet: '#F472B6',
    spark: '#38BDF8',
    requiredMedal: 'chain_master',
    unlockHint: 'Reach 8x Combo',
  },
];

export function isCosmeticUnlocked(
  option: CosmeticOptionBase,
  progress: CosmeticProgress
): boolean {
  const hasScoreReq = typeof option.minScore === 'number';
  const hasWaveReq = typeof option.minWave === 'number';
  const hasMedalReq = typeof option.requiredMedal === 'string';
  if (!hasScoreReq && !hasWaveReq && !hasMedalReq) return true;
  if (hasScoreReq && progress.bestScore >= (option.minScore ?? 0)) return true;
  if (hasWaveReq && progress.bestWave >= (option.minWave ?? 1)) return true;
  if (hasMedalReq && progress.unlockedMedals?.includes(option.requiredMedal!)) return true;
  return false;
}

export function getCosmeticUnlockProgress(
  option: CosmeticOptionBase,
  progress: CosmeticProgress
): { ratio: number; text: string } | null {
  if (isCosmeticUnlocked(option, progress)) return null;
  if (typeof option.minScore === 'number' && option.minScore > 0) {
    const ratio = Math.min(1, progress.bestScore / option.minScore);
    return {
      ratio,
      text: `${progress.bestScore.toLocaleString()} / ${option.minScore.toLocaleString()}`,
    };
  }
  if (typeof option.minWave === 'number' && option.minWave > 1) {
    const ratio = Math.min(1, progress.bestWave / option.minWave);
    return {
      ratio,
      text: `Wave ${progress.bestWave} / ${option.minWave}`,
    };
  }
  if (option.requiredMedal) {
    return { ratio: 0, text: option.unlockHint ?? 'Medal' };
  }
  return null;
}

export function getNextUnlockGoal(progress: CosmeticProgress): {
  label: string;
  hint: string;
  ratio: number;
} | null {
  const all: CosmeticOptionBase[] = [
    ...SAIL_OPTIONS,
    ...HULL_OPTIONS,
    ...TRIM_OPTIONS,
    ...WAKE_OPTIONS,
    ...PENNANT_OPTIONS,
  ];
  let best: { label: string; hint: string; ratio: number } | null = null;
  for (const item of all) {
    if (isCosmeticUnlocked(item, progress)) continue;
    const prog = getCosmeticUnlockProgress(item, progress);
    if (!prog) continue;
    if (!best || prog.ratio > best.ratio) {
      best = {
        label: item.label,
        hint: item.unlockHint ?? prog.text,
        ratio: prog.ratio,
      };
    }
  }
  return best;
}

export function getHullOption(id: HullSkinId): HullOption {
  return HULL_OPTIONS.find((o) => o.id === id) ?? HULL_OPTIONS[0];
}

export function getSailOption(id: SailSkinId): SailOption {
  return SAIL_OPTIONS.find((o) => o.id === id) ?? SAIL_OPTIONS[0];
}

export function getPennantOption(id: PennantSkinId): PennantOption {
  return PENNANT_OPTIONS.find((o) => o.id === id) ?? PENNANT_OPTIONS[0];
}

export function getTrimOption(id: TrimSkinId): TrimOption {
  return TRIM_OPTIONS.find((o) => o.id === id) ?? TRIM_OPTIONS[0];
}

export function getWakeOption(id: WakeSkinId, worldId?: WorldId): WakeOption {
  const opt = WAKE_OPTIONS.find((o) => o.id === id) ?? WAKE_OPTIONS[0];
  if (opt.id === 'foam' && worldId === 'swamp') {
    return {
      ...opt,
      foam: '#ECFCCB',
      droplet: '#BEF264',
    };
  }
  if (opt.id === 'foam' && worldId === 'arctic') {
    return {
      ...opt,
      foam: '#F0F9FF',
      droplet: '#7DD3FC',
    };
  }
  return opt;
}

export function sanitizeCosmetics(
  raw: Partial<BoatCosmetics> | null | undefined,
  progress?: CosmeticProgress
): BoatCosmetics {
  const check = <T extends CosmeticOptionBase & { id: string }>(
    list: T[],
    id: unknown,
    fallback: T['id']
  ): T['id'] => {
    const found = list.find((item) => item.id === id);
    if (!found) return fallback;
    if (progress && !isCosmeticUnlocked(found, progress)) return fallback;
    return found.id;
  };

  return {
    hull: check(HULL_OPTIONS, raw?.hull, DEFAULT_COSMETICS.hull) as HullSkinId,
    sail: check(SAIL_OPTIONS, raw?.sail, DEFAULT_COSMETICS.sail) as SailSkinId,
    pennant: check(PENNANT_OPTIONS, raw?.pennant, DEFAULT_COSMETICS.pennant) as PennantSkinId,
    trim: check(TRIM_OPTIONS, raw?.trim, DEFAULT_COSMETICS.trim) as TrimSkinId,
    wake: check(WAKE_OPTIONS, raw?.wake, DEFAULT_COSMETICS.wake) as WakeSkinId,
  };
}

export function parseCosmeticsJson(
  raw: string | null | undefined,
  progress?: CosmeticProgress
): BoatCosmetics {
  if (!raw || typeof raw !== 'string') return { ...DEFAULT_COSMETICS };
  try {
    const parsed = JSON.parse(raw) as Partial<BoatCosmetics>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_COSMETICS };
    return sanitizeCosmetics(parsed, progress);
  } catch {
    return { ...DEFAULT_COSMETICS };
  }
}

export function countUnlockedCosmetics(progress: CosmeticProgress): {
  unlocked: number;
  total: number;
} {
  const all = [
    ...HULL_OPTIONS,
    ...SAIL_OPTIONS,
    ...PENNANT_OPTIONS,
    ...TRIM_OPTIONS,
    ...WAKE_OPTIONS,
  ];
  return {
    unlocked: all.filter((item) => isCosmeticUnlocked(item, progress)).length,
    total: all.length,
  };
}
