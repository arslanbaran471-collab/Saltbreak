/**
 * Universal HTML5 Game Portal & Monetization Adapter for Saltbreak.
 * Automatically bridges lifecycle, audio mute, pause/resume, high-score reporting,
 * cloud save data, and optional ad placements when hosted inside:
 *   - YouTube Playables (`window.ytgame`)
 *   - CrazyGames (`window.CrazyGames`)
 *   - Poki (`window.PokiSDK`)
 *   - GameDistribution (`window.gdsdk`)
 *   - GameMonetize (`window.sdk`)
 * Falls back silently to standalone / localStorage on itch.io, Newgrounds, or direct web hosting.
 */

import { MetaProgress } from './achievements';
import { BoatCosmetics } from './cosmetics';

export type PortalKind =
  | 'youtube'
  | 'crazygames'
  | 'poki'
  | 'gamedistribution'
  | 'gamemonetize'
  | 'standalone';

export interface AdCapabilities {
  midgame: boolean;
  rewarded: boolean;
}

export interface PortalSaveData {
  bestScore: number;
  bestWave: number;
  cosmetics?: BoatCosmetics;
  meta?: MetaProgress;
}

interface YtGameGlobal {
  game?: {
    firstFrameReady?: () => void;
    gameReady?: () => void;
    loadData?: () => Promise<string | null | undefined>;
    saveData?: (data: string) => Promise<void>;
  };
  system?: {
    isAudioEnabled?: () => boolean;
    onAudioEnabledChange?: (cb: (enabled: boolean) => void) => void;
    onPause?: (cb: () => void) => void;
    onResume?: (cb: () => void) => void;
  };
  engagement?: {
    sendScore?: (payload: { value: number }) => void;
  };
}

interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error?: unknown) => void;
}

interface CrazyGamesGlobal {
  SDK?: {
    init?: () => Promise<void>;
    game?: {
      gameplayStart?: () => void;
      gameplayStop?: () => void;
      happytime?: () => void;
    };
    ad?: {
      requestAd?: (type: 'midgame' | 'rewarded', callbacks?: CrazyGamesAdCallbacks) => void;
    };
    data?: {
      getItem?: (key: string) => string | null;
      setItem?: (key: string, value: string) => void;
    };
  };
}

interface PokiGlobal {
  init?: () => Promise<void>;
  gameLoadingFinished?: () => void;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  commercialBreak?: (onStart?: () => void) => Promise<void>;
  rewardedBreak?: (onStart?: () => void) => Promise<boolean>;
}

interface GameDistributionGlobal {
  showAd?: (adType?: 'interstitial' | 'rewarded') => Promise<unknown>;
}

interface GameMonetizeGlobal {
  showBanner?: () => void;
}

interface PortalWindow {
  ytgame?: YtGameGlobal;
  CrazyGames?: CrazyGamesGlobal;
  PokiSDK?: PokiGlobal;
  gdsdk?: GameDistributionGlobal;
  sdk?: GameMonetizeGlobal;
}

const SAVE_KEY = 'saltbreak_portal_save_v1';

/** Fair default cooldown between interstitial/midgame ads (in seconds). */
export const MIDGAME_AD_COOLDOWN_SEC = 90;

/** Pure helper: safely combines local and cloud saves without losing progress. */
export function mergeSaveData(
  local: Partial<PortalSaveData> | null | undefined,
  cloud: Partial<PortalSaveData> | null | undefined
): PortalSaveData {
  const safeNum = (v: unknown, min: number): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.floor(v) : min;

  return {
    bestScore: Math.max(safeNum(local?.bestScore, 0), safeNum(cloud?.bestScore, 0)),
    bestWave: Math.max(safeNum(local?.bestWave, 1), safeNum(cloud?.bestWave, 1)),
  };
}

/** Pure helper: parses serialized portal save JSON safely. */
export function parseSaveJson(raw: string | null | undefined): PortalSaveData | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PortalSaveData>;
    if (!parsed || typeof parsed !== 'object') return null;
    return mergeSaveData(parsed, null);
  } catch {
    return null;
  }
}

/** Pure helper: detects active hosting portal from window-like globals. */
export function detectPortal(win: PortalWindow | undefined): PortalKind {
  if (!win) return 'standalone';
  if (win.ytgame && (win.ytgame.game || win.ytgame.system)) return 'youtube';
  if (win.CrazyGames?.SDK) return 'crazygames';
  if (win.PokiSDK) return 'poki';
  if (win.gdsdk && typeof win.gdsdk.showAd === 'function') return 'gamedistribution';
  if (win.sdk && typeof win.sdk.showBanner === 'function') return 'gamemonetize';
  return 'standalone';
}

/** Pure helper: reports which ad types a portal safely exposes. */
export function getAdCapabilities(kind: PortalKind, win?: PortalWindow): AdCapabilities {
  if (kind === 'crazygames') {
    const hasAd = typeof win?.CrazyGames?.SDK?.ad?.requestAd === 'function';
    return { midgame: hasAd, rewarded: hasAd };
  }
  if (kind === 'poki') {
    return {
      midgame: typeof win?.PokiSDK?.commercialBreak === 'function',
      rewarded: typeof win?.PokiSDK?.rewardedBreak === 'function',
    };
  }
  if (kind === 'gamedistribution') {
    const hasShowAd = typeof win?.gdsdk?.showAd === 'function';
    return { midgame: hasShowAd, rewarded: hasShowAd };
  }
  if (kind === 'gamemonetize') {
    return {
      midgame: typeof win?.sdk?.showBanner === 'function',
      rewarded: false,
    };
  }
  return { midgame: false, rewarded: false };
}

/** Pure helper: decides whether an optional Second Wind rewarded revive should appear. */
export function canOfferRewardedRevive(params: {
  hasRewardedAd: boolean;
  reviveUsedThisRun: boolean;
  phase: string;
}): boolean {
  return params.phase === 'gameover' && params.hasRewardedAd && !params.reviveUsedThisRun;
}

/** Pure helper: enforces ethical pacing before showing a midgame/interstitial ad on retry. */
export function shouldShowMidgameAd(params: {
  hasMidgameAd: boolean;
  runTimeSec: number;
  wave: number;
  secondsSinceLastAd: number;
  cooldownSec?: number;
}): boolean {
  if (!params.hasMidgameAd) return false;
  const cooldown = params.cooldownSec ?? MIDGAME_AD_COOLDOWN_SEC;
  if (Number.isNaN(params.secondsSinceLastAd) || params.secondsSinceLastAd < cooldown) {
    return false;
  }
  return params.runTimeSec >= 35 || params.wave >= 2;
}

export interface PortalCallbacks {
  onAudioEnabledChange?: (enabled: boolean) => void;
  onPause?: () => void;
  onResume?: () => void;
}

export class PortalBridge {
  readonly kind: PortalKind;
  private readonly win: PortalWindow | undefined;
  private firstFrameSent = false;
  private gameReadySent = false;
  private gameplayActive = false;
  private lastSentScore = -1;

  constructor(callbacks?: PortalCallbacks) {
    this.win = typeof window !== 'undefined' ? (window as unknown as PortalWindow) : undefined;
    this.kind = detectPortal(this.win);
    this.wireSystemHooks(callbacks);
  }

  private wireSystemHooks(callbacks?: PortalCallbacks): void {
    try {
      if (this.kind === 'youtube' && this.win?.ytgame?.system) {
        const sys = this.win.ytgame.system;
        if (callbacks?.onAudioEnabledChange && sys.onAudioEnabledChange) {
          sys.onAudioEnabledChange((enabled) => {
            callbacks.onAudioEnabledChange?.(Boolean(enabled));
          });
        }
        if (callbacks?.onPause && sys.onPause) {
          sys.onPause(() => callbacks.onPause?.());
        }
        if (callbacks?.onResume && sys.onResume) {
          sys.onResume(() => callbacks.onResume?.());
        }
      } else if (this.kind === 'crazygames' && this.win?.CrazyGames?.SDK?.init) {
        this.win.CrazyGames.SDK.init().catch(() => {});
      } else if (this.kind === 'poki' && this.win?.PokiSDK?.init) {
        this.win.PokiSDK.init().catch(() => {});
      }
    } catch {
      // Never break gameplay if a portal sandbox throws
    }
  }

  getAdCapabilities(): AdCapabilities {
    return getAdCapabilities(this.kind, this.win);
  }

  /** Returns false if the host portal explicitly enforces muted audio right now. */
  isAudioEnabled(): boolean {
    try {
      if (this.kind === 'youtube' && this.win?.ytgame?.system?.isAudioEnabled) {
        return Boolean(this.win.ytgame.system.isAudioEnabled());
      }
    } catch {
      // Fallback to enabled
    }
    return true;
  }

  firstFrameReady(): void {
    if (this.firstFrameSent) return;
    this.firstFrameSent = true;
    try {
      if (this.kind === 'youtube') {
        this.win?.ytgame?.game?.firstFrameReady?.();
      }
    } catch {
      // Ignore portal hook error
    }
  }

  gameReady(): void {
    if (this.gameReadySent) return;
    this.gameReadySent = true;
    try {
      if (this.kind === 'youtube') {
        this.win?.ytgame?.game?.gameReady?.();
      } else if (this.kind === 'poki') {
        this.win?.PokiSDK?.gameLoadingFinished?.();
      }
    } catch {
      // Ignore portal hook error
    }
  }

  gameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    try {
      if (this.kind === 'crazygames') {
        this.win?.CrazyGames?.SDK?.game?.gameplayStart?.();
      } else if (this.kind === 'poki') {
        this.win?.PokiSDK?.gameplayStart?.();
      }
    } catch {
      // Ignore
    }
  }

  gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    try {
      if (this.kind === 'crazygames') {
        this.win?.CrazyGames?.SDK?.game?.gameplayStop?.();
      } else if (this.kind === 'poki') {
        this.win?.PokiSDK?.gameplayStop?.();
      }
    } catch {
      // Ignore
    }
  }

  happyTime(): void {
    try {
      if (this.kind === 'crazygames') {
        this.win?.CrazyGames?.SDK?.game?.happytime?.();
      }
    } catch {
      // Ignore
    }
  }

  /** Shows a portal midgame/interstitial ad when supported. Never blocks if unavailable. */
  async showMidgameAd(): Promise<boolean> {
    const caps = this.getAdCapabilities();
    if (!caps.midgame) return false;

    try {
      if (this.kind === 'crazygames' && this.win?.CrazyGames?.SDK?.ad?.requestAd) {
        return await new Promise<boolean>((resolve) => {
          let settled = false;
          const finish = (ok: boolean) => {
            if (settled) return;
            settled = true;
            resolve(ok);
          };
          this.win!.CrazyGames!.SDK!.ad!.requestAd!('midgame', {
            adFinished: () => finish(true),
            adError: () => finish(false),
          });
          setTimeout(() => finish(false), 15000);
        });
      }
      if (this.kind === 'poki' && this.win?.PokiSDK?.commercialBreak) {
        await this.win.PokiSDK.commercialBreak();
        return true;
      }
      if (this.kind === 'gamedistribution' && this.win?.gdsdk?.showAd) {
        await this.win.gdsdk.showAd('interstitial');
        return true;
      }
      if (this.kind === 'gamemonetize' && this.win?.sdk?.showBanner) {
        this.win.sdk.showBanner();
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  /** Shows a portal rewarded ad when supported. Returns true only when reward was granted. */
  async showRewardedAd(): Promise<boolean> {
    const caps = this.getAdCapabilities();
    if (!caps.rewarded) return false;

    try {
      if (this.kind === 'crazygames' && this.win?.CrazyGames?.SDK?.ad?.requestAd) {
        return await new Promise<boolean>((resolve) => {
          let settled = false;
          const finish = (rewarded: boolean) => {
            if (settled) return;
            settled = true;
            resolve(rewarded);
          };
          this.win!.CrazyGames!.SDK!.ad!.requestAd!('rewarded', {
            adFinished: () => finish(true),
            adError: () => finish(false),
          });
          setTimeout(() => finish(false), 30000);
        });
      }
      if (this.kind === 'poki' && this.win?.PokiSDK?.rewardedBreak) {
        return Boolean(await this.win.PokiSDK.rewardedBreak());
      }
      if (this.kind === 'gamedistribution' && this.win?.gdsdk?.showAd) {
        await this.win.gdsdk.showAd('rewarded');
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  sendScore(score: number): void {
    const clean = Math.max(0, Math.floor(score));
    if (!Number.isFinite(clean) || clean === this.lastSentScore) return;
    this.lastSentScore = clean;
    try {
      if (this.kind === 'youtube') {
        this.win?.ytgame?.engagement?.sendScore?.({ value: clean });
      }
    } catch {
      // Ignore
    }
  }

  async loadSave(): Promise<PortalSaveData | null> {
    try {
      if (this.kind === 'youtube' && this.win?.ytgame?.game?.loadData) {
        const raw = await this.win.ytgame.game.loadData();
        return parseSaveJson(raw);
      }
      if (this.kind === 'crazygames' && this.win?.CrazyGames?.SDK?.data?.getItem) {
        const raw = this.win.CrazyGames.SDK.data.getItem(SAVE_KEY);
        return parseSaveJson(raw);
      }
    } catch {
      // Ignore cloud read failure and keep local save
    }
    return null;
  }

  saveData(data: PortalSaveData): void {
    const payload: PortalSaveData = {
      bestScore: Math.max(0, Math.floor(data.bestScore)),
      bestWave: Math.max(1, Math.floor(data.bestWave)),
    };
    if (data.cosmetics) {
      payload.cosmetics = data.cosmetics;
    }
    if (data.meta) {
      payload.meta = data.meta;
    }
    const serialized = JSON.stringify(payload);
    try {
      if (this.kind === 'youtube' && this.win?.ytgame?.game?.saveData) {
        this.win.ytgame.game.saveData(serialized).catch(() => {});
      } else if (this.kind === 'crazygames' && this.win?.CrazyGames?.SDK?.data?.setItem) {
        this.win.CrazyGames.SDK.data.setItem(SAVE_KEY, serialized);
      }
    } catch {
      // Ignore cloud write failure
    }
  }
}
