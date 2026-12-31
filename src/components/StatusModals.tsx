import { MEDAL_MAP } from '../game/achievements';
import { getNextUnlockGoal } from '../game/cosmetics';
import { getTranslations } from '../game/i18n';
import { HudSnapshot } from '../game/types';
import { BLESSING_DEFS, calculateRunGrade } from '../game/upgrades';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onSetSfxVolume: (volume: number) => void;
  onSetMusicVolume: (volume: number) => void;
  onToggleMute: () => void;
  onToggleScreenShake: () => void;
  onSetScreenShakeIntensity: (intensity: number) => void;
  onToggleAutoFire: () => void;
  onToggleLocale: () => void;
}

export function PauseModal({
  hud,
  onResume,
  onRestart,
  onTitle,
  onSetSfxVolume,
  onSetMusicVolume,
  onToggleMute,
  onToggleScreenShake,
  onSetScreenShakeIntensity,
  onToggleAutoFire,
  onToggleLocale,
}: PauseModalProps) {
  const t = getTranslations(hud.locale);
  const sfxPct = Math.round(hud.sfxVolume * 100);
  const musicPct = Math.round(hud.musicVolume * 100);
  const shakePct = Math.round(hud.screenShakeIntensity * 100);
  const shakeActive = hud.screenShakeEnabled && shakePct > 0;
  const equippedBlessings = BLESSING_DEFS.filter((b) => (hud.blessingRanks[b.id] ?? 0) > 0);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(7, 32, 42, 0.58)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-xs rounded-xl bg-[#EFECE3] text-[#182B33] border-[3px] border-[#182B33] shadow-[0_8px_0_#182B33] p-5 text-center max-h-[94vh] overflow-y-auto">
        <h2
          id="pause-title"
          className="font-display text-3xl font-extrabold tracking-tight text-[#14252E]"
        >
          {t.paused}
        </h2>
        <p className="mt-1 text-xs font-semibold tracking-wider uppercase text-[#4B616A] tabular-nums">
          {hud.worldName} · {t.wave} {hud.wave} · {hud.score.toLocaleString()}
        </p>

        {/* Granular Audio Controls */}
        <div className="mt-4 rounded-lg bg-[#FFFFFF] border-2 border-[#182B33]/15 p-3 text-left space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#4B616A]">
              {t.audioLevels}
            </span>
            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={hud.muted}
              className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                hud.muted
                  ? 'bg-[#E65345] text-[#FFFFFF] border-[#182B33]'
                  : 'bg-[#EFECE3] text-[#182B33] border-[#182B33]/25 hover:bg-[#E5E0D3]'
              }`}
              data-testid="pause-mute-toggle"
            >
              {hud.muted ? t.muted : t.muteAll}
            </button>
          </div>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-[#14252E]">
              <span className="inline-flex items-center gap-1.5">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-[#C48216]" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                </svg>
                <span>{t.soundEffects}</span>
              </span>
              <span className="tabular-nums text-[11px] font-extrabold text-[#4B616A]" data-testid="sfx-volume-value">
                {sfxPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={sfxPct}
              aria-label="Sound effects volume"
              data-testid="sfx-volume-slider"
              onChange={(e) => onSetSfxVolume(Number(e.target.value) / 100)}
              className={`volume-slider volume-slider-sfx w-full ${hud.muted ? 'opacity-50' : ''}`}
              style={{
                background: `linear-gradient(to right, #F0B446 0%, #F0B446 ${sfxPct}%, #D9D4C7 ${sfxPct}%, #D9D4C7 100%)`,
              }}
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-[#14252E]">
              <span className="inline-flex items-center gap-1.5">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-[#15748A]" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 18V5l12-2v13" />
                  <circle cx="6" cy="18" r="3" />
                  <circle cx="18" cy="16" r="3" />
                </svg>
                <span>{t.backgroundMusic}</span>
              </span>
              <span className="tabular-nums text-[11px] font-extrabold text-[#4B616A]" data-testid="music-volume-value">
                {musicPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={musicPct}
              aria-label="Background music volume"
              data-testid="music-volume-slider"
              onChange={(e) => onSetMusicVolume(Number(e.target.value) / 100)}
              className={`volume-slider volume-slider-music w-full ${hud.muted ? 'opacity-50' : ''}`}
              style={{
                background: `linear-gradient(to right, #1C889C 0%, #1C889C ${musicPct}%, #D9D4C7 ${musicPct}%, #D9D4C7 100%)`,
              }}
            />
          </label>
        </div>

        {/* Accessibility & Comfort Controls */}
        <div className="mt-2.5 rounded-lg bg-[#FFFFFF] border-2 border-[#182B33]/15 p-3 text-left space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#4B616A]">
              {t.comfort}
            </span>
            <button
              type="button"
              onClick={onToggleScreenShake}
              aria-pressed={hud.screenShakeEnabled}
              className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                hud.screenShakeEnabled
                  ? 'bg-[#1C889C] text-[#FFFFFF] border-[#182B33]'
                  : 'bg-[#EFECE3] text-[#4B616A] border-[#182B33]/25 hover:bg-[#E5E0D3]'
              }`}
              data-testid="screen-shake-toggle"
            >
              {hud.screenShakeEnabled ? t.shakeOn : t.shakeOff}
            </button>
          </div>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-[#14252E]">
              <span className="inline-flex items-center gap-1.5">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-[#B9382E]" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0" />
                  <path d="M4 7l-2 5 2 5" />
                  <path d="M20 7l2 5-2 5" />
                </svg>
                <span>{t.screenShake}</span>
              </span>
              <span className="tabular-nums text-[11px] font-extrabold text-[#4B616A]" data-testid="screen-shake-value">
                {hud.screenShakeEnabled ? `${shakePct}%` : 'Off'}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={shakePct}
              aria-label="Screen shake intensity"
              data-testid="screen-shake-slider"
              onChange={(e) => onSetScreenShakeIntensity(Number(e.target.value) / 100)}
              className={`volume-slider w-full ${shakeActive ? '' : 'opacity-50'}`}
              style={{
                background: `linear-gradient(to right, ${hud.screenShakeEnabled ? '#E65345' : '#94A3B8'} 0%, ${hud.screenShakeEnabled ? '#E65345' : '#94A3B8'} ${shakePct}%, #D9D4C7 ${shakePct}%, #D9D4C7 100%)`,
              }}
            />
          </label>

          <div className="pt-1.5 border-t border-[#182B33]/10 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#14252E]">{t.autoFire}</span>
            <button
              type="button"
              onClick={onToggleAutoFire}
              aria-pressed={hud.autoFire}
              data-testid="autofire-toggle"
              className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded border cursor-pointer transition-colors ${
                hud.autoFire
                  ? 'bg-[#1C889C] text-[#FFFFFF] border-[#182B33]'
                  : 'bg-[#EFECE3] text-[#4B616A] border-[#182B33]/25 hover:bg-[#E5E0D3]'
              }`}
            >
              {hud.autoFire ? t.autoFireOn : t.autoFireOff}
            </button>
          </div>

          <div className="pt-1.5 border-t border-[#182B33]/10 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#14252E]">{t.language}</span>
            <button
              type="button"
              onClick={onToggleLocale}
              className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded border border-[#182B33]/25 bg-[#EFECE3] hover:bg-[#E5E0D3] text-[#14252E] cursor-pointer"
            >
              {hud.locale === 'en' ? 'EN → TR' : 'TR → EN'}
            </button>
          </div>
        </div>

        {/* Active Captain's Blessings Build */}
        {equippedBlessings.length > 0 && (
          <div className="mt-2.5 rounded-lg bg-[#FFFFFF] border-2 border-[#182B33]/15 p-2.5 text-left">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#4B616A] mb-1.5">
              {t.activeUpgrades}
            </div>
            <div className="flex flex-wrap gap-1">
              {equippedBlessings.map((b) => (
                <span
                  key={b.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFECE3] border border-[#182B33]/20 text-[10px] font-bold text-[#14252E] tabular-nums"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: b.accent }} />
                  <span>{hud.locale === 'tr' ? b.nameTr : b.name}</span>
                  <span className="text-[#5A7078]">{hud.blessingRanks[b.id]}/{b.maxRank}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 font-bold text-sm text-[#14252E] bg-[#F0B446] hover:bg-[#F7C563] rounded-lg border-2 border-[#182B33] shadow-[0_3px_0_#182B33] active:translate-y-0.5 transition-all cursor-pointer"
          >
            {t.resume}
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2 px-4 font-bold text-sm text-[#182B33] bg-[#FFFFFF] hover:bg-[#F6F5F0] rounded-lg border-2 border-[#182B33] cursor-pointer"
          >
            {t.restart}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-1.5 px-4 font-semibold text-sm text-[#4B616A] hover:text-[#14252E] rounded-lg cursor-pointer"
          >
            {t.titleScreen}
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: HudSnapshot;
  onRetry: () => void;
  onRevive?: () => void;
  onTitle: () => void;
}

export function GameOverModal({ hud, onRetry, onRevive, onTitle }: GameOverModalProps) {
  const t = getTranslations(hud.locale);
  const grade = calculateRunGrade({
    wave: hud.wave,
    score: hud.score,
    maxCombo: hud.maxCombo,
    perfectDodges: hud.perfectDodges,
  });
  const gradeBg =
    grade === 'S'
      ? '#F0B446'
      : grade === 'A'
        ? '#38BDF8'
        : grade === 'B'
          ? '#A3E635'
          : '#CBD5E1';
  const nextGoal = getNextUnlockGoal({
    bestScore: hud.bestScore,
    bestWave: hud.bestWave,
    unlockedMedals: hud.unlockedMedals,
  });

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(7, 32, 42, 0.64)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="w-full max-w-sm rounded-xl bg-[#EFECE3] text-[#182B33] border-[3px] border-[#182B33] shadow-[0_8px_0_#182B33] p-5 sm:p-6 text-center max-h-[94vh] overflow-y-auto">
        <div className="flex items-center justify-center gap-3">
          <div
            className="w-11 h-11 rounded-lg border-2 border-[#182B33] shadow-[0_2px_0_#182B33] flex items-center justify-center font-display text-2xl font-extrabold text-[#14252E]"
            style={{ backgroundColor: gradeBg }}
            data-testid="gameover-grade"
            aria-label={`Run grade ${grade}`}
          >
            {grade}
          </div>
          <div className="text-left">
            <h2
              id="gameover-title"
              className="font-display text-3xl font-extrabold tracking-tight text-[#14252E] leading-none"
            >
              {t.hullLost}
            </h2>
            <p className="mt-1 text-[11px] font-bold tracking-wider uppercase text-[#B9382E] tabular-nums">
              {hud.isNewBest ? t.newBestScore : `${hud.worldName} · ${t.wave} ${hud.wave}`}
              {hud.runRank ? ` · #${hud.runRank} ${t.allTimeRank}` : ''}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-[#FFFFFF] border-2 border-[#182B33]/15 py-2.5 px-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#5A7078]">
              {t.score}
            </div>
            <div className="mt-0.5 text-lg font-extrabold text-[#14252E] tabular-nums">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg bg-[#FFFFFF] border-2 border-[#182B33]/15 py-2.5 px-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#5A7078]">
              {t.best}
            </div>
            <div className="mt-0.5 text-lg font-extrabold text-[#14252E] tabular-nums">
              {hud.bestScore.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg bg-[#FFFFFF] border-2 border-[#182B33]/15 py-2.5 px-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#5A7078]">
              {t.wave}
            </div>
            <div className="mt-0.5 text-lg font-extrabold text-[#14252E] tabular-nums">
              {hud.wave}
            </div>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-[#FFFFFF]/75 border border-[#182B33]/15 py-1.5 px-2">
            <div className="text-[9px] font-bold uppercase tracking-wider text-[#5A7078]">
              {t.maxCombo}
            </div>
            <div className="text-sm font-extrabold text-[#14252E] tabular-nums">
              {hud.maxCombo}x
            </div>
          </div>
          <div className="rounded-lg bg-[#FFFFFF]/75 border border-[#182B33]/15 py-1.5 px-2">
            <div className="text-[9px] font-bold uppercase tracking-wider text-[#5A7078]">
              {t.dodges}
            </div>
            <div className="text-sm font-extrabold text-[#14252E] tabular-nums">
              {hud.perfectDodges}
            </div>
          </div>
          <div className="rounded-lg bg-[#FFFFFF]/75 border border-[#182B33]/15 py-1.5 px-2">
            <div className="text-[9px] font-bold uppercase tracking-wider text-[#5A7078]">
              {t.upgrades}
            </div>
            <div className="text-sm font-extrabold text-[#14252E] tabular-nums">
              {hud.totalBlessings}
            </div>
          </div>
        </div>

        {hud.newMedalsThisRun.length > 0 && (
          <div className="mt-3 rounded-lg bg-[#0B2A35] border-2 border-[#182B33] p-2.5 text-left">
            <div className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#FDE047] mb-1">
              {t.newMedals}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {hud.newMedalsThisRun.map((id) => {
                const m = MEDAL_MAP[id];
                if (!m) return null;
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#124557] text-[10px] font-bold text-[#F6FBF9]"
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.accent }} />
                    {hud.locale === 'tr' ? m.nameTr : m.name}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {nextGoal && nextGoal.ratio > 0 && (
          <div className="mt-2.5 rounded-lg bg-[#FFFFFF] border border-[#182B33]/15 px-3 py-2 text-left">
            <div className="flex items-center justify-between text-[10px] font-bold text-[#4B616A]">
              <span className="uppercase tracking-wider">{t.nextGoal}: {nextGoal.label}</span>
              <span className="tabular-nums">{Math.round(nextGoal.ratio * 100)}%</span>
            </div>
            <div className="mt-1 w-full h-1.5 rounded-full bg-[#D9D4C7] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#F0B446]"
                style={{ width: `${Math.round(nextGoal.ratio * 100)}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-2.5 text-xs font-semibold text-[#5A7078] tabular-nums">
          {hud.enemiesDefeated} {t.cleared} · {hud.beaconsCollected} {t.beacons}
          {hud.rescues > 0 && ` · ${hud.rescues} ${t.rescues}`} · {hud.runTimeSec}s
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          {hud.canReviveWithAd && onRevive && (
            <button
              type="button"
              disabled={hud.adBusy}
              onClick={onRevive}
              data-testid="rewarded-revive-btn"
              className="w-full py-2.5 px-4 font-bold text-sm text-[#FFFFFF] bg-[#1C889C] hover:bg-[#15748A] disabled:opacity-60 rounded-lg border-2 border-[#182B33] shadow-[0_3px_0_#182B33] active:translate-y-0.5 transition-all cursor-pointer"
            >
              {hud.adBusy ? t.loadingAd : t.watchAdRevive}
            </button>
          )}
          <button
            type="button"
            data-start="true"
            disabled={hud.adBusy}
            onClick={onRetry}
            className="w-full py-3 px-4 font-bold text-base text-[#14252E] bg-[#F0B446] hover:bg-[#F7C563] disabled:opacity-60 rounded-lg border-2 border-[#182B33] shadow-[0_3px_0_#182B33] active:translate-y-0.5 transition-all cursor-pointer"
          >
            {hud.adBusy ? t.pleaseWait : t.playAgain}
          </button>
          <button
            type="button"
            disabled={hud.adBusy}
            onClick={onTitle}
            className="w-full py-2 px-4 font-semibold text-sm text-[#4B616A] hover:text-[#14252E] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            {t.titleScreen}
          </button>
        </div>
      </div>
    </div>
  );
}
