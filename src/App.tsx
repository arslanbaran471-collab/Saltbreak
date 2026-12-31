import { useEffect, useRef, useState } from 'react';
import { BoatCosmeticsModal } from './components/BoatCosmeticsModal';
import { CaptainsLogModal } from './components/CaptainsLogModal';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { UpgradeDraftModal } from './components/UpgradeDraftModal';
import { createEmptyMetaProgress } from './game/achievements';
import { BoatCosmetics, DEFAULT_COSMETICS } from './game/cosmetics';
import { GameEngine } from './game/engine';
import { HarborRenderer } from './game/renderer';
import { HudSnapshot, WorldId } from './game/types';
import { BlessingId, createEmptyBlessings } from './game/upgrades';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const rendererRef = useRef<HarborRenderer | null>(null);
  const touchOriginRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [touchStick, setTouchStick] = useState<{
    ox: number;
    oy: number;
    dx: number;
    dy: number;
  } | null>(null);

  const [cosmetics, setCosmetics] = useState<BoatCosmetics>({ ...DEFAULT_COSMETICS });
  const [cosmeticsOpen, setCosmeticsOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'title',
    worldId: 'cove',
    worldName: 'Pirate Cove',
    score: 0,
    bestScore: 0,
    bestWave: 1,
    wave: 1,
    hp: 5,
    maxHp: 5,
    combo: 1,
    maxCombo: 1,
    comboProgress: 0,
    comboBurstSeq: 0,
    dashReadyRatio: 1,
    broadsideCharge: 25,
    broadsideReady: false,
    perfectDodges: 0,
    draftChoices: [],
    draftRerollsLeft: 1,
    blessingRanks: createEmptyBlessings(),
    totalBlessings: 0,
    enemiesRemaining: 0,
    waveBanner: null,
    bossName: null,
    bossHp: 0,
    bossMaxHp: 0,
    activePowerUps: [],
    slowedRatio: 0,
    muted: false,
    sfxVolume: 0.85,
    musicVolume: 0.65,
    screenShakeEnabled: true,
    screenShakeIntensity: 1,
    autoFire: false,
    locale: 'en',
    runTimeSec: 0,
    enemiesDefeated: 0,
    beaconsCollected: 0,
    rescues: 0,
    propsTriggered: 0,
    skiffsSunk: 0,
    broadsidesFired: 0,
    unlockedMedals: [],
    newMedalsThisRun: [],
    medalToast: null,
    topRuns: [],
    lifetime: createEmptyMetaProgress().lifetime,
    runRank: null,
    isNewBest: false,
    damageFlash: 0,
    canReviveWithAd: false,
    reviveUsedThisRun: false,
    adBusy: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const engine = new GameEngine((snapshot) => setHud(snapshot));
    const renderer = new HarborRenderer();
    engineRef.current = engine;
    rendererRef.current = renderer;
    setCosmetics({ ...engine.cosmetics });

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame(1);
    }

    let cssWidth = window.innerWidth;
    let cssHeight = window.innerHeight;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      cssWidth = Math.max(1, rect.width || window.innerWidth);
      cssHeight = Math.max(1, rect.height || window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener('resize', resize);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target instanceof HTMLButtonElement && ['Enter','Space'].includes(e.code))
        || e.target instanceof HTMLInputElement) return;
      const code = e.code;
      const phase = engine.world.phase;

      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      if (code === 'KeyM') {
        engine.toggleMute();
        return;
      }

      const worldStartWave = (id: WorldId) =>
        id === 'arctic' ? 21 : id === 'swamp' ? 11 : 1;

      if (phase === 'title') {
        if (code === 'Enter' || code === 'Space') {
          engine.startGame(worldStartWave(engine.world.worldId));
        }
        return;
      }

      if (phase === 'gameover') {
        if (code === 'Enter' || code === 'Space' || code === 'KeyR') {
          void engine.restartWithOptionalAd(worldStartWave(engine.world.worldId));
        }
        return;
      }

      if (engine.draftChoices.length > 0) {
        if (code === 'Digit1' || code === 'Numpad1') {
          const c = engine.draftChoices[0];
          if (c) engine.selectBlessing(c.id);
        } else if (code === 'Digit2' || code === 'Numpad2') {
          const c = engine.draftChoices[1];
          if (c) engine.selectBlessing(c.id);
        } else if (code === 'Digit3' || code === 'Numpad3') {
          const c = engine.draftChoices[2];
          if (c) engine.selectBlessing(c.id);
        } else if (code === 'KeyR') {
          engine.rerollDraft();
        }
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        engine.togglePause();
        return;
      }

      if (code === 'KeyR') {
        engine.startGame(worldStartWave(engine.world.worldId));
        return;
      }

      if (phase !== 'playing') return;

      if (code === 'KeyW' || code === 'ArrowUp') engine.input.up = true;
      if (code === 'KeyS' || code === 'ArrowDown') engine.input.down = true;
      if (code === 'KeyA' || code === 'ArrowLeft') engine.input.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') engine.input.right = true;
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        if (!e.repeat) engine.input.dashJustPressed = true;
      }
      if (code === 'KeyE' || code === 'KeyQ') {
        if (!e.repeat) engine.input.broadsideJustPressed = true;
      }
      if (code === 'KeyF' || code === 'KeyJ') {
        engine.input.fireHeld = true;
        if (!e.repeat) engine.input.fireJustPressed = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if ((e.target instanceof HTMLButtonElement && ['Enter','Space'].includes(e.code))
        || e.target instanceof HTMLInputElement) return;
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') engine.input.up = false;
      if (code === 'KeyS' || code === 'ArrowDown') engine.input.down = false;
      if (code === 'KeyA' || code === 'ArrowLeft') engine.input.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') engine.input.right = false;
      if (code === 'KeyF' || code === 'KeyJ') engine.input.fireHeld = false;
    };

    const onBlurOrHide = () => {
      engine.clearHeldInput();
      touchOriginRef.current = null;
      setTouchStick(null);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        const rect = canvas.getBoundingClientRect();
        const pt = renderer.screenToWorld(e.clientX, e.clientY, rect);
        engine.input.pointerActive = true;
        engine.input.pointerWorldX = pt.x;
        engine.input.pointerWorldY = pt.y;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (engine.world.phase !== 'playing') return;
      engine.sound.unlock();
      if (e.pointerType === 'mouse') {
        if (e.button === 2) {
          engine.input.broadsideJustPressed = true;
          return;
        }
        const rect = canvas.getBoundingClientRect();
        const pt = renderer.screenToWorld(e.clientX, e.clientY, rect);
        engine.input.pointerActive = true;
        engine.input.pointerWorldX = pt.x;
        engine.input.pointerWorldY = pt.y;
        engine.input.fireHeld = true;
        engine.input.fireJustPressed = true;
      } else if (e.pointerType === 'touch' && touchOriginRef.current === null) {
        touchOriginRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        setTouchStick({ ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 });
        engine.input.fireHeld = true;
        engine.input.pointerActive = false;
      }
    };

    const onTouchMove = (e: PointerEvent) => {
      if (
        e.pointerType === 'touch' &&
        touchOriginRef.current &&
        e.pointerId === touchOriginRef.current.id
      ) {
        const dx = e.clientX - touchOriginRef.current.x;
        const dy = e.clientY - touchOriginRef.current.y;
        const maxDist = 48;
        const len = Math.hypot(dx, dy);
        if (len > 4) {
          const clamped = Math.min(1, len / maxDist);
          const nx = dx / len;
          const ny = dy / len;
          engine.input.touchMoveX = nx * clamped;
          engine.input.touchMoveY = ny * clamped;
          engine.input.pointerActive = false;
          setTouchStick({
            ox: touchOriginRef.current.x,
            oy: touchOriginRef.current.y,
            dx: nx * clamped * maxDist,
            dy: ny * clamped * maxDist,
          });
        } else {
          engine.input.touchMoveX = 0;
          engine.input.touchMoveY = 0;
          setTouchStick({
            ox: touchOriginRef.current.x,
            oy: touchOriginRef.current.y,
            dx: 0,
            dy: 0,
          });
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        engine.input.fireHeld = false;
      } else if (
        e.pointerType === 'touch' &&
        touchOriginRef.current &&
        e.pointerId === touchOriginRef.current.id
      ) {
        touchOriginRef.current = null;
        setTouchStick(null);
        engine.input.touchMoveX = 0;
        engine.input.touchMoveY = 0;
        engine.input.fireHeld = false;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (engine.world.phase === 'playing') {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurOrHide);
    document.addEventListener('visibilitychange', onBlurOrHide);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onTouchMove);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    let rafId = 0;
    let firstFrameNotified = false;
    let lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      engine.step(rawDt);
      if (engine.world.phase !== 'title') renderer.render(ctx, engine, cssWidth, cssHeight);
      if (!firstFrameNotified) {
        firstFrameNotified = true;
        engine.portal.firstFrameReady();
        engine.portal.gameReady();
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurOrHide);
      document.removeEventListener('visibilitychange', onBlurOrHide);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onTouchMove);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  const handleStart = (startWave?: number) => {
    const wid = engineRef.current?.world.worldId;
    const wave =
      typeof startWave === 'number'
        ? startWave
        : wid === 'arctic'
          ? 21
          : wid === 'swamp'
            ? 11
            : 1;
    setCosmeticsOpen(false);
    setLogOpen(false);
    engineRef.current?.startGame(wave);
    canvasRef.current?.focus();
  };

  const handleToggleAutoFire = () => {
    engineRef.current?.toggleAutoFire();
  };

  const handleToggleLocale = () => {
    engineRef.current?.toggleLocale();
  };

  const handleRetryWithAd = () => {
    const wid = engineRef.current?.world.worldId;
    const wave = wid === 'arctic' ? 21 : wid === 'swamp' ? 11 : 1;
    void engineRef.current?.restartWithOptionalAd(wave);
    canvasRef.current?.focus();
  };

  const handleRevive = () => {
    void engineRef.current?.requestRewardedRevive();
    canvasRef.current?.focus();
  };

  const handleSelectCosmetic = <K extends keyof BoatCosmetics>(
    slot: K,
    value: BoatCosmetics[K]
  ) => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = engine.setCosmetic(slot, value);
    setCosmetics({ ...next });
  };

  const handleSelectWorld = (worldId: WorldId) => {
    engineRef.current?.previewWorld(worldId);
  };

  const handleTogglePause = () => {
    engineRef.current?.togglePause();
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  const handleSetSfxVolume = (volume: number) => {
    engineRef.current?.setSfxVolume(volume);
  };

  const handleSetMusicVolume = (volume: number) => {
    engineRef.current?.setMusicVolume(volume);
  };

  const handleToggleScreenShake = () => {
    engineRef.current?.toggleScreenShake();
  };

  const handleSetScreenShakeIntensity = (intensity: number) => {
    engineRef.current?.setScreenShakeIntensity(intensity);
  };

  const handleReturnTitle = () => {
    engineRef.current?.returnToTitle();
  };

  const handleTouchDash = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.sound.unlock();
    engine.input.dashJustPressed = true;
  };

  const handleTriggerBroadside = () => {
    engineRef.current?.triggerBroadside();
  };

  const handleSelectBlessing = (id: BlessingId) => {
    engineRef.current?.selectBlessing(id);
    canvasRef.current?.focus();
  };

  const handleRerollDraft = () => {
    engineRef.current?.rerollDraft();
  };

  return (
    <main
      lang={hud.locale}
      className={`fixed inset-0 overflow-hidden ${
        hud.worldId === 'arctic'
          ? 'bg-[#0A2E4D]'
          : hud.worldId === 'swamp'
            ? 'bg-[#113026]'
            : 'bg-[#0B3D4E]'
      }`}
    >
      <canvas
        ref={canvasRef}
        tabIndex={0}
        data-testid="game-canvas"
        aria-label="Saltbreak arena"
        className="block w-full h-full outline-none cursor-crosshair touch-none"
      />

      {/* Tactile floating virtual thumbstick while dragging on mobile/tablet */}
      {hud.phase === 'playing' && touchStick && (
        <div
          className="fixed z-10 pointer-events-none"
          style={{
            left: touchStick.ox - 48,
            top: touchStick.oy - 48,
            width: 96,
            height: 96,
          }}
          aria-hidden="true"
        >
          <div className="w-full h-full rounded-full border-2 border-[#E2F6F5]/45 bg-[#092834]/30" />
          <div
            className="w-11 h-11 rounded-full border-2 border-[#162932] bg-[#F0B446]/85 shadow-[0_2px_0_#162932]"
            style={{
              position: 'absolute',
              left: 26 + touchStick.dx * 0.72,
              top: 26 + touchStick.dy * 0.72,
            }}
          />
        </div>
      )}

      {hud.phase === 'title' && (
        <TitleOverlay
          muted={hud.muted}
          cosmetics={cosmetics}
          onMute={handleToggleMute}
          worldId={hud.worldId}
          locale={hud.locale}
          bestScore={hud.bestScore}
          bestWave={hud.bestWave}
          medalsUnlockedCount={hud.unlockedMedals.length}
          onSelectWorld={handleSelectWorld}
          onToggleLocale={handleToggleLocale}
          onOpenCosmetics={() => {
            engineRef.current?.sound.playMenuFoley(false);
            if (engineRef.current) setCosmetics({ ...engineRef.current.cosmetics });
            setLogOpen(false);
            setCosmeticsOpen(true);
          }}
          onOpenLog={() => {
            engineRef.current?.sound.playMenuFoley(true);
            setCosmeticsOpen(false);
            setLogOpen(true);
          }}
          onStart={handleStart}
        />
      )}

      {hud.phase === 'title' && cosmeticsOpen && (
        <BoatCosmeticsModal
          cosmetics={cosmetics}
          locale={hud.locale}
          bestScore={hud.bestScore}
          bestWave={hud.bestWave}
          unlockedMedals={hud.unlockedMedals}
          worldId={hud.worldId}
          onSelect={handleSelectCosmetic}
          onClose={() => setCosmeticsOpen(false)}
        />
      )}

      {hud.phase === 'title' && logOpen && (
        <CaptainsLogModal
          locale={hud.locale}
          unlockedMedals={hud.unlockedMedals}
          topRuns={hud.topRuns}
          lifetime={hud.lifetime}
          onClose={() => setLogOpen(false)}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'gameover') && (
        <GameHud
          hud={hud}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onRestart={handleStart}
          onTouchDash={handleTouchDash}
          onTriggerBroadside={handleTriggerBroadside}
        />
      )}

      {hud.draftChoices.length > 0 && (
        <UpgradeDraftModal
          wave={hud.wave}
          locale={hud.locale}
          choices={hud.draftChoices}
          rerollsLeft={hud.draftRerollsLeft}
          ranks={hud.blessingRanks}
          onSelect={handleSelectBlessing}
          onReroll={handleRerollDraft}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={handleTogglePause}
          onRestart={handleStart}
          onTitle={handleReturnTitle}
          onSetSfxVolume={handleSetSfxVolume}
          onSetMusicVolume={handleSetMusicVolume}
          onToggleMute={handleToggleMute}
          onToggleScreenShake={handleToggleScreenShake}
          onSetScreenShakeIntensity={handleSetScreenShakeIntensity}
          onToggleAutoFire={handleToggleAutoFire}
          onToggleLocale={handleToggleLocale}
        />
      )}

      {hud.phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRetry={handleRetryWithAd}
          onRevive={handleRevive}
          onTitle={handleReturnTitle}
        />
      )}
    </main>
  );
}
