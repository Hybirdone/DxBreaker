export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export type GameMode = 'campaign' | 'endless' | 'versus2p';

export type DifficultyLevel = 'rookie' | 'classic' | 'master';

export type ParticleDensity = 'low' | 'high' | 'ultra';

export type PaddleSpeedPreset = 'slow' | 'normal' | 'fast';

export type SkinId = 'classic' | 'plasma' | 'inferno' | 'emerald';

export type BrickKind = 'standard' | 'armored2' | 'armored3' | 'tnt';

export type BrickColorKey =
  | 'ruby'
  | 'amber'
  | 'emerald'
  | 'cobalt'
  | 'cyan'
  | 'amethyst'
  | 'steel'
  | 'titanium'
  | 'tnt';

export type PowerUpType =
  | 'WIDE'
  | 'SHRINK'
  | 'MULTI'
  | 'FIREBALL'
  | 'LASER'
  | 'SLOW'
  | 'MAGNET'
  | 'LIFE'
  | 'LIGHTNING'
  | 'SHIELD'
  | 'MEGABALL';

export interface GameSettings {
  soundEnabled: boolean;
  soundVolume: number;
  ambientEnabled: boolean;
  shakeEnabled: boolean;
  particlesDensity: ParticleDensity;
  showFps: boolean;
  paddleSpeed: PaddleSpeedPreset;
  difficulty: DifficultyLevel;
}

export interface PlayerProfile {
  displayName: string;
  highScore: number;
  highestLevel: number;
  credits: number;
  totalBricksBroken: number;
  totalGamesPlayed: number;
  totalPowerUpsCaught: number;
  maxCombo: number;
  equippedSkin: SkinId;
  unlockedSkins: SkinId[];
  unlockedAchievements: string[];
  settings: GameSettings;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  score: number;
  levelReached: number;
  difficulty: DifficultyLevel;
  updatedAtMs?: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCredits: number;
}

export interface SkinDef {
  id: SkinId;
  name: string;
  description: string;
  cost: number;
  paddleTop: string;
  paddleMid: string;
  paddleBot: string;
  capTop: string;
  capBot: string;
  coreColor: string;
  trailColor: string;
  ballHighlight: string;
}

export interface Brick {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: BrickKind;
  colorKey: BrickColorKey;
  hp: number;
  maxHp: number;
  hitFlash: number;
  destroyed: boolean;
}

export interface Ball {
  id: number;
  owner: 1 | 2;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  stuckToPaddle: boolean;
  paddleOffset: number;
  trail: Array<{ x: number; y: number }>;
}

export interface Paddle {
  x: number;
  y: number;
  width: number;
  baseWidth: number;
  height: number;
  velocityX: number;
  laserCooldown: number;
  recoilY: number;
  impactFlash: number;
  impactX: number;
}

export interface PowerUpCapsule {
  id: number;
  owner: 1 | 2;
  x: number;
  y: number;
  width: number;
  height: number;
  vy: number;
  type: PowerUpType;
  label: string;
  positive: boolean;
  phase: number;
}

export interface LaserBolt {
  id: number;
  owner: 1 | 2;
  x: number;
  y: number;
  vy: number;
  width: number;
  height: number;
}

export type ParticleKind = 'spark' | 'shard' | 'ember';

export interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  width: number;
  height: number;
  rot: number;
  vRot: number;
  color: string;
  highlightColor: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

export interface ElectricArc {
  segments: Array<{ x: number; y: number }>;
  color: string;
  life: number;
  maxLife: number;
}

export interface WallFlash {
  side: 'left' | 'right' | 'top';
  pos: number;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale?: number;
}

export interface Star {
  x: number;
  y: number;
  size: number;
  alpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  speed: number;
  layer: number;
}

export interface ActiveTimers {
  wide: number;
  shrink: number;
  fireball: number;
  laser: number;
  slow: number;
  magnet: number;
  lightning: number;
  shield: number;
  megaball: number;
}

export interface HudSnapshot {
  gameState: GameState;
  mode: GameMode;
  score: number;
  p2Score: number;
  highScore: number;
  levelIndex: number;
  totalLevels: number;
  levelName: string;
  brickRows: number;
  lives: number;
  p2Lives: number;
  winner2p: 0 | 1 | 2;
  bricksRemaining: number;
  bricksTotal: number;
  totalBricksBroken: number;
  levelScore: number;
  runCreditsEarned: number;
  comboCount: number;
  maxRunCombo: number;
  isNewHighScore: boolean;
  timers: ActiveTimers;
  ballStuck: boolean;
  fps: number;
}

export interface LevelBlueprint {
  id: number;
  name: string;
  subtitle: string;
  rows: number;
  ballSpeed: number;
  powerUpChance: number;
  grid: string[];
}
