import { getTranslations, Locale } from '../game/i18n';
import { BlessingDef, BlessingId, BlessingRanks } from '../game/upgrades';

interface UpgradeDraftModalProps {
  wave: number;
  locale: Locale;
  choices: BlessingDef[];
  rerollsLeft: number;
  ranks: BlessingRanks;
  onSelect: (id: BlessingId) => void;
  onReroll: () => void;
}

function BlessingIcon({ id, color }: { id: BlessingId; color: string }) {
  if (id === 'twin_cannon') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7 fill-none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 17L15 7M9 19l10-10" />
        <circle cx="17.5" cy="5.5" r="2" fill={color} stroke="none" />
        <circle cx="19.5" cy="11.5" r="2" fill={color} stroke="none" />
      </svg>
    );
  }
  if (id === 'iron_hull') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7" fill={color} stroke="#182B33" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2.5L20 7v6c0 4.3-3.4 7-8 8.6C7.4 20 4 17.3 4 13V7l8-4.5z" />
      </svg>
    );
  }
  if (id === 'gale_sails') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7 fill-none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 8h11a3 3 0 1 0-3-3" />
        <path d="M2 12h16a3 3 0 1 1-3 3" />
        <path d="M4 16h7" />
      </svg>
    );
  }
  if (id === 'powder_kegs') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7" fill={color} stroke="#182B33" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2l2.6 6.4L21 10l-5 4.4L17.4 21 12 17.4 6.6 21 8 14.4 3 10l6.4-1.6L12 2z" />
      </svg>
    );
  }
  if (id === 'copper_plating') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7 fill-none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 3.5v17M3.5 12h17" opacity="0.65" />
      </svg>
    );
  }
  if (id === 'ramming_prow') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7 fill-none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 16L19 7l-4 10-4-3-7 2z" fill={color} opacity="0.3" />
        <path d="M4 16L19 7l-4 10-4-3-7 2z" />
      </svg>
    );
  }
  if (id === 'chain_shot') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7 fill-none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 17l6-10 4 8 6-9" />
        <circle cx="4" cy="17" r="2" fill={color} stroke="none" />
        <circle cx="20" cy="6" r="2" fill={color} stroke="none" />
      </svg>
    );
  }
  if (id === 'storm_wake') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7 fill-none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="5" fill={color} opacity="0.3" />
        <circle cx="12" cy="12" r="5" />
        <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
      </svg>
    );
  }
  if (id === 'fleet_reload') {
    return (
      <svg viewBox="0 0 24 24" className="w-7 h-7 fill-none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M13 3L4 14h7l-1 7 9-11h-7l1-7z" fill={color} opacity="0.3" />
        <path d="M13 3L4 14h7l-1 7 9-11h-7l1-7z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-7 h-7 fill-none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 4v7a6 6 0 0 0 12 0V4" />
      <path d="M6 8h3M15 8h3" />
    </svg>
  );
}

export function UpgradeDraftModal({
  wave,
  locale,
  choices,
  rerollsLeft,
  ranks,
  onSelect,
  onReroll,
}: UpgradeDraftModalProps) {
  const t = getTranslations(locale);
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 26, 36, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="draft-title"
      data-testid="upgrade-draft-modal"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#EFECE3] text-[#182B33] border-[3px] border-[#182B33] shadow-[0_10px_0_#182B33] p-5 sm:p-6 text-center max-h-[94vh] overflow-y-auto">
        <div className="text-[11px] font-extrabold tracking-[0.16em] uppercase text-[#C48216]">
          {t.wave} {wave} {t.waveCleared}
        </div>
        <h2
          id="draft-title"
          className="mt-1 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14252E]"
        >
          {t.captainsBlessing}
        </h2>
        <p className="mt-1 text-xs sm:text-sm font-medium text-[#4B616A]">
          {t.chooseUpgradeHint}
        </p>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
          {choices.map((def, idx) => {
            const current = ranks[def.id] ?? 0;
            const next = Math.min(def.maxRank, current + 1);
            const title = locale === 'tr' ? def.nameTr : def.name;
            const tagline = locale === 'tr' ? def.taglineTr : def.tagline;
            const stat = locale === 'tr' ? def.statLabelTr : def.statLabel;
            return (
              <button
                key={def.id}
                type="button"
                data-testid={`blessing-card-${def.id}`}
                onClick={() => onSelect(def.id)}
                className="group flex flex-col justify-between rounded-xl bg-[#FFFFFF] hover:bg-[#FFFBF0] border-[2.5px] border-[#182B33] shadow-[0_4px_0_#182B33] hover:-translate-y-0.5 active:translate-y-0.5 transition-all p-4 cursor-pointer text-left"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="w-12 h-12 rounded-xl border-2 border-[#182B33] flex items-center justify-center shrink-0"
                      style={{ backgroundColor: '#122E39' }}
                    >
                      <BlessingIcon id={def.id} color={def.accent} />
                    </div>
                    <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-[#EFECE3] border border-[#182B33]/25 text-[#182B33] tabular-nums">
                      {idx + 1}
                    </span>
                  </div>

                  <div className="mt-3 text-base font-extrabold text-[#14252E] leading-tight">
                    {title}
                  </div>
                  <p className="mt-1 text-xs text-[#4B616A] leading-snug">
                    {tagline}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#182B33]/10 flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-extrabold uppercase tracking-wide"
                    style={{
                      color:
                        def.accent === '#F0B446' || def.accent === '#FACC15'
                          ? '#B47610'
                          : def.accent === '#A3E635'
                            ? '#4D7C0F'
                            : def.accent,
                    }}
                  >
                    {stat}
                  </span>
                  <span className="text-[10px] font-bold text-[#5A7078] tabular-nums whitespace-nowrap">
                    {t.rankLabel} {next}/{def.maxRank}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex justify-center">
          <button
            type="button"
            disabled={rerollsLeft <= 0}
            data-testid="blessing-reroll-btn"
            onClick={onReroll}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border-2 text-xs font-extrabold tracking-wide transition-all ${
              rerollsLeft > 0
                ? 'bg-[#FFFFFF] hover:bg-[#FFFBF0] text-[#14252E] border-[#182B33] shadow-[0_3px_0_#182B33] active:translate-y-0.5 cursor-pointer'
                : 'bg-[#E5E0D3] text-[#7B8B90] border-[#182B33]/30 opacity-70 cursor-not-allowed'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span>
              {t.reroll} ({rerollsLeft} {t.rerollsLeft})
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
