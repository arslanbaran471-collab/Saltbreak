/**
 * Universal HTML5 Game Portal Adapter for Saltbreak.
 * Automatically bridges lifecycle, audio mute, pause/resume, high-score reporting,
 * and cloud save data when hosted inside:
 *   - YouTube Playables (`window.ytgame`)
 *   - CrazyGames (`window.CrazyGames`)
 *   - Poki (`window.PokiSDK`)
 * Falls back silently to standalone / localStorage on itch.io, Newgrounds, or direct web hosting.
 */

export type PortalKind = 'youtube' | 'crazygames' | 'poki' | 'standalone';

export interface PortalSaveData {
  bestScore: number;
  bestWave: number;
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

interface CrazyGamesGlobal {
  SDK?: {
    init?: () => Promise<void>;
    game?: {
      gameplayStart?: () => void;
      gameplayStop?: () => void;
      happytime?: () => void;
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
}

interface PortalWindow {
  ytgame?: YtGameGlobal;
  CrazyGames?: CrazyGamesGlobal;
  PokiSDK?: PokiGlobal;
}

const SAVE_KEY = 'saltbreak_portal_save_v1';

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
  return 'standalone';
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
    const serialized = JSON.stringify({
      bestScore: Math.max(0, Math.floor(data.bestScore)),
      bestWave: Math.max(1, Math.floor(data.bestWave)),
    });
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
