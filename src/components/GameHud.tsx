import type { CSSProperties } from 'react';
import { getTranslations } from '../game/i18n';
import { getComboArcPoint, getComboTier, getWorldLocalWave } from '../game/rules';
import { ActivePowerUpSnapshot, HudSnapshot, PowerUpKind } from '../game/types';
import { BLESSING_DEFS } from '../game/upgrades';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onTouchDash: () => void;
  onTriggerBroadside: () => void;
}

function HullPip({ full }: { full: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7 shrink-0"
      aria-hidden="true"
    >
      <path
        d="M12 2.5L20 7.2v6.4c0 4.2-3.4 6.7-8 8.2-4.6-1.5-8-4-8-8.2V7.2L12 2.5z"
        fill={full ? '#E65345' : 'rgba(11, 45, 58, 0.58)'}
        stroke="#162932"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {full ? (
        <>
          <path
            d="M12 4.8L17.4 8v4.8c0 2.9-2.2 4.7-5.4 5.9V4.8z"
            fill="#F4786A"
            opacity="0.45"
          />
          <path
            d="M7.6 8.2l4.4-2.5 4.4 2.5"
            fill="none"
            stroke="#FFF1EE"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      ) : (
        <path
          d="M9 10l6 6M15 10l-6 6"
          stroke="rgba(220, 240, 240, 0.25)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function PowerUpIcon({ kind }: { kind: PowerUpKind }) {
  if (kind === 'multishot') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true">
        <circle cx="12" cy="6.5" r="3.2" />
        <circle cx="6.8" cy="16.2" r="3.2" />
        <circle cx="17.2" cy="16.2" r="3.2" />
      </svg>
    );
  }
  if (kind === 'shield') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true">
        <path d="M12 2.5L20 6.5v5.8c0 4.5-3.4 7.5-8 9.2-4.6-1.7-8-4.7-8-9.2V6.5L12 2.5z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current shrink-0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 6l6 6-6 6" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  );
}

function PowerUpStrip({
  items,
  centered = false,
}: {
  items: ActivePowerUpSnapshot[];
  centered?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <div
      className={`mt-1.5 flex flex-wrap gap-1.5 ${centered ? 'justify-center' : 'justify-start'}`}
      data-testid="active-powerups"
    >
      {items.map((item) => {
        const pct = Math.max(0, Math.min(1, item.remaining / Math.max(0.1, item.duration)));
        const meta =
          item.kind === 'multishot'
            ? { label: '3x Shot', bar: '#FB923C', text: 'text-[#FED7AA]', icon: 'text-[#FB923C]' }
            : item.kind === 'shield'
              ? { label: 'Shield', bar: '#38BDF8', text: 'text-[#E0F2FE]', icon: 'text-[#38BDF8]' }
              : { label: 'Speed', bar: '#2DD4BF', text: 'text-[#CCFBF1]', icon: 'text-[#2DD4BF]' };
        return (
          <div
            key={item.kind}
            className="min-w-[82px] px-2 py-1 rounded-md bg-[#0B2A35]/90 border border-[#162932] shadow-[0_2px_0_#162932]"
            aria-label={`${meta.label} ${Math.ceil(item.remaining)} seconds left`}
          >
            <div className={`flex items-center justify-between gap-1.5 text-[10px] font-bold tracking-wide ${meta.text} tabular-nums`}>
              <span className="inline-flex items-center gap-1">
                <span className={meta.icon}>
                  <PowerUpIcon kind={item.kind} />
                </span>
                <span>{meta.label}</span>
              </span>
              <span>{Math.ceil(item.remaining)}s</span>
            </div>
            <div className="mt-0.5 w-full h-1 rounded-full bg-[#061820] overflow-hidden">
              <div
                className="h-full origin-left transition-transform duration-75"
                style={{ transform: `scaleX(${pct})`, backgroundColor: meta.bar }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function UtilityButtons({
  muted,
  onToggleMute,
  onRestart,
  onTogglePause,
}: {
  muted: boolean;
  onToggleMute: () => void;
  onRestart: () => void;
  onTogglePause: () => void;
}) {
  return (
    <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        tabIndex={-1}
        aria-label={muted ? 'Unmute audio' : 'Mute audio'}
        title={muted ? 'Unmute (M)' : 'Mute (M)'}
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleMute();
        }}
        className="w-9 h-9 flex items-center justify-center rounded-md bg-[#0E3F50]/90 hover:bg-[#15576D] text-[#F6FBF9] border-2 border-[#162932] shadow-[0_2px_0_#162932] transition-colors cursor-pointer"
      >
        {muted ? (
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11 5L6 9H2v6h4l5 4V5z" />
            <path d="M23 9l-6 6M17 9l6 6" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11 5L6 9H2v6h4l5 4V5z" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M19 5a9.5 9.5 0 0 1 0 14" />
          </svg>
        )}
      </button>

      <button
        type="button"
        tabIndex={-1}
        aria-label="Restart game"
        title="Restart (R)"
        onClick={(e) => {
          e.currentTarget.blur();
          onRestart();
        }}
        className="w-9 h-9 flex items-center justify-center rounded-md bg-[#0E3F50]/90 hover:bg-[#15576D] text-[#F6FBF9] border-2 border-[#162932] shadow-[0_2px_0_#162932] transition-colors cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      </button>

      <button
        type="button"
        tabIndex={-1}
        aria-label="Pause game"
        title="Pause (P / Esc)"
        onClick={(e) => {
          e.currentTarget.blur();
          onTogglePause();
        }}
        className="w-9 h-9 flex items-center justify-center rounded-md bg-[#0E3F50]/90 hover:bg-[#15576D] text-[#F6FBF9] border-2 border-[#162932] shadow-[0_2px_0_#162932] transition-colors cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <rect x="6" y="4" width="4.5" height="16" rx="1" />
          <rect x="13.5" y="4" width="4.5" height="16" rx="1" />
        </svg>
      </button>
    </div>
  );
}

function ScoreCluster({ hud }: { hud: HudSnapshot }) {
  const t = getTranslations(hud.locale);
  const accent =
    hud.worldId === 'arctic' ? '#38BDF8' : hud.worldId === 'swamp' ? '#A3E635' : '#F0B446';
  const localWave = getWorldLocalWave(hud.wave);
  return (
    <div className="flex items-center gap-2.5 sm:gap-3 px-3 sm:px-4 py-1 sm:py-1.5 rounded-lg bg-[#082430]/82 border-2 border-[#162932] shadow-[0_2px_0_#162932,inset_0_1px_0_rgba(255,248,220,0.14)] leading-none">
      <div
        key={hud.score}
        className={`font-display text-2xl sm:text-[26px] lg:text-[28px] font-extrabold text-[#FFF9EC] hud-text-shadow tabular-nums tracking-tight ${
          hud.score > 0 ? 'animate-score-pop' : ''
        }`}
        data-testid="hud-score"
        aria-label={`${t.score} ${hud.score}`}
      >
        {hud.score.toLocaleString()}
      </div>
      <span
        className="w-px h-6 sm:h-7 opacity-45 shrink-0"
        style={{ backgroundColor: accent }}
        aria-hidden="true"
      />
      <div className="flex flex-col items-start text-left gap-0.5 tabular-nums">
        <span
          className="text-[9px] sm:text-[10px] font-extrabold tracking-[0.12em] uppercase"
          style={{ color: accent }}
          data-testid="hud-world"
        >
          {hud.worldName}
        </span>
        <div className="flex items-center gap-1.5">
          <span
            className="text-[11px] sm:text-xs font-extrabold tracking-wide uppercase text-[#F6FBF9]"
            data-testid="hud-wave"
          >
            {t.wave} {hud.wave}
          </span>
          <span className="hidden sm:inline-flex items-center gap-[3px]" aria-hidden="true">
            {Array.from({ length: 10 }).map((_, idx) => {
              const step = idx + 1;
              const isBoss = step === 10;
              const isMini = step === 5;
              const isDraft = step === 3 || step === 6;
              const done = step < localWave;
              const cur = step === localWave;
              return (
                <span
                  key={step}
                  className="rounded-full"
                  style={{
                    width: isBoss ? 6.5 : isMini ? 5.5 : 4.5,
                    height: isBoss ? 6.5 : isMini ? 5.5 : 4.5,
                    backgroundColor: cur
                      ? accent
                      : done
                        ? 'rgba(246, 251, 249, 0.72)'
                        : isBoss
                          ? 'rgba(230, 83, 69, 0.45)'
                          : isMini || isDraft
                            ? 'rgba(253, 224, 71, 0.36)'
                            : 'rgba(246, 251, 249, 0.18)',
                    boxShadow: cur ? `0 0 5px ${accent}` : undefined,
                  }}
                />
              );
            })}
          </span>
        </div>
      </div>
    </div>
  );
}

function BossBar({ hud }: { hud: HudSnapshot }) {
  const t = getTranslations(hud.locale);
  if (!hud.bossName || hud.bossMaxHp <= 0) return null;
  const pct = Math.max(0, Math.min(1, hud.bossHp / hud.bossMaxHp));
  const isPhase2 = pct <= 0.5 && !hud.bossName.startsWith('MINI-BOSS');
  return (
    <div
      className="w-[min(19rem,56vw)] sm:w-72 lg:w-80 px-2.5 py-1 rounded-lg bg-[#14100C]/88 border-2 border-[#162932] shadow-[0_2px_0_#162932]"
      role="meter"
      data-testid="boss-health-bar"
      aria-label={`${hud.bossName} health ${hud.bossHp} of ${hud.bossMaxHp}`}
      aria-valuemin={0}
      aria-valuemax={hud.bossMaxHp}
      aria-valuenow={hud.bossHp}
    >
      <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-extrabold tracking-wider uppercase text-[#FEF3C7] mb-0.5 tabular-nums gap-2">
        <span className="truncate inline-flex items-center gap-1.5">
          <span className="truncate">{hud.bossName}</span>
          {isPhase2 && (
            <span className="px-1.5 py-px rounded bg-[#EF4444] text-[#FFFFFF] text-[8px] tracking-widest shrink-0">
              {t.phase2}
            </span>
          )}
        </span>
        <span>
          {hud.bossHp}/{hud.bossMaxHp}
        </span>
      </div>
      <div className="w-full h-2 sm:h-2.5 rounded-full bg-[#2B1F16] overflow-hidden">
        <div
          className="h-full origin-left transition-transform duration-100"
          style={{
            transform: `scaleX(${pct})`,
            backgroundColor:
              hud.worldId === 'arctic'
                ? '#38BDF8'
                : hud.worldId === 'swamp'
                  ? '#84CC16'
                  : '#E65345',
          }}
        />
      </div>
    </div>
  );
}

const FLARE_VECTORS = [
  { dx: -22, dy: -16 },
  { dx: 0, dy: -24 },
  { dx: 22, dy: -16 },
  { dx: -26, dy: -2 },
  { dx: 26, dy: -2 },
  { dx: -16, dy: -24 },
  { dx: 16, dy: -24 },
  { dx: -10, dy: 12 },
  { dx: 10, dy: 12 },
  { dx: 0, dy: -30 },
];

function ComboMeterArc({
  combo,
  progress,
  burstSeq,
}: {
  combo: number;
  progress: number;
  burstSeq: number;
}) {
  const tier = getComboTier(combo);
  const cx = 68;
  const cy = 62;
  const r = 46;
  const clamped = Math.max(0, Math.min(1, progress));
  const start = getComboArcPoint(cx, cy, r, 0);
  const end = getComboArcPoint(cx, cy, r, 1);
  const tip = getComboArcPoint(cx, cy, r, clamped);
  const arcD = `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  const activeD =
    clamped > 0.005
      ? `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 0 1 ${tip.x.toFixed(2)} ${tip.y.toFixed(2)}`
      : '';
  const gradId = `combo-arc-grad-${tier.tier}`;

  return (
    <div
      key={`arc-pop-${burstSeq}`}
      className="relative w-[112px] h-[64px] sm:w-[136px] sm:h-[74px] pointer-events-none select-none animate-combo-arc-pop"
      data-testid="combo-meter-arc"
      data-combo={combo}
      role="meter"
      aria-label={`${combo}x combo meter`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
    >
      <svg viewBox="0 0 136 74" className="w-full h-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={tier.color} />
            <stop offset="100%" stopColor={tier.endColor} />
          </linearGradient>
        </defs>

        {/* Soft recessed harbor-slate backing plate beneath arch */}
        <path
          d={`M ${(cx - r + 1).toFixed(1)} ${cy} A ${r - 1} ${r - 1} 0 0 1 ${(cx + r - 1).toFixed(1)} ${cy} L ${(cx + r - 1).toFixed(1)} ${cy + 6} Q ${cx} ${cy + 9} ${(cx - r + 1).toFixed(1)} ${cy + 6} Z`}
          fill="rgba(7, 32, 42, 0.86)"
          stroke="#162932"
          strokeWidth="2"
        />

        {/* Sculpted outer navy rim */}
        <path
          d={arcD}
          fill="none"
          stroke="#162932"
          strokeWidth="12.5"
          strokeLinecap="round"
        />
        {/* Recessed compass track */}
        <path
          d={arcD}
          fill="none"
          stroke="rgba(16, 52, 66, 0.95)"
          strokeWidth="8"
          strokeLinecap="round"
        />

        {/* Fine brass inner hairline gauge ring */}
        <path
          d={`M ${getComboArcPoint(cx, cy, r - 9, 0).x.toFixed(1)} ${getComboArcPoint(cx, cy, r - 9, 0).y.toFixed(1)} A ${r - 9} ${r - 9} 0 0 1 ${getComboArcPoint(cx, cy, r - 9, 1).x.toFixed(1)} ${getComboArcPoint(cx, cy, r - 9, 1).y.toFixed(1)}`}
          fill="none"
          stroke="rgba(240, 180, 70, 0.35)"
          strokeWidth="1.2"
          strokeDasharray="3 4"
        />

        {/* Segment tick marks along arch */}
        {[0.14, 0.28, 0.42, 0.57, 0.71, 0.85].map((t) => {
          const p = getComboArcPoint(cx, cy, r, t);
          return (
            <circle
              key={t}
              cx={p.x}
              cy={p.y}
              r={1.15}
              fill="rgba(246, 251, 249, 0.42)"
            />
          );
        })}

        {/* Layered glowing active combo arc (zero blur filter for crisp 60fps rendering) */}
        {activeD && (
          <>
            <path
              d={activeD}
              fill="none"
              stroke={tier.color}
              strokeWidth="14"
              strokeLinecap="round"
              opacity="0.18"
            />
            <path
              d={activeD}
              fill="none"
              stroke={tier.endColor}
              strokeWidth="9.6"
              strokeLinecap="round"
              opacity="0.32"
            />
            <path
              d={activeD}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="6.2"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Pulsing 4-point glowing flare star riding the leading arc tip */}
        {clamped > 0.02 && (
          <g transform={`translate(${tip.x.toFixed(2)}, ${tip.y.toFixed(2)})`}>
            <circle r="9.5" fill={tier.color} opacity="0.28" className="animate-combo-tip" />
            <circle r="5.5" fill={tier.endColor} opacity="0.65" className="animate-combo-tip" />
            <path
              d="M 0 -6 L 1.8 -1.8 L 6 0 L 1.8 1.8 L 0 6 L -1.8 1.8 L -6 0 L -1.8 -1.8 Z"
              fill="#FFFFFF"
              className="animate-combo-tip"
            />
          </g>
        )}

        {/* Radiating particle flares bursting outward on each chained elimination */}
        <g
          key={`flares-${burstSeq}`}
          transform={`translate(${tip.x.toFixed(2)}, ${tip.y.toFixed(2)})`}
        >
          {FLARE_VECTORS.slice(0, tier.flareCount).map((vec, idx) => (
            <circle
              key={idx}
              cx="0"
              cy="0"
              r={idx % 2 === 0 ? 3.2 : 2.2}
              fill={idx % 2 === 0 ? '#FFFFFF' : tier.endColor}
              className="animate-combo-flare"
              style={
                {
                  '--fx': `${vec.dx}px`,
                  '--fy': `${vec.dy}px`,
                  animationDelay: `${idx * 16}ms`,
                } as CSSProperties
              }
            />
          ))}
        </g>

        {/* Bold multiplier readout nestled inside the compass arch */}
        <text
          x={cx}
          y="46"
          textAnchor="middle"
          className="font-display font-extrabold tabular-nums"
          style={{
            fontSize: '23px',
            fill: tier.endColor,
            stroke: '#162932',
            strokeWidth: '4px',
            paintOrder: 'stroke fill',
          }}
        >
          {combo}x
        </text>
        <text
          x={cx}
          y="59"
          textAnchor="middle"
          style={{
            fontSize: '8.5px',
            fontWeight: 800,
            letterSpacing: '0.16em',
            fill: '#F6FBF9',
            stroke: '#162932',
            strokeWidth: '2.4px',
            paintOrder: 'stroke fill',
          }}
        >
          {tier.label}
        </text>
      </svg>
    </div>
  );
}

export function GameHud({
  hud,
  onToggleMute,
  onTogglePause,
  onRestart,
  onTouchDash,
  onTriggerBroadside,
}: GameHudProps) {
  const t = getTranslations(hud.locale);
  const isCritical = hud.hp <= 1;
  const highCombo = hud.combo >= 6 && hud.phase === 'playing';
  const dashReady = hud.dashReadyRatio >= 0.99;
  const broadPct = Math.max(0, Math.min(1, hud.broadsideCharge / 100));

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      <div className="relative w-full h-full flex flex-col justify-between">
        {/* Subtle critical low-hull peripheral vignette */}
        {isCritical && (
          <div
            className="fixed inset-0 pointer-events-none"
            style={{
              boxShadow: 'inset 0 0 96px rgba(220, 62, 50, 0.42)',
            }}
            aria-hidden="true"
          />
        )}

        {/* Subtle fiery edge glow on high combos (6x–8x) */}
        {highCombo && !isCritical && (
          <div
            className="fixed inset-0 pointer-events-none transition-opacity duration-200"
            style={{
              boxShadow:
                hud.combo >= 8
                  ? 'inset 0 0 88px rgba(244, 63, 94, 0.24)'
                  : 'inset 0 0 72px rgba(249, 115, 22, 0.18)',
            }}
            aria-hidden="true"
          />
        )}

        {/* Damage hit edge flash */}
        {hud.damageFlash > 0.02 && (
          <div
            className="fixed inset-0 pointer-events-none"
            style={{
              backgroundColor: `rgba(230, 83, 69, ${hud.damageFlash * 0.24})`,
            }}
            aria-hidden="true"
          />
        )}

        {/* Medal unlocked toast notification */}
        {hud.medalToast && (
          <div
            className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-4 py-2 rounded-xl border-2 border-[#182B33] bg-[#0B2A35]/95 shadow-[0_4px_0_#162932] flex items-center gap-2.5 animate-combo-pop"
            data-testid="medal-toast"
          >
            <span
              className="w-7 h-7 rounded-full border-2 border-[#162932] flex items-center justify-center shrink-0"
              style={{ backgroundColor: hud.medalToast.accent }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#14252E]">
                <path d="M12 2l2.6 6.4L21 10l-5 4.4L17.4 21 12 17.4 6.6 21 8 14.4 3 10l6.4-1.6L12 2z" />
              </svg>
            </span>
            <div className="leading-tight">
              <div className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#FDE047]">
                {t.medalUnlocked}
              </div>
              <div className="text-xs font-extrabold text-[#F6FBF9]">
                {hud.locale === 'tr' ? hud.medalToast.nameTr : hud.medalToast.name}
              </div>
            </div>
          </div>
        )}

        {/* Ultra-slim Top HUD Ribbon (strictly above arena water on desktop/landscape) */}
        <div className="px-3 sm:px-6 lg:px-10 pt-2 sm:pt-2.5">
          {/* Mobile portrait compact top */}
          <div className="flex flex-col gap-1.5 sm:hidden">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col gap-1 min-w-0">
                <div
                  className="flex items-center gap-0.5"
                  role="meter"
                  aria-label={`Hull ${hud.hp} of ${hud.maxHp}`}
                  aria-valuemin={0}
                  aria-valuemax={hud.maxHp}
                  aria-valuenow={hud.hp}
                >
                  {Array.from({ length: hud.maxHp }).map((_, i) => (
                    <HullPip key={i} full={i < hud.hp} />
                  ))}
                </div>
                <div className="flex items-center gap-1.5 pl-0.5">
                  <span className="text-[9px] font-bold tracking-wider uppercase text-[#D8F3F0]/90 hud-text-shadow">
                    {t.dash}
                  </span>
                  <div className="w-16 h-1.5 rounded-full bg-[#092834]/75 border border-[#162932] overflow-hidden">
                    <div
                      className="h-full transition-transform duration-75 origin-left rounded-full"
                      style={{
                        transform: `scaleX(${hud.dashReadyRatio})`,
                        backgroundColor: dashReady ? '#F0B446' : '#7DD3CE',
                      }}
                    />
                  </div>
                  <div
                    className="w-14 h-1.5 rounded-full bg-[#092834]/75 border border-[#162932] overflow-hidden"
                    data-testid="broadside-bar-mobile"
                    aria-label={`Broadside charge ${hud.broadsideCharge}%`}
                  >
                    <div
                      className="h-full transition-transform duration-100 origin-left rounded-full"
                      style={{
                        transform: `scaleX(${broadPct})`,
                        backgroundColor: hud.broadsideReady ? '#FDE047' : '#FB923C',
                      }}
                    />
                  </div>
                </div>
              </div>

              <UtilityButtons
                muted={hud.muted}
                onToggleMute={onToggleMute}
                onRestart={onRestart}
                onTogglePause={onTogglePause}
              />
            </div>

            <div className="flex justify-center">
              <ScoreCluster hud={hud} />
            </div>
            <PowerUpStrip items={hud.activePowerUps} centered />
            {hud.slowedRatio > 0.02 && (
              <div className="flex justify-center">
                <div className="px-2.5 py-0.5 rounded-md bg-[#0B2A35]/90 border border-[#162932] text-[10px] font-extrabold tracking-wider uppercase text-[#86EFAC]">
                  {hud.worldId === 'arctic' ? 'Chilled' : 'Slowed'}
                </div>
              </div>
            )}
          </div>

          {/* Tablet & Desktop single slim top row (rock-solid centered Score crest) */}
          <div className="hidden sm:grid sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div className="flex items-center gap-3 min-w-0 justify-start">
              <div className="flex flex-col gap-1 shrink-0">
                <div
                  className="flex items-center gap-0.5"
                  role="meter"
                  aria-label={`Hull ${hud.hp} of ${hud.maxHp}`}
                  aria-valuemin={0}
                  aria-valuemax={hud.maxHp}
                  aria-valuenow={hud.hp}
                >
                  {Array.from({ length: hud.maxHp }).map((_, i) => (
                    <HullPip key={i} full={i < hud.hp} />
                  ))}
                </div>
                <div className="flex items-center gap-2 pl-0.5">
                  <div className="flex items-center gap-1">
                    <span className="text-[9px] font-bold tracking-wider uppercase text-[#D8F3F0]/90 hud-text-shadow">
                      {t.dash}
                    </span>
                    <div className="w-14 h-1.5 rounded-full bg-[#092834]/75 border border-[#162932] overflow-hidden">
                      <div
                        className="h-full transition-transform duration-75 origin-left rounded-full"
                        style={{
                          transform: `scaleX(${hud.dashReadyRatio})`,
                          backgroundColor: dashReady ? '#F0B446' : '#7DD3CE',
                        }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onTriggerBroadside();
                    }}
                    disabled={!hud.broadsideReady}
                    data-testid="broadside-bar-desktop"
                    aria-label={
                      hud.broadsideReady
                        ? 'Broadside ready, press E or click to fire'
                        : `Broadside charge ${hud.broadsideCharge}%`
                    }
                    className={`pointer-events-auto inline-flex items-center gap-1 ${
                      hud.broadsideReady ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <span
                      className={`text-[9px] font-extrabold tracking-wider uppercase hud-text-shadow ${
                        hud.broadsideReady ? 'text-[#FDE047]' : 'text-[#FED7AA]/90'
                      }`}
                    >
                      {hud.broadsideReady ? t.blastReady : t.blast}
                    </span>
                    <div className="w-14 h-1.5 rounded-full bg-[#092834]/75 border border-[#162932] overflow-hidden">
                      <div
                        className="h-full transition-transform duration-100 origin-left rounded-full"
                        style={{
                          transform: `scaleX(${broadPct})`,
                          backgroundColor: hud.broadsideReady ? '#FDE047' : '#FB923C',
                        }}
                      />
                    </div>
                  </button>
                </div>
              </div>
              <PowerUpStrip items={hud.activePowerUps} />
              {hud.slowedRatio > 0.02 && (
                <div
                  className="px-2 py-1 rounded-md bg-[#0B2A35]/90 border border-[#162932] shadow-[0_2px_0_#162932] min-w-[74px]"
                  data-testid="slowed-indicator"
                >
                  <div className="text-[10px] font-extrabold tracking-wider uppercase text-[#86EFAC] leading-none">
                    {hud.worldId === 'arctic' ? t.chilled : t.slowed}
                  </div>
                  <div className="mt-1 w-full h-1 rounded-full bg-[#061820] overflow-hidden">
                    <div
                      className="h-full origin-left transition-transform duration-75"
                      style={{
                        transform: `scaleX(${hud.slowedRatio})`,
                        backgroundColor: hud.worldId === 'arctic' ? '#38BDF8' : '#4ADE80',
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-center">
              <ScoreCluster hud={hud} />
            </div>

            <div className="flex justify-end">
              <UtilityButtons
                muted={hud.muted}
                onToggleMute={onToggleMute}
                onRestart={onRestart}
                onTogglePause={onTogglePause}
              />
            </div>
          </div>
        </div>

        {/* Transient Wave Announcement */}
        {hud.waveBanner && (
          <div className="mt-20 sm:mt-8 mb-auto flex justify-center px-4 text-center pointer-events-none">
            <div className="font-display text-2xl sm:text-4xl lg:text-5xl font-extrabold text-[#FDE68A] hud-text-shadow tracking-tight">
              {hud.waveBanner}
            </div>
          </div>
        )}

        {/* Bottom Perimeter: Combo Meter Arc (left) + Boss Bar (center) + Touch Dash (right) */}
        <div className="flex items-end justify-between px-3 sm:px-6 lg:px-10 pb-2 sm:pb-2.5 gap-3">
          <div className="flex items-end gap-2.5 min-w-0">
            <div className="flex flex-col items-start gap-1">
              {hud.combo > 1 && (
                <ComboMeterArc
                  combo={hud.combo}
                  progress={hud.comboProgress}
                  burstSeq={hud.comboBurstSeq}
                />
              )}
              <div className="flex items-center gap-2 text-[11px] sm:text-xs font-extrabold tracking-wider uppercase text-[#EDF9F8]/95 hud-text-shadow tabular-nums">
                <span>
                  {hud.enemiesRemaining > 0
                    ? `${hud.enemiesRemaining} ${t.left}`
                    : hud.worldId === 'arctic'
                      ? t.glacierClear
                      : hud.worldId === 'swamp'
                        ? t.bayouClear
                        : t.coveClear}
                </span>
                {hud.totalBlessings > 0 && (
                  <span
                    className="inline-flex items-center gap-1 text-[#FDE68A]"
                    data-testid="hud-blessings-count"
                  >
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5">
                      {BLESSING_DEFS.filter((b) => (hud.blessingRanks[b.id] ?? 0) > 0).map((b) => (
                        <span
                          key={b.id}
                          title={`${hud.locale === 'tr' ? b.nameTr : b.name} ${hud.blessingRanks[b.id]}/${b.maxRank}`}
                          className="w-2.5 h-2.5 rounded-sm border border-[#162932]"
                          style={{ backgroundColor: b.accent }}
                        />
                      ))}
                    </span>
                    <span className="hidden sm:inline">
                      {hud.totalBlessings} {hud.totalBlessings === 1 ? t.upgrade : t.upgrades}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 flex justify-center pb-0.5">
            <BossBar hud={hud} />
          </div>

          {/* Dedicated Touch Action Buttons (Broadside + Dash) for Phones & Tablets */}
          {hud.phase === 'playing' && (
            <div className="hidden max-lg:flex [@media(pointer:coarse)]:flex items-end gap-2 pointer-events-none shrink-0">
              {hud.broadsideReady && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="touch-broadside-btn"
                  aria-label="Fire Broadside Barrage"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onTriggerBroadside();
                  }}
                  className="pointer-events-auto relative w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full border-[3px] border-[#162932] shadow-[0_4px_0_#162932] flex flex-col items-center justify-center font-extrabold text-[10px] tracking-wider uppercase bg-[#FDE047] text-[#14252E] active:translate-y-0.5 select-none cursor-pointer shrink-0"
                >
                  Blast
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                data-testid="touch-dash-btn"
                aria-label={t.dash}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onTouchDash();
                }}
                className={`pointer-events-auto relative w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full border-[3px] border-[#162932] shadow-[0_4px_0_#162932] flex flex-col items-center justify-center font-extrabold text-[11px] sm:text-xs tracking-wider uppercase transition-transform active:translate-y-0.5 select-none overflow-hidden cursor-pointer shrink-0 ${
                  dashReady
                    ? 'bg-[#F0B446] text-[#14252E]'
                    : 'bg-[#0E3F50]/85 text-[#D8F3F0]/80'
                }`}
              >
                {!dashReady && (
                  <div
                    className="absolute inset-x-0 bottom-0 bg-[#7DD3CE]/35 transition-all duration-75"
                    style={{ height: `${Math.round(hud.dashReadyRatio * 100)}%` }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{t.dash}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
