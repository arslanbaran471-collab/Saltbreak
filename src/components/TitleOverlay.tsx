import { MEDAL_DEFS } from '../game/achievements';
import { getTranslations, Locale } from '../game/i18n';
import { WorldId } from '../game/types';

interface TitleOverlayProps {
  worldId: WorldId;
  locale: Locale;
  bestScore: number;
  bestWave: number;
  medalsUnlockedCount: number;
  onSelectWorld: (id: WorldId) => void;
  onToggleLocale: () => void;
  onOpenCosmetics: () => void;
  onOpenLog: () => void;
  onStart: (startWave?: number) => void;
}

export function TitleOverlay({
  worldId,
  locale,
  bestScore,
  bestWave,
  medalsUnlockedCount,
  onSelectWorld,
  onToggleLocale,
  onOpenCosmetics,
  onOpenLog,
  onStart,
}: TitleOverlayProps) {
  const t = getTranslations(locale);
  const swampUnlocked = bestWave >= 11;
  const arcticUnlocked = bestWave >= 21;
  const isArctic = worldId === 'arctic' && arcticUnlocked;
  const isSwamp = worldId === 'swamp' && swampUnlocked;
  const accent = isArctic ? '#38BDF8' : isSwamp ? '#A3E635' : '#F0B446';

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      <div className="relative w-full h-full flex flex-col justify-between px-5 sm:px-10 lg:px-16 xl:px-24 py-4 sm:py-6 lg:py-14">
        {/* Subtle scrim strictly behind title text zone */}
        <div
          className="fixed inset-0 pointer-events-none -z-10"
          style={{
            background: isArctic
              ? 'radial-gradient(ellipse 68% 62% at 32% 48%, rgba(6, 28, 48, 0.56) 0%, rgba(6, 28, 48, 0.16) 68%, rgba(6, 28, 48, 0) 100%)'
              : isSwamp
                ? 'radial-gradient(ellipse 68% 62% at 32% 48%, rgba(12, 34, 24, 0.56) 0%, rgba(12, 34, 24, 0.16) 68%, rgba(12, 34, 24, 0) 100%)'
                : 'radial-gradient(ellipse 68% 62% at 32% 48%, rgba(7, 34, 44, 0.48) 0%, rgba(7, 34, 44, 0.14) 68%, rgba(7, 34, 44, 0) 100%)',
          }}
        />

        <div className="flex items-start justify-between shrink-0 min-h-4 gap-3">
          {bestScore > 0 ? (
            <div className="text-xs sm:text-sm font-semibold tracking-wide text-[#F0FAF9] hud-text-shadow tabular-nums">
              {t.best} {bestScore.toLocaleString()}
              <span className="mx-2" style={{ color: accent }} aria-hidden="true">
                ·
              </span>
              {t.wave} {bestWave}
            </div>
          ) : (
            <div />
          )}

          <button
            type="button"
            data-testid="locale-toggle-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleLocale();
            }}
            aria-label={`Switch language (${locale === 'en' ? 'Turkish' : 'English'})`}
            className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-md border-2 border-[#1B313B] bg-[#0B2A35]/90 hover:bg-[#134254] text-[11px] font-extrabold tracking-wider text-[#F6FBF9] shadow-[0_2px_0_#1B313B] cursor-pointer"
          >
            <span className={locale === 'en' ? 'text-[#F0B446]' : 'text-[#F6FBF9]/55'}>EN</span>
            <span className="text-[#F6FBF9]/35">/</span>
            <span className={locale === 'tr' ? 'text-[#F0B446]' : 'text-[#F6FBF9]/55'}>TR</span>
          </button>
        </div>

        {/* Portrait splits crest above the arena and controls below it; landscape bundles them left-center inside the harbor */}
        <div className="contents landscape:block landscape:max-w-xl landscape:w-auto landscape:self-start landscape:text-left landscape:my-auto landscape:pl-4 lg:landscape:pl-8">
          <div className="mt-2 sm:mt-4 mb-auto landscape:mt-0 landscape:mb-0 text-center landscape:text-left">
            <div className="mb-1 sm:mb-2 flex justify-center landscape:justify-start">
              <svg
                viewBox="0 0 420 118"
                className="w-[230px] sm:w-[300px] lg:w-[340px] xl:w-[390px] landscape:max-h-[76px] md:landscape:max-h-[96px] h-auto overflow-visible"
                role="img"
                aria-label="Saltbreak"
              >
                <g transform="translate(2, 6)">
                  <path
                    d="M0 16 L18 16 M34 16 L52 16"
                    stroke={accent}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <polygon
                    points="26,7 32,16 26,25 20,16"
                    fill={accent}
                    stroke="#1B313B"
                    strokeWidth="2"
                  />
                  <path
                    d="M64 16 L76 16"
                    stroke="rgba(244,241,232,0.5)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </g>

                <text
                  x="0"
                  y="88"
                  fill="#F6FBF9"
                  stroke={isArctic ? '#07223B' : isSwamp ? '#0F261A' : '#0B3242'}
                  strokeWidth="8"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                  style={{
                    fontFamily: '"Paytone One", "Rubik", sans-serif',
                    fontWeight: 400,
                    fontSize: '74px',
                    letterSpacing: '0.01em',
                  }}
                >
                  Saltbreak
                </text>

                <path
                  d="M2 104 Q38 97 74 104 T146 104 T218 104 T290 104"
                  fill="none"
                  stroke={accent}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <p className="text-[13px] sm:text-[15px] landscape:text-[13px] md:landscape:text-[15px] text-[#EBF9F8] leading-snug sm:leading-relaxed max-w-[32ch] sm:max-w-[38ch] mx-auto landscape:mx-0 landscape:mb-3 md:landscape:mb-4 hud-text-shadow">
              {isArctic ? t.worldDescArctic : isSwamp ? t.worldDescSwamp : t.worldDescCove}
            </p>
          </div>

          {/* 3-world selector + Play & Shipyard buttons */}
          <div className="mt-auto mb-3 sm:mb-5 landscape:mt-0 landscape:mb-0 flex flex-col items-center landscape:items-start">
            <div
              className="pointer-events-auto inline-flex flex-wrap justify-center items-center rounded-lg border-2 border-[#1B313B] bg-[#0B2A35]/90 p-1 mb-1.5 shadow-[0_3px_0_#1B313B] gap-0.5"
              role="group"
              aria-label="Choose world"
            >
              <button
                type="button"
                onClick={() => onSelectWorld('cove')}
                className={`px-3 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold tracking-wide rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  !isSwamp && !isArctic
                    ? 'bg-[#F0B446] text-[#14252E]'
                    : 'text-[#EBF9F8]/80 hover:text-white'
                }`}
              >
                Pirate Cove
              </button>
              <button
                type="button"
                disabled={!swampUnlocked}
                aria-disabled={!swampUnlocked}
                title={
                  swampUnlocked
                    ? 'Bayou Swamp (Waves 11–20)'
                    : 'Defeat Captain Ironbeard on Wave 10 to unlock'
                }
                onClick={() => {
                  if (swampUnlocked) onSelectWorld('swamp');
                }}
                className={`inline-flex items-center gap-1 px-3 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold tracking-wide rounded-md transition-colors whitespace-nowrap ${
                  !swampUnlocked
                    ? 'text-[#EBF9F8]/45 cursor-not-allowed'
                    : isSwamp
                      ? 'bg-[#A3E635] text-[#14252E] cursor-pointer'
                      : 'text-[#EBF9F8]/80 hover:text-white cursor-pointer'
                }`}
              >
                {!swampUnlocked && (
                  <svg viewBox="0 0 24 24" className="w-3 h-3 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                )}
                <span>Bayou Swamp</span>
              </button>
              <button
                type="button"
                disabled={!arcticUnlocked}
                aria-disabled={!arcticUnlocked}
                title={
                  arcticUnlocked
                    ? 'Antarctic Drift (Waves 21–30)'
                    : 'Defeat King Snapjaw on Wave 20 to unlock'
                }
                onClick={() => {
                  if (arcticUnlocked) onSelectWorld('arctic');
                }}
                className={`inline-flex items-center gap-1 px-3 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold tracking-wide rounded-md transition-colors whitespace-nowrap ${
                  !arcticUnlocked
                    ? 'text-[#EBF9F8]/45 cursor-not-allowed'
                    : isArctic
                      ? 'bg-[#38BDF8] text-[#14252E] cursor-pointer'
                      : 'text-[#EBF9F8]/80 hover:text-white cursor-pointer'
                }`}
              >
                {!arcticUnlocked && (
                  <svg viewBox="0 0 24 24" className="w-3 h-3 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                )}
                <span>Antarctic Drift</span>
              </button>
            </div>

            <div className="text-[11px] font-semibold tracking-wide text-[#FDE68A]/95 hud-text-shadow mb-3 landscape:mb-3 md:landscape:mb-4">
              {arcticUnlocked
                ? t.allWorldsUnlocked
                : swampUnlocked
                  ? t.unlockArcticHint
                  : t.unlockSwampHint}
            </div>

            <div className="pointer-events-auto flex flex-wrap landscape:flex-nowrap items-center justify-center landscape:justify-start gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStart(isArctic ? 21 : isSwamp ? 11 : 1);
                }}
                className={`inline-flex items-center justify-center gap-2.5 min-w-[140px] px-7 py-3 sm:py-3.5 text-base font-bold text-[#14252E] ${
                  isArctic
                    ? 'bg-[#38BDF8] hover:bg-[#7DD3FC]'
                    : isSwamp
                      ? 'bg-[#A3E635] hover:bg-[#BEF264]'
                      : 'bg-[#F0B446] hover:bg-[#F7C563]'
                } active:translate-y-0.5 rounded-lg border-2 border-[#1B313B] shadow-[0_4px_0_#1B313B] transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFF5D1] whitespace-nowrap shrink-0`}
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                  <path d="M6 4l15 8-15 8V4z" />
                </svg>
                <span>{t.play}</span>
              </button>

              <button
                type="button"
                data-testid="open-cosmetics-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenCosmetics();
                }}
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3 sm:py-3.5 text-sm sm:text-base font-bold text-[#F6FBF9] bg-[#0B2A35]/92 hover:bg-[#134254] active:translate-y-0.5 rounded-lg border-2 border-[#1B313B] shadow-[0_4px_0_#1B313B] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3L4 17h16L12 3z" />
                  <path d="M12 3v14" />
                  <path d="M2 20h20" />
                </svg>
                <span>{t.shipyard}</span>
              </button>

              <button
                type="button"
                data-testid="open-log-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenLog();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-3 sm:py-3.5 text-sm sm:text-base font-bold text-[#F6FBF9] bg-[#0B2A35]/92 hover:bg-[#134254] active:translate-y-0.5 rounded-lg border-2 border-[#1B313B] shadow-[0_4px_0_#1B313B] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#F0B446]" aria-hidden="true">
                  <path d="M12 2l2.6 6.4L21 10l-5 4.4L17.4 21 12 17.4 6.6 21 8 14.4 3 10l6.4-1.6L12 2z" />
                </svg>
                <span>{t.log}</span>
                <span className="text-[11px] font-extrabold text-[#FDE68A] tabular-nums">
                  {medalsUnlockedCount}/{MEDAL_DEFS.length}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Responsive control hint: touch hint on mobile/tablet/coarse pointers, keyboard on desktop */}
        <div className="shrink-0 text-[11px] sm:text-xs md:text-[13px] font-semibold text-[#EDF9F8] hud-text-shadow flex flex-wrap items-center justify-center landscape:justify-start landscape:pl-4 lg:landscape:pl-8 gap-x-2.5 gap-y-1">
          <span className="xl:hidden [@media(pointer:coarse)]:inline">{t.hintTouchDrag}</span>
          <span aria-hidden="true" className="text-[#F0B446] xl:hidden [@media(pointer:coarse)]:inline">·</span>
          <span className="xl:hidden [@media(pointer:coarse)]:inline">{t.hintTouchDash}</span>

          <span className="hidden xl:inline [@media(pointer:coarse)]:hidden">{t.hintMove}</span>
          <span aria-hidden="true" className="text-[#F0B446] hidden xl:inline [@media(pointer:coarse)]:hidden">·</span>
          <span className="hidden xl:inline [@media(pointer:coarse)]:hidden">{t.hintDash}</span>
          <span aria-hidden="true" className="text-[#F0B446] hidden xl:inline [@media(pointer:coarse)]:hidden">·</span>
          <span className="hidden xl:inline [@media(pointer:coarse)]:hidden">{t.hintFire}</span>
          <span aria-hidden="true" className="text-[#F0B446] hidden xl:inline [@media(pointer:coarse)]:hidden">·</span>
          <span className="hidden xl:inline [@media(pointer:coarse)]:hidden">{t.hintBlast}</span>
          <span aria-hidden="true" className="text-[#F0B446] hidden xl:inline [@media(pointer:coarse)]:hidden">·</span>
          <span className="hidden xl:inline [@media(pointer:coarse)]:hidden">{t.hintPause}</span>
        </div>
      </div>
    </div>
  );
}
