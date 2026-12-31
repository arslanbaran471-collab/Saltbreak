import { MEDAL_DEFS } from '../game/achievements';
import { getTranslations, Locale } from '../game/i18n';
import { WorldId } from '../game/types';

import { lazy, Suspense } from 'react';
import {
  Anchor,
  BookOpen,
  Play,
  Globe2,
  Trophy,
  Volume2,
  VolumeX,
  LockKeyhole,
  Waves,
  Snowflake,
  Trees,
  Ship,
} from 'lucide-react';
import type { BoatCosmetics } from '../game/cosmetics';
import './harbor.css';

const Harbor = lazy(() => import('./Harbor'));

interface TitleOverlayProps {
  cosmetics: BoatCosmetics;
  muted: boolean;
  onMute: () => void;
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
  cosmetics,
  muted,
  onMute,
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
  const tr = locale === 'tr';
  const routes = [
    { id: 'cove', name: tr ? 'Korsan Koyu' : 'Pirate Cove', wave: 1, Icon: Waves },
    { id: 'swamp', name: tr ? 'Bataklık' : 'Bayou Swamp', wave: 11, Icon: Trees },
    { id: 'arctic', name: tr ? 'Buz Denizi' : 'Arctic Drift', wave: 21, Icon: Snowflake },
  ] as const;
  const current = routes.find((r) => r.id === worldId && bestWave >= r.wave) ?? routes[0];
  const Sound = muted ? VolumeX : Volume2;
  return (
    <div className={'harbor ' + current.id} lang={locale}>
      <Suspense fallback={null}>
        <Harbor cosmetics={cosmetics} />
      </Suspense>
      <header>
        {bestScore > 0 && (
          <strong>
            <Trophy size={18} />
            {t.best} {bestScore.toLocaleString(locale)} · {t.wave} {bestWave}
          </strong>
        )}
        <button onClick={onMute} aria-label={muted ? (tr ? 'Sesi aç' : 'Enable sound') : t.muteAll}>
          <Sound />
        </button>
        <button
          data-testid="locale-toggle-btn"
          onClick={onToggleLocale}
          aria-label={tr ? 'Switch to English' : 'Türkçeye geç'}
        >
          <Globe2 />
          {tr ? 'TR' : 'EN'}
        </button>
      </header>
      <section>
        <h1 aria-label="Saltbreak">
          <span>SALT</span>
          <span>BREAK</span>
        </h1>
        <div role="group" aria-label={t.chooseWorld} className="routes">
          {routes.map(({ id, name, wave, Icon }) => {
            const locked = wave > 1 && bestWave < wave;
            return (
              <button
                key={id}
                aria-pressed={current.id === id}
                disabled={locked}
                title={locked ? (wave === 11 ? t.unlockSwampHint : t.unlockArcticHint) : name}
                aria-label={locked ? name + ' · ' + t.wave + ' ' + wave : name}
                onClick={() => onSelectWorld(id)}
              >
                {locked ? <LockKeyhole /> : <Icon />}
                {locked ? t.wave + ' ' + wave : name}
              </button>
            );
          })}
        </div>
        <button className="sail" onClick={() => onStart(current.wave)}>
          <Play fill="currentColor" />
          {tr ? 'Denize Açıl' : 'Set Sail'}
        </button>
        <div className="tools">
          <button data-testid="open-cosmetics-btn" onClick={onOpenCosmetics}>
            <Ship />
            {t.shipyard}
          </button>
          <button data-testid="open-log-btn" onClick={onOpenLog}>
            <BookOpen />
            {t.log}
            <small>
              {medalsUnlockedCount}/{MEDAL_DEFS.length}
            </small>
          </button>
        </div>
      </section>
      <footer>
        <Anchor size={18} />
        <div>
          {[t.hintMove, t.hintDash, t.hintFire, t.hintBlast, t.hintPause].map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
        <div>
          {t.hintTouchDrag} · {t.hintTouchDash}
        </div>
      </footer>
    </div>
  );
}
