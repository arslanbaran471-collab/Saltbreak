import { useEffect, useState } from 'react';
import { LifetimeStats, MEDAL_DEFS, MedalId, RunRecord } from '../game/achievements';
import { getTranslations, Locale } from '../game/i18n';
import { WORLD_NAMES } from '../game/rules';

interface CaptainsLogModalProps {
  locale: Locale;
  unlockedMedals: MedalId[];
  topRuns: RunRecord[];
  lifetime: LifetimeStats;
  onClose: () => void;
}

export function CaptainsLogModal({
  locale,
  unlockedMedals,
  topRuns,
  lifetime,
  onClose,
}: CaptainsLogModalProps) {
  const [tab, setTab] = useState<'medals' | 'records'>('medals');
  const t = getTranslations(locale);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const unlockedSet = new Set(unlockedMedals);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#061820]/72"
      role="dialog"
      aria-modal="true"
      aria-label={t.captainsLog}
      data-testid="captains-log-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[580px] rounded-xl border-2 border-[#1B313B] bg-[#0B2A35] shadow-[0_8px_0_#061820] overflow-hidden text-[#F6FBF9] max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#1B313B] bg-[#08212B] shrink-0">
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-tight leading-none">
              {t.captainsLog}
            </h2>
            <p className="text-[11px] font-semibold text-[#B9DFE0] mt-1 tabular-nums">
              {unlockedMedals.length}/{MEDAL_DEFS.length}{' '}
              {locale === 'tr' ? 'madalya' : t.medals.toLowerCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close captain's log"
            className="w-8 h-8 rounded-md border border-[#1B313B] bg-[#0E3F50] hover:bg-[#15576D] flex items-center justify-center cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="px-4 pt-3 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#08212B] border border-[#1B313B]">
            <button
              type="button"
              onClick={() => setTab('medals')}
              className={`py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                tab === 'medals'
                  ? 'bg-[#F0B446] text-[#14252E]'
                  : 'text-[#D8F3F0]/80 hover:text-white'
              }`}
            >
              {t.medals} ({unlockedMedals.length}/{MEDAL_DEFS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('records')}
              className={`py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                tab === 'records'
                  ? 'bg-[#F0B446] text-[#14252E]'
                  : 'text-[#D8F3F0]/80 hover:text-white'
              }`}
            >
              {t.records}
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto flex-1 nautical-scroll">
          {tab === 'medals' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {MEDAL_DEFS.map((m) => {
                const earned = unlockedSet.has(m.id);
                return (
                  <div
                    key={m.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border-2 ${
                      earned
                        ? 'bg-[#124557] border-[#F0B446]/80'
                        : 'bg-[#08212B] border-[#152831] opacity-60'
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-full border-2 border-[#162932] flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: earned ? m.accent : '#1E333D' }}
                    >
                      {earned ? (
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#14252E]">
                          <path d="M12 2l2.6 6.4L21 10l-5 4.4L17.4 21 12 17.4 6.6 21 8 14.4 3 10l6.4-1.6L12 2z" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-[#94A3B8]" strokeWidth="2.4">
                          <rect x="4" y="11" width="16" height="10" rx="2" />
                          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                        </svg>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold leading-tight text-[#F6FBF9] truncate">
                        {locale === 'tr' ? m.nameTr : m.name}
                      </div>
                      <div className="mt-0.5 text-[10px] leading-snug text-[#B9DFE0]">
                        {locale === 'tr' ? m.descTr : m.desc}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F0B446] mb-2">
                  {t.lifetimeStats}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-lg bg-[#08212B] border border-[#1B313B] p-2 text-center">
                    <div className="text-[9px] font-bold uppercase text-[#B9DFE0]">{t.totalRuns}</div>
                    <div className="text-base font-extrabold tabular-nums">{lifetime.totalRuns}</div>
                  </div>
                  <div className="rounded-lg bg-[#08212B] border border-[#1B313B] p-2 text-center">
                    <div className="text-[9px] font-bold uppercase text-[#B9DFE0]">{t.totalSunk}</div>
                    <div className="text-base font-extrabold tabular-nums">{lifetime.totalSunk}</div>
                  </div>
                  <div className="rounded-lg bg-[#08212B] border border-[#1B313B] p-2 text-center">
                    <div className="text-[9px] font-bold uppercase text-[#B9DFE0]">{t.bestGrade}</div>
                    <div className="text-base font-extrabold text-[#FDE047]">{lifetime.bestGrade ?? '—'}</div>
                  </div>
                  <div className="rounded-lg bg-[#08212B] border border-[#1B313B] p-2 text-center">
                    <div className="text-[9px] font-bold uppercase text-[#B9DFE0]">{t.totalDodges}</div>
                    <div className="text-base font-extrabold tabular-nums">{lifetime.totalDodges}</div>
                  </div>
                  <div className="rounded-lg bg-[#08212B] border border-[#1B313B] p-2 text-center">
                    <div className="text-[9px] font-bold uppercase text-[#B9DFE0]">{t.kegsPopped}</div>
                    <div className="text-base font-extrabold tabular-nums">{lifetime.totalPropsTriggered}</div>
                  </div>
                  <div className="rounded-lg bg-[#08212B] border border-[#1B313B] p-2 text-center">
                    <div className="text-[9px] font-bold uppercase text-[#B9DFE0]">{t.skiffsSunk}</div>
                    <div className="text-base font-extrabold tabular-nums">{lifetime.totalSkiffsSunk}</div>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F0B446] mb-2">
                  {t.topRuns}
                </div>
                {topRuns.length === 0 ? (
                  <p className="text-xs text-[#B9DFE0] text-center py-4 bg-[#08212B] rounded-lg border border-[#1B313B]">
                    {t.noRecordsYet}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {topRuns.map((run, idx) => (
                      <div
                        key={`${run.score}-${run.timestamp}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#08212B] border border-[#1B313B] text-xs tabular-nums"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-extrabold text-[#F0B446] w-5">#{idx + 1}</span>
                          <span className="w-6 h-6 rounded border border-[#162932] flex items-center justify-center text-[11px] font-extrabold text-[#14252E] shrink-0"
                            style={{
                              backgroundColor:
                                run.grade === 'S'
                                  ? '#F0B446'
                                  : run.grade === 'A'
                                    ? '#38BDF8'
                                    : run.grade === 'B'
                                      ? '#A3E635'
                                      : '#CBD5E1',
                            }}
                          >
                            {run.grade}
                          </span>
                          <div className="truncate">
                            <span className="font-extrabold text-[#F6FBF9]">
                              {run.score.toLocaleString()}
                            </span>
                            <span className="ml-2 text-[10px] text-[#B9DFE0]">
                              {WORLD_NAMES[run.worldId]} · {t.wave} {run.wave}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-[#FDE68A] shrink-0">
                          {run.maxCombo}x
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end px-4 py-3 border-t border-[#1B313B] bg-[#08212B] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 rounded-lg border-2 border-[#1B313B] bg-[#F0B446] text-xs font-extrabold text-[#14252E] shadow-[0_2px_0_#1B313B] cursor-pointer"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
}
