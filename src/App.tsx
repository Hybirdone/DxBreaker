import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Cloud,
  Crosshair,
  Heart,
  Infinity as InfinityIcon,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActiveModal, GameModals } from './components/GameModals';
import {
  OfflineIndicator,
  PWAAutoPrompt,
  PWAInstallButton,
} from './components/PWAInstallBanner';
import { auth, googleProvider } from './firebase';
import { useViewportLayout } from './hooks/useViewportLayout';
import { ACHIEVEMENTS, SKINS } from './game/catalog';
import {
  fetchTopLeaderboard,
  loadCloudProfile,
  loadLocalProfile,
  mergeProfiles,
  sanitizeProfile,
  saveCloudProfile,
  saveLocalProfile,
  submitLeaderboardScore,
} from './game/cloudSave';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  DxBallEngine,
  LIVES_PER_LEVEL,
} from './game/engine';
import { LEVELS } from './game/levels';
import { soundEngine } from './game/sound';
import {
  AchievementDef,
  GameMode,
  GameSettings,
  HudSnapshot,
  LeaderboardEntry,
  PlayerProfile,
  SkinId,
} from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DxBallEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadLocalProfile());
  const profileRef = useRef<PlayerProfile>(profile);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  // Lightweight in-memory run accumulators so brick breaks NEVER trigger React/localStorage spikes!
  const runAccumRef = useRef({
    bricksBroken: 0,
    powerUpsCaught: 0,
    tntExploded: false,
    maxCombo: 0,
  });

  const [user, setUser] = useState<User | null>(null);
  const userRef = useRef<User | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [showIOSGuideManual, setShowIOSGuideManual] = useState(false);
  const { isTouchDevice, isLandscapeShort, isFullscreen, canFullscreen, toggleFullscreen } =
    useViewportLayout();
  const [selectedMode, setSelectedMode] = useState<GameMode>('campaign');
  const [selectedStartLevel, setSelectedStartLevel] = useState<number>(0);

  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudMessage, setCloudMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);

  const [achievementToast, setAchievementToast] = useState<AchievementDef | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    gameState: 'TITLE_MENU',
    mode: 'campaign',
    score: 0,
    p2Score: 0,
    highScore: profile.highScore,
    levelIndex: 0,
    totalLevels: LEVELS.length,
    levelName: LEVELS[0].name,
    brickRows: LEVELS[0].rows,
    lives: LIVES_PER_LEVEL,
    p2Lives: LIVES_PER_LEVEL,
    winner2p: 0,
    bricksRemaining: 0,
    bricksTotal: 0,
    totalBricksBroken: 0,
    levelScore: 0,
    runCreditsEarned: 0,
    comboCount: 0,
    maxRunCombo: 0,
    isNewHighScore: false,
    timers: {
      wide: 0,
      shrink: 0,
      fireball: 0,
      laser: 0,
      slow: 0,
      magnet: 0,
      lightning: 0,
      shield: 0,
      megaball: 0,
    },
    ballStuck: true,
    fps: 60,
  }));

  const showAchievementToast = useCallback((ach: AchievementDef) => {
    setAchievementToast(ach);
    soundEngine.playAchievement();
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setAchievementToast(null);
    }, 3400);
  }, []);

  const persistProfile = useCallback(
    async (next: PlayerProfile, alsoSubmitLeaderboard = false, levelReached = 1) => {
      const clean = sanitizeProfile(next);
      setProfile(clean);
      profileRef.current = clean;
      saveLocalProfile(clean);
      engineRef.current?.setExternalHighScore(clean.highScore);

      const currentUser = userRef.current;
      if (currentUser && currentUser.emailVerified) {
        try {
          setCloudSyncing(true);
          await saveCloudProfile(currentUser.uid, clean);
          if (alsoSubmitLeaderboard && clean.highScore > 0) {
            await submitLeaderboardScore(
              currentUser.uid,
              clean.displayName,
              clean.highScore,
              Math.max(clean.highestLevel, levelReached),
              clean.settings.difficulty
            );
          }
          setLastSyncedAt(
            new Date().toLocaleTimeString('tr-TR', {
              hour: '2-digit',
              minute: '2-digit',
            })
          );
          setCloudMessage(null);
        } catch (err) {
          console.error('Bulut kaydetme hatası:', err);
          setCloudMessage('Bulut senkronizasyonu sırasında hata oluştu.');
        } finally {
          setCloudSyncing(false);
        }
      }
    },
    []
  );

  const checkAchievementsHot = useCallback(
    (snapshot: HudSnapshot) => {
      const cur = profileRef.current;
      const accum = runAccumRef.current;
      const totalBricks = cur.totalBricksBroken + accum.bricksBroken;
      const totalCapsules = cur.totalPowerUpsCaught + accum.powerUpsCaught;
      const bestCombo = Math.max(cur.maxCombo, accum.maxCombo);
      const bestScore = Math.max(cur.highScore, snapshot.score);

      const unlocked = new Set(cur.unlockedAchievements);
      let newlyUnlocked: AchievementDef | null = null;
      let bonusCredits = 0;

      const tryGrant = (id: string, condition: boolean) => {
        if (!condition || unlocked.has(id)) return;
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (!def) return;
        unlocked.add(id);
        bonusCredits += def.rewardCredits;
        newlyUnlocked = def;
      };

      tryGrant('first_spark', totalBricks >= 25);
      tryGrant('brick_crusher', totalBricks >= 250);
      tryGrant('combo_5', bestCombo >= 6);
      tryGrant('combo_12', bestCombo >= 12);
      tryGrant('tnt_master', accum.tntExploded);
      tryGrant('capsule_hunter', totalCapsules >= 15);
      tryGrant('score_1000', bestScore >= 1000);

      if (newlyUnlocked) {
        const updated = sanitizeProfile({
          ...cur,
          credits: cur.credits + bonusCredits,
          unlockedAchievements: Array.from(unlocked),
        });
        setProfile(updated);
        profileRef.current = updated;
        saveLocalProfile(updated);
        showAchievementToast(newlyUnlocked);
      }
    },
    [showAchievementToast]
  );

  const flushRunStatsToProfile = useCallback(
    (
      snapshot: HudSnapshot,
      opts: {
        isLevelClear?: boolean;
        isVictory?: boolean;
        isRunEnd?: boolean;
      }
    ) => {
      const cur = profileRef.current;
      const accum = runAccumRef.current;

      const unlocked = new Set(cur.unlockedAchievements);
      let bonusCredits = 0;
      if (opts.isVictory && !unlocked.has('galactic_champion')) {
        const def = ACHIEVEMENTS.find((a) => a.id === 'galactic_champion');
        if (def) {
          unlocked.add(def.id);
          bonusCredits += def.rewardCredits;
          showAchievementToast(def);
        }
      }

      const nextLevel =
        opts.isLevelClear && snapshot.mode === 'campaign'
          ? Math.min(LEVELS.length, snapshot.levelIndex + 2)
          : opts.isVictory && snapshot.mode === 'campaign'
            ? LEVELS.length
            : cur.highestLevel;

      const levelBonus = opts.isLevelClear ? 15 : opts.isVictory ? 35 : 0;
      const brickCredits = Math.floor(accum.bricksBroken / 5);

      const updated = sanitizeProfile({
        ...cur,
        highScore:
          snapshot.mode === 'versus2p'
            ? cur.highScore
            : Math.max(cur.highScore, snapshot.score),
        highestLevel: Math.max(cur.highestLevel, nextLevel),
        totalBricksBroken: cur.totalBricksBroken + accum.bricksBroken,
        totalPowerUpsCaught: cur.totalPowerUpsCaught + accum.powerUpsCaught,
        totalGamesPlayed: cur.totalGamesPlayed + (opts.isRunEnd ? 1 : 0),
        maxCombo: Math.max(cur.maxCombo, accum.maxCombo),
        credits: cur.credits + levelBonus + brickCredits + bonusCredits,
        unlockedAchievements: Array.from(unlocked),
      });

      runAccumRef.current = {
        bricksBroken: 0,
        powerUpsCaught: 0,
        tntExploded: false,
        maxCombo: 0,
      };

      persistProfile(updated, true, snapshot.levelIndex + 1);
    },
    [persistProfile, showAchievementToast]
  );

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const entries = await fetchTopLeaderboard();
      setLeaderboard(entries);
    } catch (err) {
      console.error('Liderlik tablosu alınamadı:', err);
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      userRef.current = firebaseUser;

      if (firebaseUser) {
        try {
          setCloudSyncing(true);
          const cloud = await loadCloudProfile(firebaseUser.uid);
          const current = profileRef.current;
          const merged = cloud
            ? mergeProfiles(current, cloud)
            : sanitizeProfile({
                ...current,
                displayName:
                  current.displayName !== 'Oyuncu'
                    ? current.displayName
                    : firebaseUser.displayName || 'Oyuncu',
              });

          setProfile(merged);
          profileRef.current = merged;
          saveLocalProfile(merged);
          engineRef.current?.applySettings(merged.settings);
          engineRef.current?.setSkin(merged.equippedSkin);
          engineRef.current?.setExternalHighScore(merged.highScore);

          if (firebaseUser.emailVerified) {
            await saveCloudProfile(firebaseUser.uid, merged);
            if (merged.highScore > 0) {
              await submitLeaderboardScore(
                firebaseUser.uid,
                merged.displayName,
                merged.highScore,
                merged.highestLevel,
                merged.settings.difficulty
              );
            }
          }
          setLastSyncedAt(
            new Date().toLocaleTimeString('tr-TR', {
              hour: '2-digit',
              minute: '2-digit',
            })
          );
          setCloudMessage('Bulut profiliniz eşitlendi.');
          refreshLeaderboard();
        } catch (err) {
          console.error('Bulut profil yüklenemedi:', err);
          setCloudMessage('Bulut verisi yüklenirken sorun oluştu.');
        } finally {
          setCloudSyncing(false);
        }
      }
    });

    refreshLeaderboard();
    return () => unsub();
  }, [refreshLeaderboard]);

  useEffect(() => {
    const initial = profileRef.current;
    const engine = new DxBallEngine(
      {
        onHudChange: (snapshot) => {
          setHud(snapshot);
        },
        onGameEvent: (event) => {
          if (event.type === 'brick_broken') {
            runAccumRef.current.bricksBroken += 1;
            if ((event.value ?? 0) > runAccumRef.current.maxCombo) {
              runAccumRef.current.maxCombo = event.value ?? 0;
            }
            checkAchievementsHot(event.snapshot);
          } else if (event.type === 'tnt_exploded') {
            runAccumRef.current.tntExploded = true;
            checkAchievementsHot(event.snapshot);
          } else if (event.type === 'powerup_caught') {
            runAccumRef.current.powerUpsCaught += 1;
            checkAchievementsHot(event.snapshot);
          } else if (event.type === 'level_cleared') {
            flushRunStatsToProfile(event.snapshot, { isLevelClear: true });
          } else if (event.type === 'campaign_victory') {
            flushRunStatsToProfile(event.snapshot, { isVictory: true, isRunEnd: true });
          } else if (event.type === 'run_ended') {
            flushRunStatsToProfile(event.snapshot, { isRunEnd: true });
          }
        },
      },
      initial.highScore
    );

    engine.applySettings(initial.settings);
    engine.setSkin(initial.equippedSkin);
    engineRef.current = engine;
    setHud(engine.getSnapshot());

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: false });

    let animationFrameId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      engine.update(dt, now);
      if (ctx) {
        engine.render(ctx);
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [checkAchievementsHot, flushRunStatsToProfile]);

  const startModeGame = useCallback(
    (mode: GameMode, startLevelIdx: number) => {
      runAccumRef.current = {
        bricksBroken: 0,
        powerUpsCaught: 0,
        tntExploded: false,
        maxCombo: 0,
      };
      engineRef.current?.startNewGame(mode === 'campaign' ? startLevelIdx : 0, mode);
    },
    []
  );

  // Dual-player & Single-player keyboard bindings
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeModal !== 'none') {
        if (e.key === 'Escape') {
          setActiveModal('none');
        }
        return;
      }

      const engine = engineRef.current;
      if (!engine) return;

      if (
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === ' ' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }

      // Player 1 keys (A / D, launch W / Space)
      if (e.key === 'a' || e.key === 'A') {
        engine.setPlayerKeyState(1, 'left', true);
      } else if (e.key === 'd' || e.key === 'D') {
        engine.setPlayerKeyState(1, 'right', true);
      } else if (e.key === 'w' || e.key === 'W' || e.key === ' ' || e.code === 'Space') {
        const snap = engine.getSnapshot();
        if (snap.gameState === 'PLAYING') {
          engine.triggerPlayerAction(1);
        } else if (snap.gameState === 'LEVEL_CLEAR' && (e.key === ' ' || e.code === 'Space')) {
          engine.startNextLevel();
        }
      } else if (e.key === 'ArrowLeft') {
        engine.setPlayerKeyState(2, 'left', true);
      } else if (e.key === 'ArrowRight') {
        engine.setPlayerKeyState(2, 'right', true);
      } else if (e.key === 'ArrowUp') {
        const snap = engine.getSnapshot();
        if (snap.gameState === 'PLAYING') {
          engine.triggerPlayerAction(snap.mode === 'versus2p' ? 2 : 1);
        }
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        engine.togglePause();
      } else if (e.key === 'Enter') {
        const snap = engine.getSnapshot();
        if (snap.gameState === 'PLAYING' && snap.mode === 'versus2p') {
          engine.triggerPlayerAction(2);
        } else if (snap.gameState === 'TITLE_MENU') {
          startModeGame(selectedMode, selectedStartLevel);
        } else if (snap.gameState === 'LEVEL_CLEAR') {
          engine.startNextLevel();
        } else if (snap.gameState === 'GAME_OVER' || snap.gameState === 'VICTORY') {
          startModeGame(snap.mode, selectedStartLevel);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.key === 'a' || e.key === 'A') {
        engine.setPlayerKeyState(1, 'left', false);
      } else if (e.key === 'd' || e.key === 'D') {
        engine.setPlayerKeyState(1, 'right', false);
      } else if (e.key === 'ArrowLeft') {
        engine.setPlayerKeyState(2, 'left', false);
      } else if (e.key === 'ArrowRight') {
        engine.setPlayerKeyState(2, 'right', false);
      }
    };

    const handleBlur = () => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.setPlayerKeyState(1, 'left', false);
      engine.setPlayerKeyState(1, 'right', false);
      engine.setPlayerKeyState(2, 'left', false);
      engine.setPlayerKeyState(2, 'right', false);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleBlur();
        engineRef.current?.pauseIfPlaying();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeModal, selectedMode, selectedStartLevel, startModeGame]);

  const touchPointersRef = useRef<
    Map<number, { player: 1 | 2; startX: number; moved: boolean }>
  >(new Map());

  const mapPointerToCanvasCoords = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        x: ((clientX - rect.left) / rect.width) * ARENA_WIDTH,
        y: ((clientY - rect.top) / rect.height) * ARENA_HEIGHT,
      };
    },
    []
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (activeModal !== 'none') return;
      const coords = mapPointerToCanvasCoords(e.clientX, e.clientY);
      if (!coords) return;

      const engine = engineRef.current;
      if (!engine) return;
      const snap = engine.getSnapshot();
      const player: 1 | 2 =
        snap.mode === 'versus2p' && coords.y < ARENA_HEIGHT / 2 ? 2 : 1;

      if (e.pointerType === 'mouse') {
        engine.movePaddleToPointerForPlayer(player, coords.x);
        engine.triggerPlayerAction(player);
        return;
      }

      touchPointersRef.current.set(e.pointerId, {
        player,
        startX: coords.x,
        moved: false,
      });
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture failures
      }
      engine.movePaddleToPointerForPlayer(player, coords.x);
    },
    [activeModal, mapPointerToCanvasCoords]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (activeModal !== 'none') return;
      const coords = mapPointerToCanvasCoords(e.clientX, e.clientY);
      if (!coords) return;

      const engine = engineRef.current;
      if (!engine) return;

      if (e.pointerType === 'mouse') {
        engine.movePaddleToPointer(coords.x);
        return;
      }

      const tracked = touchPointersRef.current.get(e.pointerId);
      if (!tracked) return;
      if (Math.abs(coords.x - tracked.startX) > 10) {
        tracked.moved = true;
      }
      engine.movePaddleToPointerForPlayer(tracked.player, coords.x);
    },
    [activeModal, mapPointerToCanvasCoords]
  );

  const handlePointerUpOrCancel = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const tracked = touchPointersRef.current.get(e.pointerId);
      if (!tracked) return;
      touchPointersRef.current.delete(e.pointerId);
      if (e.type === 'pointerup' && !tracked.moved && activeModal === 'none') {
        engineRef.current?.triggerPlayerAction(tracked.player);
      }
    },
    [activeModal]
  );

  const handleUpdateSettings = (nextSettings: GameSettings) => {
    engineRef.current?.applySettings(nextSettings);
    const nextProfile = sanitizeProfile({ ...profile, settings: nextSettings });
    persistProfile(nextProfile);
  };

  const handleToggleMuteQuick = () => {
    const nextSound = !profile.settings.soundEnabled;
    handleUpdateSettings({ ...profile.settings, soundEnabled: nextSound });
    if (nextSound) {
      soundEngine.unlock();
      soundEngine.playPaddleHit();
    }
  };

  const handleSelectSkin = (skinId: SkinId) => {
    engineRef.current?.setSkin(skinId);
    const next = sanitizeProfile({ ...profile, equippedSkin: skinId });
    persistProfile(next);
  };

  const handleUnlockSkin = (skinId: SkinId) => {
    const skin = SKINS.find((s) => s.id === skinId);
    if (!skin || profile.credits < skin.cost) return;
    if (profile.unlockedSkins.includes(skinId)) return;
    engineRef.current?.setSkin(skinId);
    const next = sanitizeProfile({
      ...profile,
      credits: profile.credits - skin.cost,
      unlockedSkins: [...profile.unlockedSkins, skinId],
      equippedSkin: skinId,
    });
    soundEngine.playPowerUp(true);
    persistProfile(next);
  };

  const handleSignInGoogle = async () => {
    try {
      setCloudMessage(null);
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Google giriş hatası:', err);
      setCloudMessage('Giriş penceresi kapatıldı veya başarısız oldu.');
    }
  };

  const handleSignOutGoogle = async () => {
    try {
      await signOut(auth);
      setCloudMessage('Hesaptan çıkış yapıldı. Yerel kayıt aktif.');
      setLastSyncedAt(null);
    } catch (err) {
      console.error('Çıkış hatası:', err);
    }
  };

  const handleOpenModal = (modal: ActiveModal) => {
    if (hud.gameState === 'PLAYING') {
      engineRef.current?.togglePause();
    }
    if (modal === 'cloud') {
      refreshLeaderboard();
    }
    setActiveModal(modal);
  };

  const activePowerUps: Array<{
    key: string;
    label: string;
    seconds: number;
    accent: string;
  }> = [
    { key: 'wide', label: 'Geniş Raket', seconds: hud.timers.wide, accent: 'text-emerald-300' },
    { key: 'shrink', label: 'Dar Raket', seconds: hud.timers.shrink, accent: 'text-rose-300' },
    { key: 'fireball', label: 'Ateş Topu', seconds: hud.timers.fireball, accent: 'text-orange-300' },
    { key: 'laser', label: 'Lazer', seconds: hud.timers.laser, accent: 'text-violet-300' },
    { key: 'lightning', label: 'Şimşek', seconds: hud.timers.lightning, accent: 'text-sky-300' },
    { key: 'shield', label: 'Kalkan', seconds: hud.timers.shield, accent: 'text-teal-300' },
    { key: 'megaball', label: 'Dev Top', seconds: hud.timers.megaball, accent: 'text-amber-300' },
    { key: 'slow', label: 'Yavaş Top', seconds: hud.timers.slow, accent: 'text-cyan-300' },
    { key: 'magnet', label: 'Mıknatıs', seconds: hud.timers.magnet, accent: 'text-indigo-300' },
  ].filter((item) => item.seconds > 0);

  const nextLevel = LEVELS[hud.levelIndex + 1];
  const muted = !profile.settings.soundEnabled;

  const isMobileLandscapeGame = isTouchDevice && isLandscapeShort && hud.gameState === 'PLAYING';

  return (
    <div className="min-h-[100dvh] bg-[#060913] text-slate-100 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {/* Top HUD & Navigation Bar */}
      <header className="w-full border-b border-slate-800/80 bg-[#090e1c]/95 shrink-0">
        <div
          className={`max-w-[980px] mx-auto px-3 sm:px-4 flex items-center justify-between gap-x-3 gap-y-1.5 ${
            isLandscapeShort ? 'py-1 flex-nowrap' : 'py-2 flex-wrap'
          }`}
        >
          <button
            type="button"
            onClick={() => engineRef.current?.returnToTitle()}
            className={`order-1 font-display font-bold tracking-wider text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isLandscapeShort ? 'text-base' : 'text-lg sm:text-xl'
            }`}
          >
            DX-KIRICI
          </button>

          {/* Functional Header Controls */}
          <div className="order-2 md:order-3 flex items-center gap-1.5 shrink-0">
            <PWAInstallButton onOpenGuideModal={() => setShowIOSGuideManual(true)} />
            {canFullscreen && (
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}
                title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}
                className="inline-flex items-center justify-center p-1.5 sm:p-2 text-xs font-medium rounded-md border border-slate-700/80 bg-slate-900/90 text-slate-200 hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4 text-amber-400" aria-hidden="true" />
                ) : (
                  <Maximize2 className="w-4 h-4 text-slate-300" aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleOpenModal('cloud')}
              title="Bulut Kaydetme ve Liderlik Tablosu"
              className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                user
                  ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/50'
                  : 'border-slate-700/80 bg-slate-900/90 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Cloud className="w-4 h-4" aria-hidden="true" />
              {!isLandscapeShort && (
                <span className="hidden sm:inline">{user ? 'Bulut' : 'Giriş'}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleOpenModal('settings')}
              title="Oyun Ayarları"
              aria-label="Oyun Ayarları"
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 text-xs font-medium rounded-md border border-slate-700/80 bg-slate-900/90 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-4 h-4 text-slate-300" aria-hidden="true" />
              {!isLandscapeShort && <span className="hidden md:inline">Ayarlar</span>}
            </button>

            <button
              type="button"
              onClick={handleToggleMuteQuick}
              aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
              title={muted ? 'Sesi Aç' : 'Sesi Kapat'}
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 text-xs font-medium rounded-md border border-slate-700/80 bg-slate-900/90 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 text-sky-400" aria-hidden="true" />
              )}
            </button>

            {(hud.gameState === 'PLAYING' || hud.gameState === 'PAUSED') && (
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                aria-label={hud.gameState === 'PAUSED' ? 'Devam Et' : 'Duraklat'}
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 text-xs font-medium rounded-md border border-slate-700/80 bg-slate-900/90 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {hud.gameState === 'PAUSED' ? (
                  <>
                    <Play className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    {!isLandscapeShort && <span className="hidden sm:inline">Devam</span>}
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4 text-amber-400" aria-hidden="true" />
                    {!isLandscapeShort && <span className="hidden sm:inline">Duraklat</span>}
                  </>
                )}
              </button>
            )}
          </div>

          {/* Dynamic 1P vs 2P HUD Telemetry */}
          {hud.mode === 'versus2p' && hud.gameState !== 'TITLE_MENU' ? (
            <div
              className={`order-3 md:order-2 flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-5 gap-y-1 text-xs sm:text-sm ${
                isLandscapeShort
                  ? 'w-auto pt-0 border-t-0'
                  : 'w-full md:w-auto pt-1.5 md:pt-0 border-t border-slate-800/70 md:border-t-0'
              }`}
            >
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-amber-300 font-semibold">
                  {isLandscapeShort ? 'P1' : '1. Oyuncu'}
                </span>
                <span className="font-mono font-bold tabular-nums text-white">{hud.score}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono text-rose-400 tabular-nums">
                  <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" aria-hidden="true" />
                  {hud.lives}
                </span>
              </div>

              <span className="text-slate-600 font-mono" aria-hidden="true">vs</span>

              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-rose-300 font-semibold">
                  {isLandscapeShort ? 'P2' : '2. Oyuncu'}
                </span>
                <span className="font-mono font-bold tabular-nums text-white">{hud.p2Score}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono text-rose-400 tabular-nums">
                  <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" aria-hidden="true" />
                  {hud.p2Lives}
                </span>
              </div>
            </div>
          ) : (
            <div
              className={`order-3 md:order-2 flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 gap-y-1 text-xs sm:text-sm ${
                isLandscapeShort
                  ? 'w-auto pt-0 border-t-0'
                  : 'w-full md:w-auto pt-1.5 md:pt-0 border-t border-slate-800/70 md:border-t-0'
              }`}
            >
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-slate-400">
                  {hud.mode === 'endless' ? 'Dalga' : 'Bölüm'}
                </span>
                <span className="font-mono font-bold tabular-nums text-slate-100">
                  {hud.mode === 'endless'
                    ? hud.levelIndex + 1
                    : `${hud.levelIndex + 1}/${hud.totalLevels}`}
                </span>
                {!isLandscapeShort && (
                  <>
                    <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
                    <span className="hidden sm:inline text-slate-300">{hud.brickRows} Sıra</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-slate-400">Puan</span>
                <span className="font-mono font-bold tabular-nums text-amber-400">
                  {hud.score}
                </span>
              </div>

              {!isLandscapeShort && (
                <div className="hidden sm:flex items-center gap-1.5 whitespace-nowrap">
                  <Trophy className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span className="text-slate-400">Rekor</span>
                  <span className="font-mono font-bold tabular-nums text-slate-200">
                    {Math.max(hud.highScore, profile.highScore)}
                  </span>
                </div>
              )}

              <div className="hidden lg:flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-slate-400">Kredi</span>
                <span className="font-mono font-bold tabular-nums text-sky-300">
                  {profile.credits}
                </span>
              </div>

              <div
                className="flex items-center gap-1 whitespace-nowrap"
                aria-label={`Kalan hak: ${hud.lives}`}
              >
                <span className="text-slate-400 mr-0.5">Hak</span>
                {!isLandscapeShort && (
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: Math.max(LIVES_PER_LEVEL, hud.lives) }).map(
                      (_, idx) => {
                        const active = idx < hud.lives;
                        return (
                          <Heart
                            key={idx}
                            className={`w-3.5 h-3.5 transition-opacity ${
                              active
                                ? 'text-rose-500 fill-rose-500'
                                : 'text-slate-700 fill-slate-800/50'
                            }`}
                            aria-hidden="true"
                          />
                        );
                      }
                    )}
                  </div>
                )}
                {isLandscapeShort && (
                  <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" aria-hidden="true" />
                )}
                <span className="font-mono font-bold tabular-nums text-slate-200 ml-0.5">
                  {hud.lives}
                </span>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Arena Section */}
      <main
        className={`flex-1 flex flex-col items-center justify-center ${
          isLandscapeShort ? 'px-2 py-1' : 'px-2 sm:px-4 py-2 sm:py-3'
        }`}
      >
        <div
          className="w-full mx-auto"
          style={{
            maxWidth:
              hud.gameState === 'PLAYING'
                ? isMobileLandscapeGame
                  ? '100%'
                  : hud.mode === 'versus2p'
                    ? 'min(900px, calc((100dvh - 220px) * 1.5))'
                    : 'min(900px, calc((100dvh - 175px) * 1.5))'
                : '900px',
          }}
        >
          {/* Sub-header telemetry bar */}
          <div
            className={`flex items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-400 px-1 ${
              isLandscapeShort ? 'mb-1' : 'mb-1.5 sm:mb-2'
            }`}
          >
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 truncate">
              <span className="font-medium text-slate-200 truncate">{hud.levelName}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{hud.brickRows} sıra</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums shrink-0">
                {hud.bricksRemaining}/{hud.bricksTotal}
              </span>
              {hud.comboCount >= 2 && hud.gameState === 'PLAYING' && hud.mode !== 'versus2p' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-bold text-sky-300 tabular-nums shrink-0">
                    {hud.comboCount}x
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {profile.settings.showFps && (
                <span className="font-mono tabular-nums text-emerald-400">
                  {hud.fps} FPS
                </span>
              )}
              {!isTouchDevice && (
                <span className="hidden md:inline">
                  {hud.mode === 'versus2p'
                    ? 'P1: A / D · W/Boşluk | P2: ← / → · ↑/Enter'
                    : hud.gameState === 'PLAYING' && hud.ballStuck
                      ? 'Fırlatmak için Boşluk tuşuna bas veya tıkla'
                      : 'Fare veya ← → / A D Tuşları'}
                </span>
              )}
            </div>
          </div>

          {/* Portrait Mobile P2 Top Touch Bar (2P Versus only) */}
          {isTouchDevice && !isLandscapeShort && hud.gameState === 'PLAYING' && hud.mode === 'versus2p' && (
            <div className="grid grid-cols-3 gap-2 mb-2 select-none touch-none">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                  engineRef.current?.setPlayerKeyState(2, 'left', true);
                }}
                onPointerUp={() => engineRef.current?.setPlayerKeyState(2, 'left', false)}
                onPointerCancel={() => engineRef.current?.setPlayerKeyState(2, 'left', false)}
                className="py-2.5 rounded-md border border-rose-500/40 bg-rose-950/35 active:bg-rose-500/30 text-rose-200 flex items-center justify-center gap-1.5 text-xs font-semibold touch-none select-none"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>P2 Sol</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  engineRef.current?.triggerPlayerAction(2);
                }}
                className="py-2.5 rounded-md bg-rose-500 active:bg-rose-400 text-white flex items-center justify-center gap-1.5 text-xs font-semibold touch-none select-none"
              >
                <Crosshair className="w-4 h-4" aria-hidden="true" />
                <span>P2 Fırlat</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                  engineRef.current?.setPlayerKeyState(2, 'right', true);
                }}
                onPointerUp={() => engineRef.current?.setPlayerKeyState(2, 'right', false)}
                onPointerCancel={() => engineRef.current?.setPlayerKeyState(2, 'right', false)}
                className="py-2.5 rounded-md border border-rose-500/40 bg-rose-950/35 active:bg-rose-500/30 text-rose-200 flex items-center justify-center gap-1.5 text-xs font-semibold touch-none select-none"
              >
                <span>P2 Sağ</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Landscape Handheld Wrapper (Adds Left/Right Touch Wings on Mobile Landscape) */}
          <div
            className={
              isMobileLandscapeGame
                ? 'flex items-stretch justify-center gap-2 w-full'
                : 'w-full'
            }
          >
            {/* Left Landscape Wing Controls */}
            {isMobileLandscapeGame && (
              <div className="w-20 sm:w-24 shrink-0 flex flex-col gap-2 select-none touch-none">
                {hud.mode === 'versus2p' ? (
                  <>
                    <div className="flex-1 flex flex-col gap-1.5">
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          engineRef.current?.triggerPlayerAction(2);
                        }}
                        className="py-2 rounded-md bg-rose-500 active:bg-rose-400 text-white flex items-center justify-center gap-1 text-[11px] font-bold touch-none select-none"
                      >
                        <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>P2</span>
                      </button>
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                          engineRef.current?.setPlayerKeyState(2, 'left', true);
                        }}
                        onPointerUp={() => engineRef.current?.setPlayerKeyState(2, 'left', false)}
                        onPointerCancel={() => engineRef.current?.setPlayerKeyState(2, 'left', false)}
                        className="flex-1 rounded-md border border-rose-500/40 bg-rose-950/35 active:bg-rose-500/30 text-rose-200 flex flex-col items-center justify-center gap-1 text-xs font-semibold touch-none select-none"
                      >
                        <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                        <span>P2 Sol</span>
                      </button>
                    </div>
                    <div className="flex-1 flex flex-col gap-1.5">
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          engineRef.current?.triggerPlayerAction(1);
                        }}
                        className="py-2 rounded-md bg-amber-500 active:bg-amber-400 text-slate-950 flex items-center justify-center gap-1 text-[11px] font-bold touch-none select-none"
                      >
                        <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>P1</span>
                      </button>
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                          engineRef.current?.setPlayerKeyState(1, 'left', true);
                        }}
                        onPointerUp={() => engineRef.current?.setPlayerKeyState(1, 'left', false)}
                        onPointerCancel={() => engineRef.current?.setPlayerKeyState(1, 'left', false)}
                        className="flex-1 rounded-md border border-slate-700 bg-slate-900 active:bg-amber-500/25 text-slate-100 flex flex-col items-center justify-center gap-1 text-xs font-semibold touch-none select-none"
                      >
                        <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                        <span>P1 Sol</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        engineRef.current?.triggerPlayerAction(1);
                      }}
                      className="py-3 rounded-md bg-amber-500 active:bg-amber-400 text-slate-950 flex items-center justify-center gap-1 text-xs font-bold touch-none select-none"
                    >
                      <Crosshair className="w-4 h-4" aria-hidden="true" />
                      <span>Fırlat</span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                        engineRef.current?.setPlayerKeyState(1, 'left', true);
                      }}
                      onPointerUp={() => engineRef.current?.setPlayerKeyState(1, 'left', false)}
                      onPointerCancel={() => engineRef.current?.setPlayerKeyState(1, 'left', false)}
                      className="flex-1 rounded-md border border-slate-700 bg-slate-900 active:bg-amber-500/25 text-slate-100 flex flex-col items-center justify-center gap-1 text-xs font-semibold touch-none select-none"
                    >
                      <ArrowLeft className="w-6 h-6" aria-hidden="true" />
                      <span>Sol</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Canvas & Overlays Container */}
            <div
              style={
                isMobileLandscapeGame
                  ? {
                      maxWidth:
                        activePowerUps.length > 0
                          ? 'min(900px, calc((100dvh - 106px) * 1.5))'
                          : 'min(900px, calc((100dvh - 80px) * 1.5))',
                    }
                  : isLandscapeShort && hud.gameState !== 'PLAYING'
                    ? { maxHeight: 'calc(100dvh - 76px)' }
                    : undefined
              }
              className={`relative w-full rounded-lg border border-slate-700/80 bg-[#060a15] shadow-2xl shadow-black/60 ${
                hud.gameState === 'PLAYING'
                  ? 'aspect-[900/600] overflow-hidden'
                  : isLandscapeShort
                    ? 'overflow-y-auto overflow-x-hidden'
                    : 'min-h-[340px] sm:min-h-0 sm:aspect-[900/600] overflow-hidden'
              }`}
            >
              <canvas
                ref={canvasRef}
                width={ARENA_WIDTH}
                height={ARENA_HEIGHT}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUpOrCancel}
                onPointerCancel={handlePointerUpOrCancel}
                className={
                  hud.gameState === 'PLAYING'
                    ? 'w-full h-full block touch-none cursor-crosshair'
                    : 'absolute inset-0 w-full h-full block object-cover opacity-35 pointer-events-none sm:opacity-100 sm:pointer-events-auto'
                }
              />

            {/* In-Game Achievement Toast */}
            {achievementToast && (
              <div className="absolute top-3 right-3 z-30 bg-[#0d1629]/95 border border-amber-500/60 rounded-md px-3 py-2 shadow-xl flex items-center gap-2.5 pointer-events-none max-w-[90%]">
                <Award className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
                <div className="text-xs">
                  <p className="font-semibold text-amber-300">
                    Başarım Açıldı: {achievementToast.title}
                  </p>
                  <p className="text-slate-300">
                    +{achievementToast.rewardCredits} Yıldız Kredisi
                  </p>
                </div>
              </div>
            )}

            {/* TITLE MENU OVERLAY */}
            {hud.gameState === 'TITLE_MENU' && (
              <div
                className={`relative z-10 w-full bg-[#070b15]/90 flex flex-col items-center ${
                  isLandscapeShort
                    ? 'p-3'
                    : 'sm:absolute sm:inset-0 sm:overflow-y-auto p-4 sm:p-5'
                }`}
              >
                <div
                  className={`my-auto w-full max-w-2xl text-center ${
                    isLandscapeShort ? 'space-y-2.5' : 'space-y-4 sm:space-y-5'
                  }`}
                >
                  <div className="space-y-1">
                    <p className="text-xs font-medium tracking-wide text-amber-400">
                      Klasik Uzay ve Metalik Blok Oyunu · Tam Sürüm
                    </p>
                    <h1
                      className={`font-display font-bold tracking-tight text-white ${
                        isLandscapeShort ? 'text-2xl' : 'text-3xl sm:text-5xl'
                      }`}
                    >
                      DX-KIRICI
                    </h1>
                    {!isLandscapeShort && (
                      <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto">
                        Gerçekçi metalik kıvılcımlar, zırhlı ve patlayan TNT bloklar, 11 güç kapsülü ve 2 kişilik düello modu.
                      </p>
                    )}
                  </div>

                  {/* Mode Switcher: Campaign vs Endless vs 2P Versus */}
                  <div className="flex items-center justify-center">
                    <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1 bg-slate-900 rounded-md border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setSelectedMode('campaign')}
                        className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                          selectedMode === 'campaign'
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Bölümler (1–5)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedMode('endless')}
                        className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                          selectedMode === 'endless'
                            ? 'bg-sky-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <InfinityIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Sonsuz Mod</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedMode('versus2p')}
                        className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                          selectedMode === 'versus2p'
                            ? 'bg-rose-500 text-white font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>2 Kişilik Arena</span>
                      </button>
                    </div>
                  </div>

                  {/* Mode Details */}
                  {selectedMode === 'campaign' ? (
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-w-xl mx-auto">
                      {LEVELS.map((lvl, idx) => {
                        const unlocked = idx + 1 <= profile.highestLevel;
                        const active = selectedStartLevel === idx;
                        return (
                          <button
                            key={lvl.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => setSelectedStartLevel(idx)}
                            className={`p-2 rounded-md border text-center transition-colors ${
                              !unlocked
                                ? 'bg-slate-900/40 border-slate-800/60 text-slate-600 cursor-not-allowed'
                                : active
                                  ? 'bg-amber-500/15 border-amber-400 text-white cursor-pointer'
                                  : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-center gap-1 text-xs font-semibold">
                              {!unlocked && <Lock className="w-3 h-3" aria-hidden="true" />}
                              <span>Bölüm {lvl.id}</span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                              {lvl.rows} Sıra
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : selectedMode === 'endless' ? (
                    <p className="text-xs text-sky-300 max-w-md mx-auto">
                      Her dalgada tuğla sıra sayısı ve top hızı prosedürel olarak artar. Her dalgada 3 hakkın yenilenir.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-xl mx-auto text-xs bg-slate-900/70 border border-slate-800 rounded-md p-3">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-amber-300">1. Oyuncu (Alt Raket)</p>
                        <p className="text-slate-300">
                          PC: A / D · W/Boşluk | Mobil: Alt dokunma alanı
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <p className="font-semibold text-rose-300">2. Oyuncu (Üst Raket)</p>
                        <p className="text-slate-300">
                          PC: ← / → · ↑/Enter | Mobil: Üst dokunma alanı
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Quick Summary Strip */}
                  <div className="grid grid-cols-3 gap-2 sm:gap-3 py-2.5 sm:py-3 border-y border-slate-800 text-xs max-w-xl mx-auto">
                    <div>
                      <p className="text-slate-400">Her Tuğla</p>
                      <p className="font-semibold text-amber-300">+10 Puan · 3 Hak</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Aktif Görünüm</p>
                      <p className="font-semibold text-sky-300 truncate">
                        {SKINS.find((s) => s.id === profile.equippedSkin)?.name}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Bulut Durumu</p>
                      <p className="font-semibold text-slate-200">
                        {user ? 'Google Bağlı' : 'Yerel Kayıt'}
                      </p>
                    </div>
                  </div>

                  {/* Primary CTA & Secondary Feature Buttons */}
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
                    <button
                      type="button"
                      onClick={() => startModeGame(selectedMode, selectedStartLevel)}
                      className="inline-flex items-center gap-2 px-6 sm:px-7 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-slate-950" aria-hidden="true" />
                      <span>
                        {selectedMode === 'versus2p' ? '2 Kişilik Başlat' : 'Oyuna Başla'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenModal('hangar')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <Palette className="w-4 h-4 text-sky-400" aria-hidden="true" />
                      <span>Hangar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenModal('achievements')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <Award className="w-4 h-4 text-amber-400" aria-hidden="true" />
                      <span>
                        Başarımlar ({profile.unlockedAchievements.length}/{ACHIEVEMENTS.length})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenModal('cloud')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <Trophy className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      <span>Sıralama ve Bulut</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* PAUSE OVERLAY */}
            {hud.gameState === 'PAUSED' && (
              <div
                className={`relative z-10 w-full bg-[#070b15]/85 flex flex-col items-center ${
                  isLandscapeShort
                    ? 'p-3'
                    : 'sm:absolute sm:inset-0 sm:overflow-y-auto p-4 sm:p-6'
                }`}
              >
                <div className="my-auto w-full max-w-sm text-center space-y-4 bg-[#0e1526] border border-slate-700/80 rounded-lg p-4 sm:p-6">
                  <div className="space-y-1">
                    <h2 className="font-display text-2xl font-bold text-white">
                      Oyun Duraklatıldı
                    </h2>
                    <p className="text-sm text-slate-400">
                      {hud.mode === 'endless'
                        ? 'Dalga'
                        : hud.mode === 'versus2p'
                          ? '2P Tur'
                          : 'Bölüm'}{' '}
                      {hud.levelIndex + 1} · {hud.levelName}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.togglePause()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-slate-950" aria-hidden="true" />
                      <span>Devam Et</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startModeGame(hud.mode, selectedStartLevel)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-medium text-sm transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>Baştan Başla</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenModal('settings')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-medium text-sm transition-colors cursor-pointer"
                    >
                      <Settings className="w-4 h-4" aria-hidden="true" />
                      <span>Ayarlar</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* LEVEL CLEAR OVERLAY */}
            {hud.gameState === 'LEVEL_CLEAR' && (
              <div
                className={`relative z-10 w-full bg-[#070b15]/85 flex flex-col items-center ${
                  isLandscapeShort
                    ? 'p-3'
                    : 'sm:absolute sm:inset-0 sm:overflow-y-auto p-4 sm:p-6'
                }`}
              >
                <div className="my-auto w-full max-w-md text-center space-y-4 bg-[#0e1526] border border-slate-700/80 rounded-lg p-4 sm:p-7">
                  <div className="space-y-1">
                    <p className="text-xs font-medium tracking-wide text-emerald-400">
                      {hud.mode === 'versus2p'
                        ? `Tur ${hud.levelIndex + 1} Tamamlandı`
                        : `${hud.mode === 'endless' ? 'Dalga' : 'Bölüm'} ${hud.levelIndex + 1} Temizlendi`}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                      {hud.mode === 'versus2p'
                        ? `${hud.winner2p}. Oyuncu Turu Kazandı!`
                        : `${hud.levelName} Tamamlandı`}
                    </h2>
                  </div>

                  {hud.mode === 'versus2p' ? (
                    <div className="grid grid-cols-2 gap-4 py-3 border-y border-slate-800 text-sm">
                      <div>
                        <p className="text-amber-300 text-xs">1. Oyuncu</p>
                        <p className="font-mono text-xl font-bold tabular-nums text-white">
                          {hud.score}
                        </p>
                      </div>
                      <div>
                        <p className="text-rose-300 text-xs">2. Oyuncu</p>
                        <p className="font-mono text-xl font-bold tabular-nums text-white">
                          {hud.p2Score}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-800 text-sm">
                      <div>
                        <p className="text-slate-400 text-xs">Bölüm Puanı</p>
                        <p className="font-mono text-lg font-bold tabular-nums text-amber-400">
                          +{hud.levelScore}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-xs">Toplam Puan</p>
                        <p className="font-mono text-lg font-bold tabular-nums text-white">
                          {hud.score}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-xs">Kazanılan Kredi</p>
                        <p className="font-mono text-lg font-bold tabular-nums text-sky-300">
                          +15
                        </p>
                      </div>
                    </div>
                  )}

                  {hud.mode === 'campaign' && nextLevel ? (
                    <p className="text-sm text-slate-300">
                      Sıradaki: <strong className="text-white">{nextLevel.name}</strong> ·{' '}
                      <span className="text-amber-300">{nextLevel.rows} Sıra Tuğla</span> · 3 Hak
                    </p>
                  ) : (
                    <p className="text-sm text-slate-300">
                      Sıradaki tur hazırlanıyor · Haklar yenileniyor
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => engineRef.current?.startNextLevel()}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-slate-950" aria-hidden="true" />
                    <span>
                      {hud.mode === 'versus2p' ? 'Sonraki Tura Geç' : 'Sonraki Bölüme Geç'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* GAME OVER / VICTORY OVERLAY */}
            {(hud.gameState === 'GAME_OVER' || hud.gameState === 'VICTORY') && (
              <div
                className={`relative z-10 w-full bg-[#070b15]/88 flex flex-col items-center ${
                  isLandscapeShort
                    ? 'p-3'
                    : 'sm:absolute sm:inset-0 sm:overflow-y-auto p-4 sm:p-6'
                }`}
              >
                <div className="my-auto w-full max-w-md text-center space-y-4 bg-[#0e1526] border border-slate-700/80 rounded-lg p-4 sm:p-7">
                  <div className="space-y-1">
                    <p
                      className={`text-xs font-medium tracking-wide ${
                        hud.gameState === 'VICTORY' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {hud.mode === 'versus2p'
                        ? '2 Kişilik Düello Sonucu'
                        : hud.gameState === 'VICTORY'
                          ? 'Tüm Bölümler Tamamlandı'
                          : 'Tüm Haklar Tükendi'}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                      {hud.mode === 'versus2p'
                        ? `${hud.winner2p}. Oyuncu Kazandı!`
                        : hud.gameState === 'VICTORY'
                          ? 'Galaktik Zafer!'
                          : 'Oyun Bitti'}
                    </h2>
                    {hud.mode !== 'versus2p' && hud.isNewHighScore && hud.score > 0 && (
                      <p className="text-xs font-semibold text-amber-400 pt-1">
                        Yeni Rekor Kaydedildi
                      </p>
                    )}
                  </div>

                  {hud.mode === 'versus2p' ? (
                    <div className="grid grid-cols-2 gap-4 py-3 border-y border-slate-800 text-sm">
                      <div>
                        <p className="text-amber-300 text-xs">1. Oyuncu</p>
                        <p className="font-mono text-xl font-bold tabular-nums text-white">
                          {hud.score}
                        </p>
                        <p className="text-xs text-slate-400">Kalan Hak: {hud.lives}</p>
                      </div>
                      <div>
                        <p className="text-rose-300 text-xs">2. Oyuncu</p>
                        <p className="font-mono text-xl font-bold tabular-nums text-white">
                          {hud.p2Score}
                        </p>
                        <p className="text-xs text-slate-400">Kalan Hak: {hud.p2Lives}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-800 text-sm">
                      <div>
                        <p className="text-slate-400 text-[11px]">Puan</p>
                        <p className="font-mono text-base font-bold tabular-nums text-amber-400">
                          {hud.score}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-[11px]">Rekor</p>
                        <p className="font-mono text-base font-bold tabular-nums text-white">
                          {Math.max(hud.highScore, profile.highScore)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-[11px]">Kırılan</p>
                        <p className="font-mono text-base font-bold tabular-nums text-sky-300">
                          {hud.totalBricksBroken}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-[11px]">Max Kombo</p>
                        <p className="font-mono text-base font-bold tabular-nums text-emerald-300">
                          {hud.maxRunCombo}x
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => startModeGame(hud.mode, selectedStartLevel)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>Tekrar Oyna</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.returnToTitle()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-medium text-sm transition-colors cursor-pointer"
                    >
                      Ana Menü
                    </button>
                    {hud.mode !== 'versus2p' && (
                      <button
                        type="button"
                        onClick={() => handleOpenModal('cloud')}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-medium text-sm transition-colors cursor-pointer"
                      >
                        <Trophy className="w-4 h-4 text-amber-400" aria-hidden="true" />
                        <span>Sıralama</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
            </div>

            {/* Right Landscape Wing Controls */}
            {isMobileLandscapeGame && (
              <div className="w-20 sm:w-24 shrink-0 flex flex-col gap-2 select-none touch-none">
                {hud.mode === 'versus2p' ? (
                  <>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                        engineRef.current?.setPlayerKeyState(2, 'right', true);
                      }}
                      onPointerUp={() => engineRef.current?.setPlayerKeyState(2, 'right', false)}
                      onPointerCancel={() => engineRef.current?.setPlayerKeyState(2, 'right', false)}
                      className="flex-1 rounded-md border border-rose-500/40 bg-rose-950/35 active:bg-rose-500/30 text-rose-200 flex flex-col items-center justify-center gap-1 text-xs font-semibold touch-none select-none"
                    >
                      <ArrowRight className="w-5 h-5" aria-hidden="true" />
                      <span>P2 Sağ</span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                        engineRef.current?.setPlayerKeyState(1, 'right', true);
                      }}
                      onPointerUp={() => engineRef.current?.setPlayerKeyState(1, 'right', false)}
                      onPointerCancel={() => engineRef.current?.setPlayerKeyState(1, 'right', false)}
                      className="flex-1 rounded-md border border-slate-700 bg-slate-900 active:bg-amber-500/25 text-slate-100 flex flex-col items-center justify-center gap-1 text-xs font-semibold touch-none select-none"
                    >
                      <ArrowRight className="w-5 h-5" aria-hidden="true" />
                      <span>P1 Sağ</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        engineRef.current?.triggerPlayerAction(1);
                      }}
                      className="py-3 rounded-md bg-amber-500 active:bg-amber-400 text-slate-950 flex items-center justify-center gap-1 text-xs font-bold touch-none select-none"
                    >
                      <Crosshair className="w-4 h-4" aria-hidden="true" />
                      <span>{hud.ballStuck ? 'Fırlat' : 'Lazer'}</span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                        engineRef.current?.setPlayerKeyState(1, 'right', true);
                      }}
                      onPointerUp={() => engineRef.current?.setPlayerKeyState(1, 'right', false)}
                      onPointerCancel={() => engineRef.current?.setPlayerKeyState(1, 'right', false)}
                      className="flex-1 rounded-md border border-slate-700 bg-slate-900 active:bg-amber-500/25 text-slate-100 flex flex-col items-center justify-center gap-1 text-xs font-semibold touch-none select-none"
                    >
                      <ArrowRight className="w-6 h-6" aria-hidden="true" />
                      <span>Sağ</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Portrait Mobile P1 Touch Controls (1P and 2P Bottom Paddle) */}
          {isTouchDevice && !isLandscapeShort && hud.gameState === 'PLAYING' && (
            <div className="grid grid-cols-3 gap-2 mt-2 select-none touch-none">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                  engineRef.current?.setPlayerKeyState(1, 'left', true);
                }}
                onPointerUp={() => engineRef.current?.setPlayerKeyState(1, 'left', false)}
                onPointerCancel={() => engineRef.current?.setPlayerKeyState(1, 'left', false)}
                className="py-3 rounded-md border border-slate-700 bg-slate-900 active:bg-amber-500/25 text-slate-100 flex items-center justify-center gap-1.5 text-xs font-semibold touch-none select-none"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{hud.mode === 'versus2p' ? 'P1 Sol' : 'Sol'}</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  engineRef.current?.triggerPlayerAction(1);
                }}
                className="py-3 rounded-md bg-amber-500 active:bg-amber-400 text-slate-950 flex items-center justify-center gap-1.5 text-xs font-bold touch-none select-none"
              >
                <Crosshair className="w-4 h-4" aria-hidden="true" />
                <span>{hud.ballStuck ? 'Fırlat' : 'Fırlat / Lazer'}</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                  engineRef.current?.setPlayerKeyState(1, 'right', true);
                }}
                onPointerUp={() => engineRef.current?.setPlayerKeyState(1, 'right', false)}
                onPointerCancel={() => engineRef.current?.setPlayerKeyState(1, 'right', false)}
                className="py-3 rounded-md border border-slate-700 bg-slate-900 active:bg-amber-500/25 text-slate-100 flex items-center justify-center gap-1.5 text-xs font-semibold touch-none select-none"
              >
                <span>{hud.mode === 'versus2p' ? 'P1 Sağ' : 'Sağ'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Bottom Power-Up & Control Footer Strip */}
          <div
            className={`mt-2 min-h-[24px] flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-400 ${
              activePowerUps.length > 0 ? 'flex' : 'hidden md:flex'
            }`}
          >
            <div className="flex flex-wrap items-center gap-4">
              {activePowerUps.length > 0 ? (
                activePowerUps.map((eff) => (
                  <div
                    key={eff.key}
                    className="flex items-center gap-1.5 font-mono tabular-nums"
                  >
                    <span className={`font-semibold ${eff.accent}`}>{eff.label}</span>
                    <span className="text-slate-300">{Math.ceil(eff.seconds)}s</span>
                  </div>
                ))
              ) : (
                <span>
                  Standart Tuğla +10 · Zırhlı Tuğla 2–3 Vuruş · TNT Çevreyi Patlatır · 11 Güç Kapsülü
                </span>
              )}
            </div>

            <div className="hidden md:flex items-center gap-2 text-slate-500">
              <span>Boşluk / Tıkla: Fırlat &amp; Lazer</span>
              <span aria-hidden="true">·</span>
              <span>P: Duraklat</span>
            </div>
          </div>
        </div>
      </main>

      {/* Modals */}
      <GameModals
        activeModal={activeModal}
        onClose={() => setActiveModal('none')}
        profile={profile}
        onUpdateSettings={handleUpdateSettings}
        onSelectSkin={handleSelectSkin}
        onUnlockSkin={handleUnlockSkin}
        userUid={user?.uid ?? null}
        userPhotoUrl={user?.photoURL ?? null}
        cloudSyncing={cloudSyncing}
        cloudMessage={cloudMessage}
        lastSyncedAt={lastSyncedAt}
        leaderboard={leaderboard}
        leaderboardLoading={leaderboardLoading}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={handleSignOutGoogle}
        onSyncNow={() => persistProfile(profile, true, profile.highestLevel)}
        onUpdateDisplayName={(name) => {
          const cleanName = name.trim().slice(0, 48) || 'Oyuncu';
          persistProfile({ ...profile, displayName: cleanName }, true, profile.highestLevel);
        }}
        onRefreshLeaderboard={refreshLeaderboard}
      />

      <PWAAutoPrompt
        forceShowIOSGuide={showIOSGuideManual}
        onCloseForcedIOSGuide={() => setShowIOSGuideManual(false)}
      />
      <OfflineIndicator />
    </div>
  );
}
