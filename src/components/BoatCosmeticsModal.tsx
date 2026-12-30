import { useEffect, useRef, useState } from 'react';
import { MedalId } from '../game/achievements';
import {
  BoatCosmetics,
  CosmeticOptionBase,
  countUnlockedCosmetics,
  getCosmeticUnlockProgress,
  getWakeOption,
  HULL_OPTIONS,
  isCosmeticUnlocked,
  PENNANT_OPTIONS,
  SAIL_OPTIONS,
  TRIM_OPTIONS,
  WAKE_OPTIONS,
} from '../game/cosmetics';
import { getTranslations, Locale } from '../game/i18n';
import { drawBoatHullAndRig } from '../game/renderer';
import { WorldId } from '../game/types';

type SlotKey = keyof BoatCosmetics;

interface BoatCosmeticsModalProps {
  cosmetics: BoatCosmetics;
  locale: Locale;
  bestScore: number;
  bestWave: number;
  unlockedMedals: MedalId[];
  worldId: WorldId;
  onSelect: <K extends SlotKey>(slot: K, value: BoatCosmetics[K]) => void;
  onClose: () => void;
}

const SLOT_TABS: Array<{ key: SlotKey; label: string }> = [
  { key: 'hull', label: 'Hull' },
  { key: 'sail', label: 'Sail' },
  { key: 'pennant', label: 'Pennant' },
  { key: 'trim', label: 'Trim' },
  { key: 'wake', label: 'Wake' },
];

export function BoatCosmeticsModal({
  cosmetics,
  locale,
  bestScore,
  bestWave,
  unlockedMedals,
  worldId,
  onSelect,
  onClose,
}: BoatCosmeticsModalProps) {
  const [slot, setSlot] = useState<SlotKey>('hull');
  const [previewOverride, setPreviewOverride] = useState<Partial<BoatCosmetics> | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const t = getTranslations(locale);
  const progress = { bestScore, bestWave, unlockedMedals };
  const unlockedStats = countUnlockedCosmetics(progress);
  const previewCosmetics: BoatCosmetics = previewOverride
    ? { ...cosmetics, ...previewOverride }
    : cosmetics;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = 300;
      const h = 136;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // World-matched harbor water background
      ctx.fillStyle =
        worldId === 'arctic' ? '#0D446B' : worldId === 'swamp' ? '#1E4634' : '#146F82';
      ctx.fillRect(0, 0, w, h);

      // Gentle scrolling wave streaks
      ctx.strokeStyle =
        worldId === 'arctic'
          ? 'rgba(224,242,254,0.18)'
          : worldId === 'swamp'
            ? 'rgba(190,242,100,0.14)'
            : 'rgba(226,246,245,0.16)';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        const y = 22 + i * 31;
        const shift = (t * 48 + i * 52) % (w + 80);
        const x = w - shift;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 26, y - 4, x + 52, y);
        ctx.stroke();
      }

      const cx = w * 0.54;
      const cy = h * 0.5 + Math.sin(t * 2.6) * 3;
      const wakeSkin = getWakeOption(previewCosmetics.wake, worldId);

      // Animated wake ribbons & sparkles behind the hull
      for (const side of [-1, 1]) {
        ctx.strokeStyle = wakeSkin.droplet;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 28, cy + side * 14);
        ctx.quadraticCurveTo(
          cx - 72,
          cy + side * (26 + Math.sin(t * 6 + side) * 3),
          cx - 122,
          cy + side * 38
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 5; i++) {
        const prog = ((t * 0.9 + i * 0.2) % 1);
        const sx = cx - 40 - prog * 92;
        const sy = cy + Math.sin(i * 2.1 + t * 5) * (8 + prog * 18);
        const sr = (1 - prog) * 4.2;
        ctx.fillStyle = i % 2 === 0 ? wakeSkin.foam : wakeSkin.spark;
        ctx.globalAlpha = (1 - prog) * 0.85;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1, sr), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Soft cast water shadow
      ctx.save();
      ctx.translate(cx + 6, cy + 10);
      ctx.scale(2.15, 2.15);
      ctx.fillStyle = 'rgba(7, 26, 28, 0.36)';
      ctx.beginPath();
      ctx.moveTo(27, 0);
      ctx.quadraticCurveTo(8, 15.5, -19, 13);
      ctx.lineTo(-21, -13);
      ctx.quadraticCurveTo(8, -15.5, 27, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Exact live boat sprite
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(2.15, 2.15);
      drawBoatHullAndRig(ctx, previewCosmetics, t, {
        drawTurret: true,
        aimAngle: Math.sin(t * 1.1) * 0.35,
      });
      ctx.restore();

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [cosmetics, previewOverride, worldId]);

  const activeOptions: Array<CosmeticOptionBase & { id: string }> =
    slot === 'hull'
      ? HULL_OPTIONS
      : slot === 'sail'
        ? SAIL_OPTIONS
        : slot === 'pennant'
          ? PENNANT_OPTIONS
          : slot === 'trim'
            ? TRIM_OPTIONS
            : WAKE_OPTIONS;

  const currentId = cosmetics[slot];
  const previewSlotId = (previewOverride?.[slot] as string | undefined) ?? currentId;
  const selectedOpt = activeOptions.find((o) => o.id === previewSlotId);
  const accent =
    worldId === 'arctic' ? '#38BDF8' : worldId === 'swamp' ? '#A3E635' : '#F0B446';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#061820]/70"
      role="dialog"
      aria-modal="true"
      aria-label="Shipyard Boat Cosmetics"
      data-testid="cosmetics-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[436px] rounded-xl border-2 border-[#1B313B] bg-[#0B2A35] shadow-[0_8px_0_#061820] overflow-hidden text-[#F6FBF9]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#1B313B] bg-[#08212B]">
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-tight leading-none">
              {t.shipyard}
            </h2>
            <p className="text-[11px] font-semibold text-[#B9DFE0] mt-1 tabular-nums">
              {unlockedStats.unlocked}/{unlockedStats.total} {t.unlocked}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shipyard"
            className="w-8 h-8 rounded-md border border-[#1B313B] bg-[#0E3F50] hover:bg-[#15576D] flex items-center justify-center cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {/* Live Animated Boat Preview */}
        <div className="px-4 pt-3 relative">
          <div className="rounded-lg border-2 border-[#1B313B] overflow-hidden shadow-inner relative">
            <canvas
              ref={previewRef}
              className="block w-full h-[136px]"
              aria-label="Live boat cosmetic preview"
            />
            {previewOverride && (
              <div className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded bg-[#08212B]/90 border border-[#FDE68A]/50 text-[10px] font-bold text-[#FDE68A]">
                {t.previewLocked}
              </div>
            )}
          </div>
        </div>

        {/* Slot Tabs */}
        <div className="px-4 pt-3">
          <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-[#08212B] border border-[#1B313B]">
            {SLOT_TABS.map((tab) => {
              const active = slot === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setSlot(tab.key);
                    setPreviewOverride(null);
                  }}
                  className={`py-1.5 text-[11px] font-bold rounded-md transition-colors cursor-pointer ${
                    active ? 'text-[#14252E]' : 'text-[#D8F3F0]/80 hover:text-white'
                  }`}
                  style={active ? { backgroundColor: accent } : undefined}
                >
                  {t[tab.key]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Option Swatches */}
        <div className="px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[320px] overflow-y-auto nautical-scroll">
          {activeOptions.map((opt) => {
            const unlocked = isCosmeticUnlocked(opt, progress);
            const selected = opt.id === currentId;
            const prog = !unlocked ? getCosmeticUnlockProgress(opt, progress) : null;
            return (
              <button
                key={opt.id}
                type="button"
                aria-disabled={!unlocked}
                onClick={() => {
                  if (unlocked) {
                    setPreviewOverride(null);
                    onSelect(slot, opt.id as BoatCosmetics[typeof slot]);
                  } else {
                    setPreviewOverride({ [slot]: opt.id });
                  }
                }}
                data-testid={`cosmetic-${slot}-${opt.id}`}
                className={`relative flex flex-col items-start gap-1.5 p-2 rounded-lg border-2 text-left transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#124557] border-[#F0B446]'
                    : unlocked
                      ? 'bg-[#08212B] border-[#1B313B] hover:border-[#3A6B7D]'
                      : 'bg-[#071B23] border-[#152831] hover:border-[#3B5160] opacity-75'
                }`}
                style={selected ? { borderColor: accent } : undefined}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className="inline-flex items-center justify-center w-6 h-6 rounded-full border-2 border-[#162932] shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${opt.swatch} 52%, ${opt.accent} 52%)`,
                    }}
                    aria-hidden="true"
                  />
                  {!unlocked ? (
                    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#FDE68A] fill-none stroke-current" strokeWidth="2.3">
                      <rect x="4" y="11" width="16" height="10" rx="2" />
                      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                    </svg>
                  ) : selected ? (
                    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" style={{ color: accent }} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  ) : null}
                </div>
                <span className="text-[11px] font-bold leading-tight text-[#F6FBF9] truncate w-full">
                  {opt.label}
                </span>
                {!unlocked && opt.unlockHint && (
                  <div className="w-full space-y-0.5">
                    <span className="text-[9px] font-semibold text-[#FDE68A]/90 leading-tight block">
                      {prog && prog.ratio > 0 ? prog.text : opt.unlockHint}
                    </span>
                    {prog && prog.ratio > 0 && (
                      <div className="w-full h-1 rounded-full bg-[#061820] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.round(prog.ratio * 100)}%`, backgroundColor: accent }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-[#1B313B] bg-[#08212B] gap-2">
          <span className="text-[11px] font-semibold text-[#B9DFE0] truncate">
            {selectedOpt?.label}
            {previewOverride && selectedOpt?.unlockHint ? ` · ${selectedOpt.unlockHint}` : ''}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 rounded-lg border-2 border-[#1B313B] text-xs font-extrabold text-[#14252E] shadow-[0_2px_0_#1B313B] cursor-pointer"
            style={{ backgroundColor: accent }}
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
}
