import { WorldId } from './types';
import { RunGrade } from './upgrades';

export type MedalId =
  | 'first_blood'
  | 'chain_master'
  | 'ghost_sails'
  | 'broadside_cap'
  | 'ironbeard_bane'
  | 'bayou_conqueror'
  | 'arctic_legend'
  | 'keg_chain'
  | 's_rank'
  | 'untouchable'
  | 'treasure_hunter'
  | 'crate_hoarder';

export interface MedalDef {
  id: MedalId;
  name: string;
  nameTr: string;
  desc: string;
  descTr: string;
  accent: string;
}

export const MEDAL_DEFS: MedalDef[] = [
  {
    id: 'first_blood',
    name: 'First Broadside',
    nameTr: 'İlk Yaylım',
    desc: 'Sink your first enemy vessel or beast.',
    descTr: 'İlk düşman gemisini veya yaratığını batır.',
    accent: '#F0B446',
  },
  {
    id: 'chain_master',
    name: 'Chain Master',
    nameTr: 'Zincir Ustası',
    desc: 'Reach an 8x combo multiplier.',
    descTr: '8x kombo çarpanına ulaş.',
    accent: '#F43F5E',
  },
  {
    id: 'ghost_sails',
    name: 'Ghost Sails',
    nameTr: 'Hayalet Yelken',
    desc: 'Pull off 5 Perfect Dodges in one run.',
    descTr: 'Tek seferde 5 Kusursuz Sıyrılma yap.',
    accent: '#67E8F9',
  },
  {
    id: 'broadside_cap',
    name: 'Broadside Captain',
    nameTr: 'Yaylım Kaptanı',
    desc: 'Fire 3 Harbor Broadside blasts in one run.',
    descTr: 'Tek seferde 3 Yaylım Ateşi kullan.',
    accent: '#FDE047',
  },
  {
    id: 'keg_chain',
    name: 'Powder Master',
    nameTr: 'Barut Ustası',
    desc: 'Trigger 3 sea props (kegs, pods, crystals) in one run.',
    descTr: 'Tek seferde 3 deniz nesnesi patlat.',
    accent: '#FB923C',
  },
  {
    id: 'untouchable',
    name: 'Untouchable',
    nameTr: 'Dokunulmaz',
    desc: 'Clear a wave without taking hull damage.',
    descTr: 'Hiç hasar almadan bir dalgayı tamamla.',
    accent: '#34D399',
  },
  {
    id: 'crate_hoarder',
    name: 'Quartermaster',
    nameTr: 'Levazım Subayı',
    desc: 'Collect 5 supply crates or beacons in one run.',
    descTr: 'Tek seferde 5 sandık veya fener topla.',
    accent: '#A3E635',
  },
  {
    id: 'treasure_hunter',
    name: 'Treasure Hunter',
    nameTr: 'Hazine Avcısı',
    desc: 'Sink a Golden Loot Skiff before it escapes.',
    descTr: 'Altın Hazine Gemisini kaçmadan batır.',
    accent: '#FACC15',
  },
  {
    id: 'ironbeard_bane',
    name: "Ironbeard's Bane",
    nameTr: 'Ironbeard Fatihi',
    desc: 'Defeat Captain Ironbeard and reach Wave 11.',
    descTr: 'Kaptan Ironbeard’i yen ve Dalga 11’e ulaş.',
    accent: '#E65345',
  },
  {
    id: 'bayou_conqueror',
    name: 'Bayou Conqueror',
    nameTr: 'Bataklık Fatihi',
    desc: 'Defeat King Snapjaw and reach Wave 21.',
    descTr: 'Kral Snapjaw’ı yen ve Dalga 21’e ulaş.',
    accent: '#84CC16',
  },
  {
    id: 'arctic_legend',
    name: 'Polar Legend',
    nameTr: 'Kutup Efsanesi',
    desc: 'Defeat King Nanook and reach Wave 31.',
    descTr: 'Kral Nanook’u yen ve Dalga 31’e ulaş.',
    accent: '#38BDF8',
  },
  {
    id: 's_rank',
    name: 'S-Rank Admiral',
    nameTr: 'S-Sınıfı Amiral',
    desc: 'Finish a voyage with an S Grade.',
    descTr: 'Bir seferi S notu ile tamamla.',
    accent: '#C084FC',
  },
];

export const MEDAL_MAP: Record<MedalId, MedalDef> = MEDAL_DEFS.reduce(
  (acc, m) => {
    acc[m.id] = m;
    return acc;
  },
  {} as Record<MedalId, MedalDef>
);

export interface LifetimeStats {
  totalRuns: number;
  totalSunk: number;
  totalDodges: number;
  totalPropsTriggered: number;
  totalSkiffsSunk: number;
  bestGrade: RunGrade | null;
}

export interface RunRecord {
  score: number;
  wave: number;
  worldId: WorldId;
  grade: RunGrade;
  maxCombo: number;
  timestamp: number;
}

export interface MetaProgress {
  unlockedMedals: MedalId[];
  lifetime: LifetimeStats;
  topRuns: RunRecord[];
}

export function createEmptyMetaProgress(): MetaProgress {
  return {
    unlockedMedals: [],
    lifetime: {
      totalRuns: 0,
      totalSunk: 0,
      totalDodges: 0,
      totalPropsTriggered: 0,
      totalSkiffsSunk: 0,
      bestGrade: null,
    },
    topRuns: [],
  };
}

const GRADE_ORDER: Record<RunGrade, number> = {
  C: 1,
  B: 2,
  A: 3,
  S: 4,
};

export function compareGrades(a: RunGrade | null, b: RunGrade): RunGrade {
  if (!a) return b;
  return GRADE_ORDER[b] > GRADE_ORDER[a] ? b : a;
}

export function recordTopRun(existing: RunRecord[], entry: RunRecord, limit = 5): RunRecord[] {
  const combined = existing
    .filter((r) => Number.isFinite(r.score) && r.score > 0)
    .concat([entry]);
  combined.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.wave !== a.wave) return b.wave - a.wave;
    return b.timestamp - a.timestamp;
  });
  return combined.slice(0, limit);
}

export function getRunRank(topRuns: RunRecord[], score: number): number | null {
  if (score <= 0) return null;
  const idx = topRuns.findIndex((r) => r.score === score);
  return idx >= 0 ? idx + 1 : null;
}

export function evaluateRunMedals(input: {
  enemiesDefeated: number;
  maxCombo: number;
  perfectDodges: number;
  broadsidesFired: number;
  propsTriggered: number;
  untouchableWaves: number;
  pickupsCollected: number;
  skiffsSunk: number;
  wave: number;
  grade?: RunGrade;
}): MedalId[] {
  const earned: MedalId[] = [];
  if (input.enemiesDefeated >= 1) earned.push('first_blood');
  if (input.maxCombo >= 8) earned.push('chain_master');
  if (input.perfectDodges >= 5) earned.push('ghost_sails');
  if (input.broadsidesFired >= 3) earned.push('broadside_cap');
  if (input.propsTriggered >= 3) earned.push('keg_chain');
  if (input.untouchableWaves >= 1) earned.push('untouchable');
  if (input.pickupsCollected >= 5) earned.push('crate_hoarder');
  if (input.skiffsSunk >= 1) earned.push('treasure_hunter');
  if (input.wave >= 11) earned.push('ironbeard_bane');
  if (input.wave >= 21) earned.push('bayou_conqueror');
  if (input.wave >= 31) earned.push('arctic_legend');
  if (input.grade === 'S') earned.push('s_rank');
  return earned;
}

export function sanitizeMetaProgress(raw: unknown): MetaProgress {
  const base = createEmptyMetaProgress();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<MetaProgress>;

  const validMedalIds = new Set<string>(MEDAL_DEFS.map((m) => m.id));
  const unlockedMedals = Array.isArray(obj.unlockedMedals)
    ? Array.from(
        new Set(obj.unlockedMedals.filter((id): id is MedalId => typeof id === 'string' && validMedalIds.has(id)))
      )
    : [];

  const lt = obj.lifetime;
  const safeInt = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
  const validGrades = new Set<string>(['S', 'A', 'B', 'C']);
  const bestGrade =
    lt && typeof lt.bestGrade === 'string' && validGrades.has(lt.bestGrade)
      ? (lt.bestGrade as RunGrade)
      : null;

  const lifetime: LifetimeStats = {
    totalRuns: safeInt(lt?.totalRuns),
    totalSunk: safeInt(lt?.totalSunk),
    totalDodges: safeInt(lt?.totalDodges),
    totalPropsTriggered: safeInt(lt?.totalPropsTriggered),
    totalSkiffsSunk: safeInt(lt?.totalSkiffsSunk),
    bestGrade,
  };

  const validWorlds = new Set<string>(['cove', 'swamp', 'arctic']);
  const topRuns: RunRecord[] = Array.isArray(obj.topRuns)
    ? obj.topRuns
        .filter((r): r is RunRecord => {
          return (
            Boolean(r) &&
            typeof r === 'object' &&
            typeof r.score === 'number' &&
            Number.isFinite(r.score) &&
            r.score >= 0 &&
            typeof r.wave === 'number' &&
            Number.isFinite(r.wave) &&
            r.wave >= 1 &&
            validWorlds.has(r.worldId) &&
            validGrades.has(r.grade)
          );
        })
        .map((r) => ({
          score: Math.floor(r.score),
          wave: Math.floor(r.wave),
          worldId: r.worldId,
          grade: r.grade,
          maxCombo: Math.max(1, safeInt(r.maxCombo)),
          timestamp: safeInt(r.timestamp),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
    : [];

  return { unlockedMedals, lifetime, topRuns };
}

export function mergeMetaProgress(a: MetaProgress, b: MetaProgress): MetaProgress {
  const medalSet = new Set<MedalId>([...a.unlockedMedals, ...b.unlockedMedals]);
  const bestGrade =
    a.lifetime.bestGrade && b.lifetime.bestGrade
      ? compareGrades(a.lifetime.bestGrade, b.lifetime.bestGrade)
      : a.lifetime.bestGrade ?? b.lifetime.bestGrade;
  const lifetime: LifetimeStats = {
    totalRuns: Math.max(a.lifetime.totalRuns, b.lifetime.totalRuns),
    totalSunk: Math.max(a.lifetime.totalSunk, b.lifetime.totalSunk),
    totalDodges: Math.max(a.lifetime.totalDodges, b.lifetime.totalDodges),
    totalPropsTriggered: Math.max(
      a.lifetime.totalPropsTriggered,
      b.lifetime.totalPropsTriggered
    ),
    totalSkiffsSunk: Math.max(a.lifetime.totalSkiffsSunk, b.lifetime.totalSkiffsSunk),
    bestGrade,
  };
  const seen = new Set<string>();
  const mergedRuns = [...a.topRuns, ...b.topRuns]
    .filter((r) => {
      const key = `${r.score}-${r.wave}-${r.timestamp}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((x, y) => y.score - x.score)
    .slice(0, 5);
  return {
    unlockedMedals: Array.from(medalSet),
    lifetime,
    topRuns: mergedRuns,
  };
}

export function parseMetaJson(raw: string | null | undefined): MetaProgress {
  if (!raw || typeof raw !== 'string') return createEmptyMetaProgress();
  try {
    return sanitizeMetaProgress(JSON.parse(raw));
  } catch {
    return createEmptyMetaProgress();
  }
}
