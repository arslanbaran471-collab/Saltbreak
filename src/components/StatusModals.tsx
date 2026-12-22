import { HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ hud, onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(7, 32, 42, 0.58)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-xs rounded-xl bg-[#EFECE3] text-[#182B33] border-[3px] border-[#182B33] shadow-[0_8px_0_#182B33] p-6 text-center">
        <h2
          id="pause-title"
          className="font-display text-3xl font-extrabold tracking-tight text-[#14252E]"
        >
          Paused
        </h2>
        <p className="mt-1 text-xs font-semibold tracking-wider uppercase text-[#4B616A] tabular-nums">
          {hud.worldName} · Wave {hud.wave} · {hud.score.toLocaleString()}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 font-bold text-sm text-[#14252E] bg-[#F0B446] hover:bg-[#F7C563] rounded-lg border-2 border-[#182B33] shadow-[0_3px_0_#182B33] active:translate-y-0.5 transition-all cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 font-bold text-sm text-[#182B33] bg-[#FFFFFF] hover:bg-[#F6F5F0] rounded-lg border-2 border-[#182B33] cursor-pointer"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2 px-4 font-semibold text-sm text-[#4B616A] hover:text-[#14252E] rounded-lg cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: HudSnapshot;
  onRetry: () => void;
  onTitle: () => void;
}

export function GameOverModal({ hud, onRetry, onTitle }: GameOverModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(7, 32, 42, 0.64)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="w-full max-w-sm rounded-xl bg-[#EFECE3] text-[#182B33] border-[3px] border-[#182B33] shadow-[0_8px_0_#182B33] p-7 text-center">
        <h2
          id="gameover-title"
          className="font-display text-3xl font-extrabold tracking-tight text-[#14252E]"
        >
          Hull Lost
        </h2>
        <p className="mt-1 text-xs font-bold tracking-wider uppercase text-[#B9382E] tabular-nums">
          {hud.isNewBest ? 'New Best Score' : `Reached Wave ${hud.wave}`}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-lg bg-[#FFFFFF] border-2 border-[#182B33]/15 py-2.5 px-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#5A7078]">
              Score
            </div>
            <div className="mt-0.5 text-lg font-extrabold text-[#14252E] tabular-nums">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg bg-[#FFFFFF] border-2 border-[#182B33]/15 py-2.5 px-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#5A7078]">
              Best
            </div>
            <div className="mt-0.5 text-lg font-extrabold text-[#14252E] tabular-nums">
              {hud.bestScore.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg bg-[#FFFFFF] border-2 border-[#182B33]/15 py-2.5 px-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#5A7078]">
              Wave
            </div>
            <div className="mt-0.5 text-lg font-extrabold text-[#14252E] tabular-nums">
              {hud.wave}
            </div>
          </div>
        </div>

        <div className="mt-3 text-xs font-semibold text-[#5A7078] tabular-nums">
          {hud.enemiesDefeated} Cleared · {hud.beaconsCollected} Beacons · {hud.runTimeSec}s
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="w-full py-3 px-4 font-bold text-base text-[#14252E] bg-[#F0B446] hover:bg-[#F7C563] rounded-lg border-2 border-[#182B33] shadow-[0_3px_0_#182B33] active:translate-y-0.5 transition-all cursor-pointer"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2 px-4 font-semibold text-sm text-[#4B616A] hover:text-[#14252E] rounded-lg cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
