import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, SKINS } from './catalog';
import {
  DifficultyLevel,
  GameSettings,
  LeaderboardEntry,
  PlayerProfile,
  SkinId,
} from './types';

const PROFILE_STORAGE_KEY = 'dx_kirici_profile_v2';
const HIGH_SCORE_LEGACY_KEY = 'dx_kirici_high_score';

const VALID_SKIN_IDS = new Set<SkinId>(SKINS.map((s) => s.id));

export function sanitizeSettings(raw: Partial<GameSettings> | undefined): GameSettings {
  const s = { ...DEFAULT_SETTINGS, ...(raw || {}) };
  return {
    soundEnabled: Boolean(s.soundEnabled),
    soundVolume: Math.max(0, Math.min(1, Number.isFinite(s.soundVolume) ? s.soundVolume : 0.75)),
    ambientEnabled: Boolean(s.ambientEnabled),
    shakeEnabled: Boolean(s.shakeEnabled),
    particlesDensity:
      s.particlesDensity === 'low' ||
      s.particlesDensity === 'high' ||
      s.particlesDensity === 'ultra'
        ? s.particlesDensity
        : 'ultra',
    showFps: Boolean(s.showFps),
    paddleSpeed:
      s.paddleSpeed === 'slow' || s.paddleSpeed === 'normal' || s.paddleSpeed === 'fast'
        ? s.paddleSpeed
        : 'normal',
    difficulty:
      s.difficulty === 'rookie' || s.difficulty === 'classic' || s.difficulty === 'master'
        ? s.difficulty
        : 'classic',
  };
}

export function sanitizeProfile(raw: Partial<PlayerProfile> | undefined): PlayerProfile {
  const base = { ...DEFAULT_PROFILE, ...(raw || {}) };
  const unlockedSkins = Array.from(
    new Set(
      (Array.isArray(base.unlockedSkins) ? base.unlockedSkins : ['classic']).filter(
        (id): id is SkinId => VALID_SKIN_IDS.has(id as SkinId)
      )
    )
  ).slice(0, 10);
  if (!unlockedSkins.includes('classic')) unlockedSkins.unshift('classic');

  const equippedSkin: SkinId = unlockedSkins.includes(base.equippedSkin)
    ? base.equippedSkin
    : 'classic';

  const unlockedAchievements = Array.from(
    new Set(
      (Array.isArray(base.unlockedAchievements) ? base.unlockedAchievements : []).filter(
        (id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 48
      )
    )
  ).slice(0, 20);

  const safeName = (base.displayName || 'Oyuncu').trim().slice(0, 48) || 'Oyuncu';

  return {
    displayName: safeName,
    highScore: Math.max(0, Math.min(10000000, Math.floor(base.highScore || 0))),
    highestLevel: Math.max(1, Math.min(100, Math.floor(base.highestLevel || 1))),
    credits: Math.max(0, Math.min(10000000, Math.floor(base.credits || 0))),
    totalBricksBroken: Math.max(
      0,
      Math.min(100000000, Math.floor(base.totalBricksBroken || 0))
    ),
    totalGamesPlayed: Math.max(
      0,
      Math.min(1000000, Math.floor(base.totalGamesPlayed || 0))
    ),
    totalPowerUpsCaught: Math.max(
      0,
      Math.min(10000000, Math.floor(base.totalPowerUpsCaught || 0))
    ),
    maxCombo: Math.max(0, Math.min(10000, Math.floor(base.maxCombo || 0))),
    equippedSkin,
    unlockedSkins,
    unlockedAchievements,
    settings: sanitizeSettings(base.settings),
  };
}

export function loadLocalProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      return sanitizeProfile(JSON.parse(raw));
    }
    const legacyHigh = localStorage.getItem(HIGH_SCORE_LEGACY_KEY);
    if (legacyHigh) {
      const val = parseInt(legacyHigh, 10);
      if (Number.isFinite(val) && val > 0) {
        return sanitizeProfile({ ...DEFAULT_PROFILE, highScore: val });
      }
    }
  } catch {
    // Ignore storage issues
  }
  return sanitizeProfile(DEFAULT_PROFILE);
}

export function saveLocalProfile(profile: PlayerProfile): void {
  try {
    const clean = sanitizeProfile(profile);
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(clean));
    localStorage.setItem(HIGH_SCORE_LEGACY_KEY, String(clean.highScore));
  } catch {
    // Ignore storage issues
  }
}

export function mergeProfiles(
  local: PlayerProfile,
  cloud: PlayerProfile
): PlayerProfile {
  const unlockedSkins = Array.from(
    new Set([...local.unlockedSkins, ...cloud.unlockedSkins])
  ).slice(0, 10) as SkinId[];
  const unlockedAchievements = Array.from(
    new Set([...local.unlockedAchievements, ...cloud.unlockedAchievements])
  ).slice(0, 20);

  return sanitizeProfile({
    displayName: cloud.displayName || local.displayName,
    highScore: Math.max(local.highScore, cloud.highScore),
    highestLevel: Math.max(local.highestLevel, cloud.highestLevel),
    credits: Math.max(local.credits, cloud.credits),
    totalBricksBroken: Math.max(local.totalBricksBroken, cloud.totalBricksBroken),
    totalGamesPlayed: Math.max(local.totalGamesPlayed, cloud.totalGamesPlayed),
    totalPowerUpsCaught: Math.max(local.totalPowerUpsCaught, cloud.totalPowerUpsCaught),
    maxCombo: Math.max(local.maxCombo, cloud.maxCombo),
    equippedSkin: cloud.equippedSkin || local.equippedSkin,
    unlockedSkins,
    unlockedAchievements,
    settings: local.settings,
  });
}

export async function loadCloudProfile(
  uid: string
): Promise<PlayerProfile | null> {
  const path = `userSaves/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'userSaves', uid));
    if (!snap.exists()) return null;
    return sanitizeProfile(snap.data() as Partial<PlayerProfile>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudProfile(
  uid: string,
  profile: PlayerProfile
): Promise<void> {
  const path = `userSaves/${uid}`;
  const clean = sanitizeProfile(profile);
  const ref = doc(db, 'userSaves', uid);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        userId: uid,
        displayName: clean.displayName,
        highScore: clean.highScore,
        highestLevel: clean.highestLevel,
        credits: clean.credits,
        totalBricksBroken: clean.totalBricksBroken,
        totalGamesPlayed: clean.totalGamesPlayed,
        totalPowerUpsCaught: clean.totalPowerUpsCaught,
        maxCombo: clean.maxCombo,
        equippedSkin: clean.equippedSkin,
        unlockedSkins: clean.unlockedSkins,
        unlockedAchievements: clean.unlockedAchievements,
        settings: clean.settings,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: clean.displayName,
        highScore: clean.highScore,
        highestLevel: clean.highestLevel,
        credits: clean.credits,
        totalBricksBroken: clean.totalBricksBroken,
        totalGamesPlayed: clean.totalGamesPlayed,
        totalPowerUpsCaught: clean.totalPowerUpsCaught,
        maxCombo: clean.maxCombo,
        equippedSkin: clean.equippedSkin,
        unlockedSkins: clean.unlockedSkins,
        unlockedAchievements: clean.unlockedAchievements,
        settings: clean.settings,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitLeaderboardScore(
  uid: string,
  displayName: string,
  score: number,
  levelReached: number,
  difficulty: DifficultyLevel
): Promise<void> {
  const path = `leaderboard/${uid}`;
  const safeScore = Math.max(0, Math.min(10000000, Math.floor(score)));
  const safeLevel = Math.max(1, Math.min(100, Math.floor(levelReached)));
  const safeName = (displayName || 'Oyuncu').trim().slice(0, 48) || 'Oyuncu';
  const ref = doc(db, 'leaderboard', uid);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        userId: uid,
        displayName: safeName,
        score: safeScore,
        levelReached: safeLevel,
        difficulty,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prevScore = Number(existing.data()?.score ?? 0);
      const prevLevel = Number(existing.data()?.levelReached ?? 1);
      await updateDoc(ref, {
        displayName: safeName,
        score: Math.max(prevScore, safeScore),
        levelReached: Math.max(prevLevel, safeLevel),
        difficulty,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchTopLeaderboard(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('isPublic', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    const entries = snap.docs.map((d) => {
      const data = d.data();
      return {
        userId: String(data.userId || d.id),
        displayName: String(data.displayName || 'Oyuncu'),
        score: Number(data.score || 0),
        levelReached: Number(data.levelReached || 1),
        difficulty: (data.difficulty as DifficultyLevel) || 'classic',
      };
    });
    return entries.sort((a, b) => b.score - a.score).slice(0, 10);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
