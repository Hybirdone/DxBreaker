import {
  DEFAULT_SETTINGS,
  generateEndlessLevel,
  generateVersusLevel,
  SKINS,
} from './catalog';
import { CHAR_TO_BRICK, LEVELS } from './levels';
import { soundEngine } from './sound';
import {
  ActiveTimers,
  Ball,
  Brick,
  BrickColorKey,
  ElectricArc,
  FloatingText,
  GameMode,
  GameSettings,
  GameState,
  HudSnapshot,
  LaserBolt,
  LevelBlueprint,
  Paddle,
  Particle,
  PowerUpCapsule,
  PowerUpType,
  Shockwave,
  SkinDef,
  SkinId,
  Star,
  WallFlash,
} from './types';

export const ARENA_WIDTH = 900;
export const ARENA_HEIGHT = 600;
export const POINTS_PER_BRICK = 10;
export const LIVES_PER_LEVEL = 3;
export const MAX_LIVES = 5;

const BRICK_COLS = 12;
const BRICK_WIDTH = 66;
const BRICK_HEIGHT = 24;
const BRICK_GAP = 4;
const GRID_OFFSET_X = 32;
const GRID_OFFSET_Y = 58;

const PADDLE_BASE_WIDTH = 124;
const PADDLE_WIDE_WIDTH = 184;
const PADDLE_SHRINK_WIDTH = 82;
const PADDLE_HEIGHT = 16;
const PADDLE_Y = ARENA_HEIGHT - 38;
const P2_PADDLE_Y = 22;
const BASE_BALL_RADIUS = 8;
const MEGA_BALL_RADIUS = 13;

const BRICK_PALETTE: Record<
  BrickColorKey,
  {
    fillTop: string;
    fillMid: string;
    fillBottom: string;
    topHighlight: string;
    bottomShadow: string;
    particle: string;
    spark: string;
  }
> = {
  ruby: {
    fillTop: '#f87171',
    fillMid: '#dc2626',
    fillBottom: '#7f1d1d',
    topHighlight: '#fecaca',
    bottomShadow: '#450a0a',
    particle: '#f87171',
    spark: '#fde68a',
  },
  amber: {
    fillTop: '#fbbf24',
    fillMid: '#d97706',
    fillBottom: '#78350f',
    topHighlight: '#fef3c7',
    bottomShadow: '#451a03',
    particle: '#fbbf24',
    spark: '#fef08a',
  },
  emerald: {
    fillTop: '#34d399',
    fillMid: '#059669',
    fillBottom: '#064e3b',
    topHighlight: '#a7f3d0',
    bottomShadow: '#022c22',
    particle: '#34d399',
    spark: '#d1fae5',
  },
  cobalt: {
    fillTop: '#60a5fa',
    fillMid: '#2563eb',
    fillBottom: '#1e3a8a',
    topHighlight: '#bfdbfe',
    bottomShadow: '#172554',
    particle: '#60a5fa',
    spark: '#bae6fd',
  },
  cyan: {
    fillTop: '#22d3ee',
    fillMid: '#0891b2',
    fillBottom: '#164e63',
    topHighlight: '#a5f3fc',
    bottomShadow: '#083344',
    particle: '#22d3ee',
    spark: '#e0f2fe',
  },
  amethyst: {
    fillTop: '#a78bfa',
    fillMid: '#7c3aed',
    fillBottom: '#4c1d95',
    topHighlight: '#ddd6fe',
    bottomShadow: '#2e1065',
    particle: '#a78bfa',
    spark: '#f3e8ff',
  },
  steel: {
    fillTop: '#cbd5e1',
    fillMid: '#64748b',
    fillBottom: '#1e293b',
    topHighlight: '#f8fafc',
    bottomShadow: '#0f172a',
    particle: '#cbd5e1',
    spark: '#f8fafc',
  },
  titanium: {
    fillTop: '#facc15',
    fillMid: '#b45309',
    fillBottom: '#451a03',
    topHighlight: '#fef9c3',
    bottomShadow: '#270e02',
    particle: '#facc15',
    spark: '#fef08a',
  },
  tnt: {
    fillTop: '#ef4444',
    fillMid: '#991b1b',
    fillBottom: '#450a0a',
    topHighlight: '#fed7aa',
    bottomShadow: '#2b0505',
    particle: '#fb923c',
    spark: '#fef08a',
  },
};

const POWERUP_META: Record<
  PowerUpType,
  { label: string; positive: boolean; bgTop: string; bgBottom: string; accent: string }
> = {
  WIDE: { label: 'GENİŞ', positive: true, bgTop: '#059669', bgBottom: '#064e3b', accent: '#6ee7b7' },
  SHRINK: { label: 'DAR', positive: false, bgTop: '#be123c', bgBottom: '#4c0519', accent: '#fda4af' },
  MULTI: { label: 'ÇOKLU', positive: true, bgTop: '#0284c7', bgBottom: '#0c4a6e', accent: '#7dd3fc' },
  FIREBALL: { label: 'ATEŞ', positive: true, bgTop: '#ea580c', bgBottom: '#7c2d12', accent: '#fdba74' },
  LASER: { label: 'LAZER', positive: true, bgTop: '#7c3aed', bgBottom: '#3b0764', accent: '#d8b4fe' },
  SLOW: { label: 'YAVAŞ', positive: true, bgTop: '#0d9488', bgBottom: '#134e4a', accent: '#5eead4' },
  MAGNET: { label: 'MIKNATIS', positive: true, bgTop: '#4f46e5', bgBottom: '#1e1b4b', accent: '#a5b4fc' },
  LIFE: { label: '+1 CAN', positive: true, bgTop: '#16a34a', bgBottom: '#14532d', accent: '#86efac' },
  LIGHTNING: { label: 'ŞİMŞEK', positive: true, bgTop: '#0284c7', bgBottom: '#1e1b4b', accent: '#38bdf8' },
  SHIELD: { label: 'KALKAN', positive: true, bgTop: '#0f766e', bgBottom: '#042f2e', accent: '#2dd4bf' },
  MEGABALL: { label: 'DEV TOP', positive: true, bgTop: '#b45309', bgBottom: '#451a03', accent: '#fde047' },
};

export interface EngineCallbacks {
  onHudChange: (snapshot: HudSnapshot) => void;
  onGameEvent?: (event: {
    type:
      | 'brick_broken'
      | 'tnt_exploded'
      | 'powerup_caught'
      | 'level_cleared'
      | 'campaign_victory'
      | 'run_ended';
    value?: number;
    snapshot: HudSnapshot;
  }) => void;
}

function createEmptyTimers(): ActiveTimers {
  return {
    wide: 0,
    shrink: 0,
    fireball: 0,
    laser: 0,
    slow: 0,
    magnet: 0,
    lightning: 0,
    shield: 0,
    megaball: 0,
  };
}

export class DxBallEngine {
  private gameState: GameState = 'TITLE_MENU';
  private mode: GameMode = 'campaign';
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private skin: SkinDef = SKINS[0];

  private score = 0;
  private p2Score = 0;
  private levelScore = 0;
  private highScore = 0;
  private isNewHighScore = false;
  private levelIndex = 0;
  private currentBlueprint: LevelBlueprint = LEVELS[0];
  private lives = LIVES_PER_LEVEL;
  private p2Lives = LIVES_PER_LEVEL;
  private winner2p: 0 | 1 | 2 = 0;
  private totalBricksBroken = 0;
  private runCreditsEarned = 0;
  private comboCount = 0;
  private maxRunCombo = 0;

  private bricks: Brick[] = [];
  private balls: Ball[] = [];
  private powerUps: PowerUpCapsule[] = [];
  private lasers: LaserBolt[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private electricArcs: ElectricArc[] = [];
  private wallFlashes: WallFlash[] = [];
  private floatingTexts: FloatingText[] = [];
  private stars: Star[] = [];

  private paddle: Paddle = {
    x: ARENA_WIDTH / 2 - PADDLE_BASE_WIDTH / 2,
    y: PADDLE_Y,
    width: PADDLE_BASE_WIDTH,
    baseWidth: PADDLE_BASE_WIDTH,
    height: PADDLE_HEIGHT,
    velocityX: 0,
    laserCooldown: 0,
    recoilY: 0,
    impactFlash: 0,
    impactX: ARENA_WIDTH / 2,
  };

  private p2Paddle: Paddle = {
    x: ARENA_WIDTH / 2 - PADDLE_BASE_WIDTH / 2,
    y: P2_PADDLE_Y,
    width: PADDLE_BASE_WIDTH,
    baseWidth: PADDLE_BASE_WIDTH,
    height: PADDLE_HEIGHT,
    velocityX: 0,
    laserCooldown: 0,
    recoilY: 0,
    impactFlash: 0,
    impactX: ARENA_WIDTH / 2,
  };

  private timers: ActiveTimers = createEmptyTimers();
  private p2Timers: ActiveTimers = createEmptyTimers();

  private p1Keys = { left: false, right: false };
  private p2Keys = { left: false, right: false };

  private nextId = 1;
  private timeElapsed = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private screenFlashAlpha = 0;
  private screenFlashColor = '#fb923c';
  private slowMoFinishTimer = 0;
  private pendingLevelClear = false;
  private shieldHitFlash = 0;

  private fps = 60;
  private fpsFrames = 0;
  private fpsAccumulator = 0;

  private callbacks: EngineCallbacks;
  private lastHudPush = 0;

  // Offscreen Hardware-Friendly Pre-Baked Caches (Eliminates 95% of per-frame GC & gradient allocs)
  private bgCache1P: HTMLCanvasElement | null = null;
  private bgCache2P: HTMLCanvasElement | null = null;
  private brickSprites = new Map<string, HTMLCanvasElement>();
  private glowSprites = new Map<string, HTMLCanvasElement>();
  private ballSprites = new Map<string, HTMLCanvasElement>();
  private capsuleSprites = new Map<PowerUpType, HTMLCanvasElement>();

  constructor(callbacks: EngineCallbacks, initialHighScore = 0) {
    this.callbacks = callbacks;
    this.highScore = initialHighScore;
    this.initStars();
    this.buildSpriteCaches();
    this.loadLevel(0, 'campaign', false);
  }

  private buildSpriteCaches(): void {
    if (typeof document === 'undefined') return;
    this.bgCache1P = this.createBackgroundCache(false);
    this.bgCache2P = this.createBackgroundCache(true);

    // Pre-bake brick sprites for every color & damage state
    const colors = Object.keys(BRICK_PALETTE) as BrickColorKey[];
    for (const colorKey of colors) {
      const maxDmg = colorKey === 'titanium' ? 2 : colorKey === 'steel' ? 1 : 0;
      for (let dmg = 0; dmg <= maxDmg; dmg++) {
        this.brickSprites.set(`${colorKey}_${dmg}`, this.createBrickSprite(colorKey, dmg));
      }
    }

    // Pre-bake radial glow sprites
    this.glowSprites.set('amber', this.createGlowSprite('251, 191, 36'));
    this.glowSprites.set('cyan', this.createGlowSprite('56, 189, 248'));
    this.glowSprites.set('orange', this.createGlowSprite('251, 146, 60'));
    this.glowSprites.set('emerald', this.createGlowSprite('52, 211, 153'));
    this.glowSprites.set('rose', this.createGlowSprite('251, 113, 133'));
    this.glowSprites.set('white', this.createGlowSprite('255, 255, 255'));

    // Pre-bake chrome & energy ball sprites
    for (const skin of SKINS) {
      this.ballSprites.set(`skin_${skin.id}`, this.createBallSprite('#ffffff', skin.ballHighlight, '#475569', '#0f172a'));
    }
    this.ballSprites.set('fireball', this.createBallSprite('#ffffff', '#fde047', '#f97316', '#7f1d1d'));
    this.ballSprites.set('lightning', this.createBallSprite('#ffffff', '#bae6fd', '#0284c7', '#1e3a8a'));
    this.ballSprites.set('megaball', this.createBallSprite('#ffffff', '#fef08a', '#d97706', '#451a03'));
    this.ballSprites.set('p2', this.createBallSprite('#ffffff', '#fecdd3', '#e11d48', '#4c0519'));

    // Pre-bake glossy 3D capsules
    for (const type of Object.keys(POWERUP_META) as PowerUpType[]) {
      this.capsuleSprites.set(type, this.createCapsuleSprite(type));
    }
  }

  private createBackgroundCache(isTwoPlayer: boolean): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = ARENA_WIDTH;
    c.height = ARENA_HEIGHT;
    const ctx = c.getContext('2d')!;

    // Deep space vertical gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
    bgGrad.addColorStop(0, '#04070f');
    bgGrad.addColorStop(0.5, '#081021');
    bgGrad.addColorStop(1, '#040812');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Atmospheric cosmic nebulae
    const n1 = ctx.createRadialGradient(210, 150, 20, 210, 150, 310);
    n1.addColorStop(0, 'rgba(37, 99, 235, 0.14)');
    n1.addColorStop(0.6, 'rgba(30, 58, 138, 0.05)');
    n1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = n1;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    const n2 = ctx.createRadialGradient(690, 360, 20, 690, 360, 290);
    n2.addColorStop(0, 'rgba(6, 182, 212, 0.11)');
    n2.addColorStop(0.6, 'rgba(14, 116, 144, 0.04)');
    n2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = n2;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Subtle spatial engineering grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.035)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 60; x < ARENA_WIDTH; x += 60) {
      ctx.moveTo(x + 0.5, 10);
      ctx.lineTo(x + 0.5, ARENA_HEIGHT);
    }
    for (let y = 60; y < ARENA_HEIGHT; y += 60) {
      ctx.moveTo(10, y + 0.5);
      ctx.lineTo(ARENA_WIDTH - 10, y + 0.5);
    }
    ctx.stroke();

    // Distant static micro-stars (zero per-frame cost!)
    for (let i = 0; i < 110; i++) {
      const sx = ((i * 197 + 43) % (ARENA_WIDTH - 24)) + 12;
      const sy = ((i * 313 + 89) % (ARENA_HEIGHT - 24)) + 12;
      const alpha = 0.12 + ((i * 17) % 35) / 100;
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
      ctx.fillRect(sx, sy, 1.2, 1.2);
    }

    // Center duel divider line for 2P mode
    if (isTwoPlayer) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(16, ARENA_HEIGHT / 2);
      ctx.lineTo(ARENA_WIDTH - 16, ARENA_HEIGHT / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Subtle cockpit vignette
    const vig = ctx.createRadialGradient(
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      ARENA_WIDTH * 0.28,
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      ARENA_WIDTH * 0.65
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2, 4, 10, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Brushed Steel Arena Rails
    const leftGrad = ctx.createLinearGradient(0, 0, 10, 0);
    leftGrad.addColorStop(0, '#334155');
    leftGrad.addColorStop(0.45, '#94a3b8');
    leftGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, 10, ARENA_HEIGHT);

    const rightGrad = ctx.createLinearGradient(ARENA_WIDTH - 10, 0, ARENA_WIDTH, 0);
    rightGrad.addColorStop(0, '#1e293b');
    rightGrad.addColorStop(0.55, '#94a3b8');
    rightGrad.addColorStop(1, '#334155');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(ARENA_WIDTH - 10, 0, 10, ARENA_HEIGHT);

    // Rail rivets along left & right walls
    for (let y = 40; y < ARENA_HEIGHT - 20; y += 64) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(3, y, 4, 4);
      ctx.fillRect(ARENA_WIDTH - 7, y, 4, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(3.5, y + 0.5, 1.5, 1.5);
      ctx.fillRect(ARENA_WIDTH - 6.5, y + 0.5, 1.5, 1.5);
    }

    if (!isTwoPlayer) {
      const topGrad = ctx.createLinearGradient(0, 0, 0, 10);
      topGrad.addColorStop(0, '#334155');
      topGrad.addColorStop(0.45, '#94a3b8');
      topGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, ARENA_WIDTH, 10);

      for (let x = 40; x < ARENA_WIDTH - 40; x += 72) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x, 3, 4, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(x + 0.5, 3.5, 1.5, 1.5);
      }
    }

    // Inner bright metallic chamfer
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (isTwoPlayer) {
      ctx.moveTo(10.5, 0);
      ctx.lineTo(10.5, ARENA_HEIGHT);
      ctx.moveTo(ARENA_WIDTH - 10.5, 0);
      ctx.lineTo(ARENA_WIDTH - 10.5, ARENA_HEIGHT);
    } else {
      ctx.moveTo(10.5, ARENA_HEIGHT);
      ctx.lineTo(10.5, 10.5);
      ctx.lineTo(ARENA_WIDTH - 10.5, 10.5);
      ctx.lineTo(ARENA_WIDTH - 10.5, ARENA_HEIGHT);
    }
    ctx.stroke();

    return c;
  }

  private createBrickSprite(colorKey: BrickColorKey, damageTaken: number): HTMLCanvasElement {
    const pad = 3;
    const w = BRICK_WIDTH;
    const h = BRICK_HEIGHT;
    const c = document.createElement('canvas');
    c.width = w + pad * 2;
    c.height = h + pad * 2;
    const ctx = c.getContext('2d')!;
    const pal = BRICK_PALETTE[colorKey];
    const x = pad;
    const y = pad;

    // 1. Ambient occlusion 3D drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.fillRect(x + 2, y + 3, w, h);

    // 2. Multi-stop realistic metallic body gradient
    const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
    bodyGrad.addColorStop(0, pal.fillTop);
    bodyGrad.addColorStop(0.45, pal.fillMid);
    bodyGrad.addColorStop(1, pal.fillBottom);
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, y, w, h);

    // 3. Brushed metal micro-grain lines
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let ly = y + 4; ly < y + h - 4; ly += 3) {
      ctx.fillRect(x + 3, ly, w - 6, 1);
    }

    // 4. Diagonal realistic specular sheen
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 3, y + 3, w - 6, h - 6);
    ctx.clip();
    const sheenGrad = ctx.createLinearGradient(x, y, x + w * 0.7, y + h);
    sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    sheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
    sheenGrad.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
    ctx.fillStyle = sheenGrad;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 0.65, y);
    ctx.lineTo(x + w * 0.35, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 5. Crisp 3D beveled metallic borders
    ctx.fillStyle = pal.topHighlight;
    ctx.fillRect(x, y, w, 2.5);
    ctx.fillRect(x, y, 2.5, h);

    ctx.fillStyle = pal.bottomShadow;
    ctx.fillRect(x, y + h - 3, w, 3);
    ctx.fillRect(x + w - 3, y, 3, h);

    // 6. Armored corner rivets & realistic fracture cracks
    if (colorKey === 'steel' || colorKey === 'titanium') {
      const rivets = [
        [x + 5, y + 5],
        [x + w - 8, y + 5],
        [x + 5, y + h - 8],
        [x + w - 8, y + h - 8],
      ];
      for (const [rx, ry] of rivets) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.fillRect(rx, ry, 3, 3);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(rx, ry, 1.5, 1.5);
      }

      if (damageTaken >= 1) {
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.24, y + 2);
        ctx.lineTo(x + w * 0.42, y + h * 0.52);
        ctx.lineTo(x + w * 0.33, y + h - 2);
        if (damageTaken >= 2) {
          ctx.moveTo(x + w * 0.72, y + 2);
          ctx.lineTo(x + w * 0.55, y + h * 0.6);
          ctx.lineTo(x + w * 0.67, y + h - 2);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    // 7. TNT Emblem
    if (colorKey === 'tnt') {
      ctx.fillStyle = '#2b0505';
      ctx.fillRect(x + 11, y + 5, w - 22, h - 10);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 11.5, y + 5.5, w - 23, h - 11);

      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fde047';
      ctx.fillText('TNT', x + w / 2, y + h / 2 + 0.5);
    }

    return c;
  }

  private createGlowSprite(rgb: string): HTMLCanvasElement {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    g.addColorStop(0, `rgba(${rgb}, 0.85)`);
    g.addColorStop(0.45, `rgba(${rgb}, 0.28)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  private createBallSprite(
    c0: string,
    c1: string,
    c2: string,
    c3: string
  ): HTMLCanvasElement {
    const size = 36;
    const r = 15;
    const cx = size / 2;
    const cy = size / 2;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;

    const g = ctx.createRadialGradient(cx - 4.5, cy - 4.5, 1.5, cx, cy, r);
    g.addColorStop(0, c0);
    g.addColorStop(0.32, c1);
    g.addColorStop(0.74, c2);
    g.addColorStop(1, c3);

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();

    // Specular key highlight
    ctx.beginPath();
    ctx.arc(cx - 4.5, cy - 4.5, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fill();

    // Secondary rim reflection
    ctx.beginPath();
    ctx.arc(cx + 5, cy + 5, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fill();

    return c;
  }

  private createCapsuleSprite(type: PowerUpType): HTMLCanvasElement {
    const meta = POWERUP_META[type];
    const pad = 4;
    const w = 76;
    const h = 22;
    const c = document.createElement('canvas');
    c.width = w + pad * 2;
    c.height = h + pad * 2;
    const ctx = c.getContext('2d')!;
    const x = pad;
    const y = pad;
    const r = h / 2;

    // Soft outer rim glow baked once (NO runtime shadowBlur!)
    ctx.fillStyle = meta.accent;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, w + 4, h + 4, r + 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, meta.bgTop);
    grad.addColorStop(1, meta.bgBottom);

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = meta.accent;
    ctx.stroke();

    // Specular top sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.roundRect(x + 8, y + 3, w - 16, 4, 2);
    ctx.fill();

    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(meta.label, x + w / 2, y + h / 2 + 0.5);

    return c;
  }

  public setExternalHighScore(value: number): void {
    this.highScore = Math.max(this.highScore, value);
    this.pushHud(true);
  }

  public applySettings(next: GameSettings): void {
    this.settings = { ...next };
    soundEngine.setMuted(!next.soundEnabled);
    soundEngine.setVolume(next.soundVolume);
    soundEngine.setAmbientEnabled(next.ambientEnabled);
  }

  public setSkin(skinId: SkinId): void {
    const found = SKINS.find((s) => s.id === skinId);
    if (found) {
      this.skin = found;
    }
  }

  private initStars(): void {
    this.stars = [];
    // Keep animated foreground stars crisp & lightweight (42 stars)
    for (let i = 0; i < 42; i++) {
      const layer = i % 2;
      this.stars.push({
        x: Math.random() * ARENA_WIDTH,
        y: Math.random() * ARENA_HEIGHT,
        size: layer === 1 ? 2 : 1.4,
        alpha: layer === 1 ? 0.6 : 0.35,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.4 + Math.random() * 2.2,
        speed: layer === 1 ? 22 : 12,
        layer,
      });
    }
  }

  public startNewGame(startLevelIdx = 0, mode: GameMode = 'campaign'): void {
    soundEngine.unlock();
    this.mode = mode;
    this.score = 0;
    this.p2Score = 0;
    this.winner2p = 0;
    this.totalBricksBroken = 0;
    this.runCreditsEarned = 0;
    this.maxRunCombo = 0;
    this.isNewHighScore = false;
    this.loadLevel(startLevelIdx, mode, true);
    this.gameState = 'PLAYING';
    this.pushHud(true);
  }

  public startNextLevel(): void {
    soundEngine.unlock();
    if (this.mode === 'campaign' && this.levelIndex + 1 >= LEVELS.length) {
      this.gameState = 'VICTORY';
      this.pushHud(true);
      return;
    }
    this.loadLevel(this.levelIndex + 1, this.mode, true);
    this.gameState = 'PLAYING';
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.gameState === 'PLAYING' && !this.pendingLevelClear) {
      this.p1Keys.left = false;
      this.p1Keys.right = false;
      this.p2Keys.left = false;
      this.p2Keys.right = false;
      this.gameState = 'PAUSED';
      this.pushHud(true);
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.pushHud(true);
    }
  }

  public pauseIfPlaying(): void {
    if (this.gameState === 'PLAYING' && !this.pendingLevelClear) {
      this.p1Keys.left = false;
      this.p1Keys.right = false;
      this.p2Keys.left = false;
      this.p2Keys.right = false;
      this.gameState = 'PAUSED';
      this.pushHud(true);
    }
  }

  public returnToTitle(): void {
    this.pendingLevelClear = false;
    this.slowMoFinishTimer = 0;
    this.loadLevel(0, 'campaign', false);
    this.score = 0;
    this.p2Score = 0;
    this.winner2p = 0;
    this.totalBricksBroken = 0;
    this.runCreditsEarned = 0;
    this.isNewHighScore = false;
    this.gameState = 'TITLE_MENU';
    this.pushHud(true);
  }

  private getDifficultySpeedMult(): number {
    if (this.settings.difficulty === 'rookie') return 0.85;
    if (this.settings.difficulty === 'master') return 1.18;
    return 1.0;
  }

  private getDifficultyDropBonus(): number {
    if (this.settings.difficulty === 'rookie') return 0.06;
    if (this.settings.difficulty === 'master') return -0.04;
    return 0;
  }

  private getPaddleKeySpeed(): number {
    if (this.settings.paddleSpeed === 'slow') return 500;
    if (this.settings.paddleSpeed === 'fast') return 880;
    return 680;
  }

  private getMaxParticles(): number {
    if (this.settings.particlesDensity === 'low') return 55;
    if (this.settings.particlesDensity === 'high') return 130;
    return 220;
  }

  private getParticleMultiplier(): number {
    if (this.settings.particlesDensity === 'low') return 0.45;
    if (this.settings.particlesDensity === 'high') return 0.8;
    return 1.2;
  }

  private loadLevel(index: number, mode: GameMode, resetLives: boolean): void {
    this.levelIndex = index;
    this.mode = mode;
    this.levelScore = 0;
    this.comboCount = 0;
    this.pendingLevelClear = false;
    this.slowMoFinishTimer = 0;
    this.p1Keys.left = false;
    this.p1Keys.right = false;
    this.p2Keys.left = false;
    this.p2Keys.right = false;

    if (resetLives) {
      this.lives = LIVES_PER_LEVEL;
      this.p2Lives = LIVES_PER_LEVEL;
    }

    this.resetTimers();
    this.powerUps = [];
    this.lasers = [];
    this.particles = [];
    this.shockwaves = [];
    this.electricArcs = [];
    this.wallFlashes = [];
    this.floatingTexts = [];
    this.screenFlashAlpha = 0;
    this.shieldHitFlash = 0;

    this.paddle.width = PADDLE_BASE_WIDTH;
    this.paddle.x = ARENA_WIDTH / 2 - this.paddle.width / 2;
    this.paddle.laserCooldown = 0;
    this.paddle.recoilY = 0;
    this.paddle.impactFlash = 0;
    this.paddle.velocityX = 0;

    this.p2Paddle.width = PADDLE_BASE_WIDTH;
    this.p2Paddle.x = ARENA_WIDTH / 2 - this.p2Paddle.width / 2;
    this.p2Paddle.laserCooldown = 0;
    this.p2Paddle.recoilY = 0;
    this.p2Paddle.impactFlash = 0;
    this.p2Paddle.velocityX = 0;

    const blueprint =
      mode === 'endless'
        ? generateEndlessLevel(index + 1)
        : mode === 'versus2p'
          ? generateVersusLevel(index + 1)
          : LEVELS[Math.min(index, LEVELS.length - 1)];
    this.currentBlueprint = blueprint;
    this.bricks = [];

    const offsetY =
      mode === 'versus2p'
        ? Math.round((ARENA_HEIGHT - blueprint.grid.length * (BRICK_HEIGHT + BRICK_GAP)) / 2)
        : GRID_OFFSET_Y;

    for (let r = 0; r < blueprint.grid.length; r++) {
      const rowStr = blueprint.grid[r];
      for (let c = 0; c < Math.min(rowStr.length, BRICK_COLS); c++) {
        const ch = rowStr[c];
        const spec = CHAR_TO_BRICK[ch];
        if (!spec) continue;
        this.bricks.push({
          id: this.nextId++,
          row: r,
          col: c,
          x: GRID_OFFSET_X + c * (BRICK_WIDTH + BRICK_GAP),
          y: offsetY + r * (BRICK_HEIGHT + BRICK_GAP),
          width: BRICK_WIDTH,
          height: BRICK_HEIGHT,
          kind: spec.kind,
          colorKey: spec.colorKey,
          hp: spec.hp,
          maxHp: spec.hp,
          hitFlash: 0,
          destroyed: false,
        });
      }
    }

    if (mode === 'versus2p') {
      this.balls = [];
      this.spawnBallForPlayer(1);
      this.spawnBallForPlayer(2);
    } else {
      this.balls = [];
      this.spawnBallForPlayer(1);
    }
  }

  private resetTimers(): void {
    this.timers = createEmptyTimers();
    this.p2Timers = createEmptyTimers();
    this.updatePaddleWidth(1);
    this.updatePaddleWidth(2);
  }

  private spawnBallForPlayer(owner: 1 | 2): void {
    const speed = this.currentBlueprint.ballSpeed * this.getDifficultySpeedMult();
    const pad = owner === 1 ? this.paddle : this.p2Paddle;
    const rad =
      (owner === 1 ? this.timers.megaball : this.p2Timers.megaball) > 0
        ? MEGA_BALL_RADIUS
        : BASE_BALL_RADIUS;
    const y = owner === 1 ? pad.y - rad - 1 : pad.y + pad.height + rad + 1;
    const vy = owner === 1 ? -speed * 0.92 : speed * 0.92;

    this.balls.push({
      id: this.nextId++,
      owner,
      x: pad.x + pad.width / 2,
      y,
      vx: speed * (owner === 1 ? 0.36 : -0.36),
      vy,
      radius: rad,
      speed,
      stuckToPaddle: true,
      paddleOffset: 0,
      trail: [],
    });
  }

  public setPlayerKeyState(player: 1 | 2, direction: 'left' | 'right', pressed: boolean): void {
    if (player === 1) {
      this.p1Keys[direction] = pressed;
    } else {
      this.p2Keys[direction] = pressed;
    }
  }

  public movePaddleToPointer(canvasX: number): void {
    if (this.gameState !== 'PLAYING' || this.mode === 'versus2p') return;
    this.movePaddleToPointerForPlayer(1, canvasX);
  }

  public movePaddleToPointerForPlayer(player: 1 | 2, canvasX: number): void {
    if (this.gameState !== 'PLAYING') return;
    if (player === 2 && this.mode !== 'versus2p') return;

    const pad = player === 1 ? this.paddle : this.p2Paddle;
    const prevX = pad.x;
    const clampedX = Math.max(
      10,
      Math.min(ARENA_WIDTH - pad.width - 10, canvasX - pad.width / 2)
    );
    pad.x = clampedX;
    pad.velocityX = clampedX - prevX;

    for (const ball of this.balls) {
      if (ball.stuckToPaddle && ball.owner === player) {
        ball.x = pad.x + pad.width / 2 + ball.paddleOffset;
      }
    }
  }

  public triggerPlayerAction(player: 1 | 2): void {
    soundEngine.unlock();
    if (this.gameState !== 'PLAYING' || this.pendingLevelClear) return;

    const pad = player === 1 ? this.paddle : this.p2Paddle;
    const activeTimers = player === 1 ? this.timers : this.p2Timers;

    let launchedAny = false;
    for (const ball of this.balls) {
      if (ball.stuckToPaddle && ball.owner === player) {
        ball.stuckToPaddle = false;
        const ratio = Math.max(-0.8, Math.min(0.8, ball.paddleOffset / (pad.width / 2)));
        const angle = ratio * (Math.PI / 3.2);
        const activeSpeed = this.getEffectiveBallSpeed(ball.speed, player);
        ball.vx = Math.sin(angle) * activeSpeed;
        ball.vy = player === 1 ? -Math.cos(angle) * activeSpeed : Math.cos(angle) * activeSpeed;
        launchedAny = true;

        this.spawnMetallicSparks(
          ball.x,
          player === 1 ? pad.y : pad.y + pad.height,
          10,
          '#fde68a',
          player === 1 ? this.skin.coreColor : '#fb7185',
          player === 1 ? -Math.PI / 2 : Math.PI / 2,
          1.3
        );
        pad.recoilY = player === 1 ? 2.5 : -2.5;
        pad.impactFlash = 0.7;
        pad.impactX = ball.x;
      }
    }

    if (launchedAny) {
      soundEngine.playPaddleHit();
      this.pushHud(true);
      return;
    }

    if (activeTimers.laser > 0 && pad.laserCooldown <= 0) {
      this.fireLasers(player);
    }
  }

  private fireLasers(player: 1 | 2): void {
    const pad = player === 1 ? this.paddle : this.p2Paddle;
    pad.laserCooldown = 0.22;
    const leftX = pad.x + 12;
    const rightX = pad.x + pad.width - 12;
    const y = player === 1 ? pad.y - 10 : pad.y + pad.height + 2;
    const vy = player === 1 ? -800 : 800;
    const angle = player === 1 ? -Math.PI / 2 : Math.PI / 2;

    this.lasers.push(
      { id: this.nextId++, owner: player, x: leftX, y, vy, width: 4, height: 18 },
      { id: this.nextId++, owner: player, x: rightX, y, vy, width: 4, height: 18 }
    );
    this.spawnMetallicSparks(leftX + 2, y, 5, '#fef08a', '#fb7185', angle, 0.8);
    this.spawnMetallicSparks(rightX + 2, y, 5, '#fef08a', '#fb7185', angle, 0.8);
    soundEngine.playLaser();
  }

  private getEffectiveBallSpeed(baseSpeed: number, owner: 1 | 2): number {
    const t = owner === 1 ? this.timers : this.p2Timers;
    return t.slow > 0 ? baseSpeed * 0.75 : baseSpeed;
  }

  private updatePaddleWidth(player: 1 | 2): void {
    const pad = player === 1 ? this.paddle : this.p2Paddle;
    const t = player === 1 ? this.timers : this.p2Timers;
    const prevCenter = pad.x + pad.width / 2;
    let targetW = PADDLE_BASE_WIDTH;
    if (t.wide > 0) targetW = PADDLE_WIDE_WIDTH;
    else if (t.shrink > 0) targetW = PADDLE_SHRINK_WIDTH;

    pad.width = targetW;
    pad.x = Math.max(10, Math.min(ARENA_WIDTH - pad.width - 10, prevCenter - pad.width / 2));
  }

  public update(dt: number, nowMs: number): void {
    const frameDt = Math.min(Math.max(dt, 0.0001), 0.25);
    const rawDt = Math.min(frameDt, 0.033);

    this.fpsFrames += 1;
    this.fpsAccumulator += frameDt;
    if (this.fpsAccumulator >= 0.45) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccumulator);
      this.fpsFrames = 0;
      this.fpsAccumulator = 0;
    }

    const timeScale = this.pendingLevelClear ? 0.36 : 1;
    const clampedDt = rawDt * timeScale;
    this.timeElapsed += clampedDt;

    for (const star of this.stars) {
      star.y += star.speed * rawDt * 0.45;
      star.twinklePhase += star.twinkleSpeed * rawDt;
      if (star.y > ARENA_HEIGHT) {
        star.y = 0;
        star.x = Math.random() * ARENA_WIDTH;
      }
    }

    if (this.gameState !== 'PLAYING') {
      return;
    }

    if (this.pendingLevelClear) {
      this.slowMoFinishTimer -= rawDt;
      this.updateEffects(clampedDt);
      if (this.slowMoFinishTimer <= 0) {
        this.pendingLevelClear = false;
        this.completeLevelTransition();
      }
      return;
    }

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - clampedDt);
    if (this.screenFlashAlpha > 0) {
      this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - clampedDt * 2.8);
    }
    if (this.shieldHitFlash > 0) {
      this.shieldHitFlash = Math.max(0, this.shieldHitFlash - clampedDt * 4);
    }

    // Decay paddle recoil & impact flashes
    this.paddle.recoilY = Math.max(0, this.paddle.recoilY - clampedDt * 22);
    this.paddle.impactFlash = Math.max(0, this.paddle.impactFlash - clampedDt * 4.5);
    this.paddle.velocityX *= 0.82;

    this.p2Paddle.recoilY = Math.min(0, this.p2Paddle.recoilY + clampedDt * 22);
    this.p2Paddle.impactFlash = Math.max(0, this.p2Paddle.impactFlash - clampedDt * 4.5);
    this.p2Paddle.velocityX *= 0.82;

    this.tickTimers(this.timers, 1, clampedDt);
    if (this.mode === 'versus2p') {
      this.tickTimers(this.p2Timers, 2, clampedDt);
    }

    if (this.paddle.laserCooldown > 0) {
      this.paddle.laserCooldown = Math.max(0, this.paddle.laserCooldown - clampedDt);
    }
    if (this.p2Paddle.laserCooldown > 0) {
      this.p2Paddle.laserCooldown = Math.max(0, this.p2Paddle.laserCooldown - clampedDt);
    }

    // Keyboard paddle movement
    const keySpeed = this.getPaddleKeySpeed();
    if (this.mode === 'versus2p') {
      const p1Dir = (this.p1Keys.right ? 1 : 0) - (this.p1Keys.left ? 1 : 0);
      if (p1Dir !== 0) {
        const dx = p1Dir * keySpeed * clampedDt;
        this.paddle.x = Math.max(10, Math.min(ARENA_WIDTH - this.paddle.width - 10, this.paddle.x + dx));
        this.paddle.velocityX = dx;
      }
      const p2Dir = (this.p2Keys.right ? 1 : 0) - (this.p2Keys.left ? 1 : 0);
      if (p2Dir !== 0) {
        const dx = p2Dir * keySpeed * clampedDt;
        this.p2Paddle.x = Math.max(
          10,
          Math.min(ARENA_WIDTH - this.p2Paddle.width - 10, this.p2Paddle.x + dx)
        );
        this.p2Paddle.velocityX = dx;
      }
    } else {
      const dir =
        (this.p1Keys.right || this.p2Keys.right ? 1 : 0) -
        (this.p1Keys.left || this.p2Keys.left ? 1 : 0);
      if (dir !== 0) {
        const dx = dir * keySpeed * clampedDt;
        this.paddle.x = Math.max(10, Math.min(ARENA_WIDTH - this.paddle.width - 10, this.paddle.x + dx));
        this.paddle.velocityX = dx;
      }
    }

    for (const brick of this.bricks) {
      if (brick.hitFlash > 0) {
        brick.hitFlash = Math.max(0, brick.hitFlash - clampedDt * 6);
      }
    }

    const subSteps = 3;
    const subDt = clampedDt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      this.stepBalls(subDt);
    }

    // Fireball ember trail
    if (this.timers.fireball > 0 || this.p2Timers.fireball > 0) {
      for (const ball of this.balls) {
        const t = ball.owner === 1 ? this.timers : this.p2Timers;
        if (t.fireball > 0 && !ball.stuckToPaddle && Math.random() < 0.75) {
          this.pushParticle({
            kind: 'ember',
            x: ball.x + (Math.random() - 0.5) * 8,
            y: ball.y + (Math.random() - 0.5) * 8,
            vx: -ball.vx * 0.12 + (Math.random() - 0.5) * 45,
            vy: -ball.vy * 0.12 + (Math.random() - 0.5) * 45,
            size: 2 + Math.random() * 2.2,
            width: 0,
            height: 0,
            rot: 0,
            vRot: 0,
            color: Math.random() < 0.5 ? '#fb923c' : '#fde047',
            highlightColor: '',
            alpha: 1,
            life: 0.26 + Math.random() * 0.16,
            maxLife: 0.42,
            gravity: -35,
            drag: 0.96,
          });
        }
      }
    }

    // Handle balls exiting arena
    if (this.mode === 'versus2p') {
      const alive: Ball[] = [];
      let p1ScoredGoal = false;
      let p2ScoredGoal = false;

      for (const ball of this.balls) {
        if (ball.y - ball.radius > ARENA_HEIGHT + 12) {
          p2ScoredGoal = true;
          this.handlePlayerMiss2P(1);
        } else if (ball.y + ball.radius < -12) {
          p1ScoredGoal = true;
          this.handlePlayerMiss2P(2);
        } else {
          alive.push(ball);
        }
      }
      this.balls = alive;

      if (this.lives <= 0 || this.p2Lives <= 0) {
        this.finishVersusMatch();
        return;
      }

      if (p1ScoredGoal && !this.balls.some((b) => b.owner === 2)) {
        this.spawnBallForPlayer(2);
      }
      if (p2ScoredGoal && !this.balls.some((b) => b.owner === 1)) {
        this.spawnBallForPlayer(1);
      }
    } else if (this.balls.length > 0) {
      const aliveBalls: Ball[] = [];
      for (const ball of this.balls) {
        if (ball.y - ball.radius <= ARENA_HEIGHT + 12) {
          aliveBalls.push(ball);
        }
      }
      if (aliveBalls.length === 0) {
        this.handleLifeLost();
        return;
      }
      this.balls = aliveBalls;
    }

    this.updateLasers(clampedDt);
    this.updatePowerUps(clampedDt);
    this.updateEffects(clampedDt);

    const remaining = this.bricks.filter((b) => !b.destroyed).length;
    if (remaining === 0 && !this.pendingLevelClear) {
      this.triggerSlowMoFinish();
      return;
    }

    if (nowMs - this.lastHudPush > 110) {
      this.pushHud(false, nowMs);
    }
  }

  private tickTimers(t: ActiveTimers, player: 1 | 2, dt: number): void {
    let widthChanged = false;
    let ballSizeChanged = false;
    const keys: (keyof ActiveTimers)[] = [
      'wide',
      'shrink',
      'fireball',
      'laser',
      'slow',
      'magnet',
      'lightning',
      'shield',
      'megaball',
    ];
    for (const k of keys) {
      if (t[k] > 0) {
        t[k] = Math.max(0, t[k] - dt);
        if (t[k] === 0) {
          if (k === 'wide' || k === 'shrink') widthChanged = true;
          if (k === 'megaball') ballSizeChanged = true;
        }
      }
    }
    if (widthChanged) this.updatePaddleWidth(player);
    if (ballSizeChanged) {
      for (const b of this.balls) {
        if (b.owner === player) b.radius = BASE_BALL_RADIUS;
      }
    }
  }

  private handlePlayerMiss2P(victim: 1 | 2): void {
    soundEngine.playLifeLost();
    if (victim === 1) {
      this.lives = Math.max(0, this.lives - 1);
      this.p2Score += 30;
      this.floatingTexts.push({
        x: ARENA_WIDTH / 2,
        y: ARENA_HEIGHT - 60,
        vy: -40,
        text: '2. Oyuncu +30!',
        color: '#fda4af',
        life: 1.0,
        maxLife: 1.0,
      });
    } else {
      this.p2Lives = Math.max(0, this.p2Lives - 1);
      this.score += 30;
      this.floatingTexts.push({
        x: ARENA_WIDTH / 2,
        y: 60,
        vy: 40,
        text: '1. Oyuncu +30!',
        color: '#fde68a',
        life: 1.0,
        maxLife: 1.0,
      });
    }
    this.pushHud(true);
  }

  private finishVersusMatch(): void {
    this.resetTimers();
    this.powerUps = [];
    this.lasers = [];
    if (this.lives <= 0) {
      this.winner2p = 2;
    } else if (this.p2Lives <= 0) {
      this.winner2p = 1;
    } else {
      this.winner2p =
        this.score > this.p2Score
          ? 1
          : this.p2Score > this.score
            ? 2
            : this.lives >= this.p2Lives
              ? 1
              : 2;
    }
    soundEngine.playVictory();
    this.gameState = 'VICTORY';
    this.pushHud(true);
  }

  private stepBalls(dt: number): void {
    for (const ball of this.balls) {
      const ownerTimers = ball.owner === 1 ? this.timers : this.p2Timers;

      if (ball.stuckToPaddle) {
        const pad = ball.owner === 1 ? this.paddle : this.p2Paddle;
        ball.x = pad.x + pad.width / 2 + ball.paddleOffset;
        ball.y =
          ball.owner === 1 ? pad.y - ball.radius - 1 : pad.y + pad.height + ball.radius + 1;
        ball.trail.length = 0;
        continue;
      }

      const targetSpeed = this.getEffectiveBallSpeed(ball.speed, ball.owner);
      const mag = Math.hypot(ball.vx, ball.vy);
      if (mag > 0.001) {
        ball.vx = (ball.vx / mag) * targetSpeed;
        ball.vy = (ball.vy / mag) * targetSpeed;
      }

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      if (Math.random() < 0.8) {
        ball.trail.push({ x: ball.x, y: ball.y });
        if (ball.trail.length > 10) {
          ball.trail.shift();
        }
      }

      // Steel side rail collisions
      if (ball.x - ball.radius < 10) {
        ball.x = 10 + ball.radius;
        ball.vx = Math.abs(ball.vx);
        soundEngine.playWallHit();
        this.wallFlashes.push({ side: 'left', pos: ball.y, life: 0.22, maxLife: 0.22 });
        this.spawnMetallicSparks(11, ball.y, 7, '#e2e8f0', this.skin.coreColor, 0, 1.4);
      } else if (ball.x + ball.radius > ARENA_WIDTH - 10) {
        ball.x = ARENA_WIDTH - 10 - ball.radius;
        ball.vx = -Math.abs(ball.vx);
        soundEngine.playWallHit();
        this.wallFlashes.push({ side: 'right', pos: ball.y, life: 0.22, maxLife: 0.22 });
        this.spawnMetallicSparks(
          ARENA_WIDTH - 11,
          ball.y,
          7,
          '#e2e8f0',
          this.skin.coreColor,
          Math.PI,
          1.4
        );
      }

      // Top rail only in 1P modes (2P top edge is defended by Player 2!)
      if (this.mode !== 'versus2p' && ball.y - ball.radius < 10) {
        ball.y = 10 + ball.radius;
        ball.vy = Math.abs(ball.vy);
        soundEngine.playWallHit();
        this.wallFlashes.push({ side: 'top', pos: ball.x, life: 0.22, maxLife: 0.22 });
        this.spawnMetallicSparks(ball.x, 11, 7, '#e2e8f0', this.skin.coreColor, Math.PI / 2, 1.4);
      }

      // Bottom Energy Shield (1P / Endless or P1 shield)
      if (
        this.timers.shield > 0 &&
        ball.vy > 0 &&
        ball.y + ball.radius >= ARENA_HEIGHT - 10 &&
        ball.y - ball.radius <= ARENA_HEIGHT
      ) {
        ball.y = ARENA_HEIGHT - 10 - ball.radius;
        ball.vy = -Math.abs(ball.vy);
        this.shieldHitFlash = 1;
        soundEngine.playShieldBounce();
        this.spawnMetallicSparks(ball.x, ARENA_HEIGHT - 10, 14, '#99f6e4', '#2dd4bf', -Math.PI / 2, 2.0);
        this.shockwaves.push({
          x: ball.x,
          y: ARENA_HEIGHT - 10,
          radius: 4,
          maxRadius: 46,
          color: '#2dd4bf',
          lineWidth: 2.5,
          life: 0.26,
          maxLife: 0.26,
        });
      }

      // Bottom Paddle (Player 1) collision
      if (
        ball.vy > 0 &&
        ball.x + ball.radius >= this.paddle.x &&
        ball.x - ball.radius <= this.paddle.x + this.paddle.width &&
        ball.y + ball.radius >= this.paddle.y &&
        ball.y - ball.radius <= this.paddle.y + this.paddle.height
      ) {
        this.handlePaddleBounce(ball, 1);
      }

      // Top Paddle (Player 2) collision in 2P mode
      if (
        this.mode === 'versus2p' &&
        ball.vy < 0 &&
        ball.x + ball.radius >= this.p2Paddle.x &&
        ball.x - ball.radius <= this.p2Paddle.x + this.p2Paddle.width &&
        ball.y - ball.radius <= this.p2Paddle.y + this.p2Paddle.height &&
        ball.y + ball.radius >= this.p2Paddle.y
      ) {
        this.handlePaddleBounce(ball, 2);
      }

      // Brick collisions
      for (const brick of this.bricks) {
        if (brick.destroyed) continue;
        if (this.circleIntersectsRect(ball.x, ball.y, ball.radius, brick)) {
          const isFireball = ownerTimers.fireball > 0;
          const isMega = ownerTimers.megaball > 0;
          if (!isFireball) {
            this.resolveBallBrickBounce(ball, brick);
          }
          const dmg = isFireball || isMega ? 99 : 1;
          this.damageBrick(
            brick,
            dmg,
            ball.owner,
            ball.x,
            ball.y,
            ownerTimers.lightning > 0
          );
          if (!isFireball) {
            break;
          }
        }
      }

      if (Math.abs(ball.vy) < targetSpeed * 0.16) {
        const signY = ball.vy >= 0 ? 1 : -1;
        const signX = ball.vx >= 0 ? 1 : -1;
        const minVy = targetSpeed * 0.24;
        const newVx = Math.sqrt(Math.max(0, targetSpeed * targetSpeed - minVy * minVy));
        ball.vy = signY * minVy;
        ball.vx = signX * newVx;
      }
    }
  }

  private handlePaddleBounce(ball: Ball, player: 1 | 2): void {
    const pad = player === 1 ? this.paddle : this.p2Paddle;
    const t = player === 1 ? this.timers : this.p2Timers;

    if (this.mode !== 'versus2p') {
      this.comboCount = 0;
    } else {
      ball.owner = player;
    }

    const paddleCenter = pad.x + pad.width / 2;
    const hitOffset = Math.max(-1, Math.min(1, (ball.x - paddleCenter) / (pad.width / 2)));

    pad.recoilY = player === 1 ? 3.5 : -3.5;
    pad.impactFlash = 1;
    pad.impactX = ball.x;

    const sparkAccent =
      t.fireball > 0
        ? '#fb923c'
        : t.laser > 0
          ? '#fb7185'
          : player === 1
            ? this.skin.coreColor
            : '#fda4af';
    const contactY = player === 1 ? pad.y : pad.y + pad.height;
    const sprayDir = player === 1 ? -Math.PI / 2 : Math.PI / 2;

    this.spawnMetallicSparks(ball.x, contactY, 13, '#fef08a', sparkAccent, sprayDir, 1.6);
    this.shockwaves.push({
      x: ball.x,
      y: contactY,
      radius: 4,
      maxRadius: 34,
      color: sparkAccent,
      lineWidth: 2,
      life: 0.24,
      maxLife: 0.24,
    });

    if (t.magnet > 0) {
      ball.stuckToPaddle = true;
      ball.paddleOffset = hitOffset * (pad.width / 2 - ball.radius - 4);
      ball.y = player === 1 ? pad.y - ball.radius - 1 : pad.y + pad.height + ball.radius + 1;
      soundEngine.playPaddleHit();
      this.pushHud(true);
      return;
    }

    const maxBounceAngle = (64 * Math.PI) / 180;
    const angle = hitOffset * maxBounceAngle;
    const speed = this.getEffectiveBallSpeed(ball.speed, player);
    ball.vx = Math.sin(angle) * speed;
    ball.vy = player === 1 ? -Math.cos(angle) * speed : Math.cos(angle) * speed;
    ball.y = player === 1 ? pad.y - ball.radius - 1 : pad.y + pad.height + ball.radius + 1;
    soundEngine.playPaddleHit();
  }

  private circleIntersectsRect(
    cx: number,
    cy: number,
    r: number,
    rect: { x: number; y: number; width: number; height: number }
  ): boolean {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= r * r;
  }

  private resolveBallBrickBounce(ball: Ball, brick: Brick): void {
    const overlapLeft = ball.x + ball.radius - brick.x;
    const overlapRight = brick.x + brick.width - (ball.x - ball.radius);
    const overlapTop = ball.y + ball.radius - brick.y;
    const overlapBottom = brick.y + brick.height - (ball.y - ball.radius);

    const minOverlapX = Math.min(overlapLeft, overlapRight);
    const minOverlapY = Math.min(overlapTop, overlapBottom);

    if (minOverlapX < minOverlapY) {
      ball.vx = overlapLeft < overlapRight ? -Math.abs(ball.vx) : Math.abs(ball.vx);
    } else {
      ball.vy = overlapTop < overlapBottom ? -Math.abs(ball.vy) : Math.abs(ball.vy);
    }
  }

  private damageBrick(
    brick: Brick,
    damage: number,
    owner: 1 | 2,
    impactX?: number,
    impactY?: number,
    triggerLightning = false
  ): void {
    if (brick.destroyed) return;
    brick.hp -= damage;
    brick.hitFlash = 1;

    if (brick.hp <= 0) {
      this.destroyBrick(brick, owner, true);
      if (triggerLightning) {
        this.dischargeLightningFrom(brick, owner);
      }
    } else {
      soundEngine.playArmorHit();
      const ix = impactX ?? brick.x + brick.width / 2;
      const iy = impactY ?? brick.y + brick.height / 2;
      const pal = BRICK_PALETTE[brick.colorKey];
      this.spawnMetallicSparks(ix, iy, 11, '#ffffff', pal.spark, 0, Math.PI * 2);
      this.shockwaves.push({
        x: ix,
        y: iy,
        radius: 3,
        maxRadius: 24,
        color: pal.topHighlight,
        lineWidth: 1.5,
        life: 0.18,
        maxLife: 0.18,
      });
    }
  }

  private dischargeLightningFrom(source: Brick, owner: 1 | 2): void {
    const sx = source.x + source.width / 2;
    const sy = source.y + source.height / 2;

    const candidates = this.bricks
      .filter((b) => !b.destroyed && b.id !== source.id)
      .map((b) => ({
        brick: b,
        dist: Math.hypot(b.x + b.width / 2 - sx, b.y + b.height / 2 - sy),
      }))
      .filter((entry) => entry.dist <= 165)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 2);

    if (candidates.length === 0) return;
    soundEngine.playLightning();

    for (const target of candidates) {
      const tx = target.brick.x + target.brick.width / 2;
      const ty = target.brick.y + target.brick.height / 2;
      this.electricArcs.push({
        segments: this.buildLightningPath(sx, sy, tx, ty),
        color: '#38bdf8',
        life: 0.24,
        maxLife: 0.24,
      });
      this.damageBrick(target.brick, 1, owner, tx, ty, false);
    }
  }

  private buildLightningPath(
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): Array<{ x: number; y: number }> {
    const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
    const steps = 5;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 22,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 22,
      });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  private destroyBrick(brick: Brick, owner: 1 | 2, allowChain: boolean): void {
    if (brick.destroyed) return;
    brick.destroyed = true;
    this.comboCount += 1;
    if (this.comboCount > this.maxRunCombo) {
      this.maxRunCombo = this.comboCount;
    }
    this.totalBricksBroken += 1;

    if (owner === 2 && this.mode === 'versus2p') {
      this.p2Score += POINTS_PER_BRICK;
    } else {
      this.score += POINTS_PER_BRICK;
      this.levelScore += POINTS_PER_BRICK;
      if (this.mode !== 'versus2p' && this.score > this.highScore) {
        this.highScore = this.score;
        this.isNewHighScore = true;
      }
    }

    if (this.totalBricksBroken % 5 === 0) {
      this.runCreditsEarned += 1;
    }

    const centerX = brick.x + brick.width / 2;
    const centerY = brick.y + brick.height / 2;
    const palette = BRICK_PALETTE[brick.colorKey];

    this.floatingTexts.push({
      x: centerX,
      y: centerY,
      vy: owner === 2 && this.mode === 'versus2p' ? 52 : -52,
      text: `+${POINTS_PER_BRICK}`,
      color: owner === 2 && this.mode === 'versus2p' ? '#fda4af' : '#fde68a',
      life: 0.7,
      maxLife: 0.7,
    });

    if (this.mode !== 'versus2p' && (this.comboCount === 6 || this.comboCount === 12 || this.comboCount === 20)) {
      this.runCreditsEarned += 2;
      this.floatingTexts.push({
        x: centerX,
        y: centerY - 18,
        vy: -44,
        text: `${this.comboCount}x KOMBO!`,
        color: '#38bdf8',
        life: 0.95,
        maxLife: 0.95,
        scale: 1.15,
      });
    }

    if (brick.kind === 'tnt' && allowChain) {
      soundEngine.playExplosion();
      if (this.settings.shakeEnabled) {
        this.shakeTime = 0.28;
        this.shakeIntensity = 7;
      }
      this.screenFlashAlpha = 0.22;
      this.screenFlashColor = '#fb923c';
      this.spawnExplosionParticles(centerX, centerY);
      this.shockwaves.push(
        {
          x: centerX,
          y: centerY,
          radius: 8,
          maxRadius: 118,
          color: '#fb923c',
          lineWidth: 3.5,
          life: 0.36,
          maxLife: 0.36,
        },
        {
          x: centerX,
          y: centerY,
          radius: 4,
          maxRadius: 72,
          color: '#fef08a',
          lineWidth: 2,
          life: 0.26,
          maxLife: 0.26,
        }
      );

      this.callbacks.onGameEvent?.({
        type: 'tnt_exploded',
        snapshot: this.getSnapshot(),
      });

      for (const other of this.bricks) {
        if (other.destroyed) continue;
        if (Math.abs(other.row - brick.row) <= 1 && Math.abs(other.col - brick.col) <= 1) {
          this.destroyBrick(other, owner, true);
        }
      }
    } else {
      soundEngine.playBrickBreak(this.comboCount);
      if (
        this.settings.shakeEnabled &&
        (brick.kind === 'armored2' || brick.kind === 'armored3')
      ) {
        this.shakeTime = Math.max(this.shakeTime, 0.1);
        this.shakeIntensity = Math.max(this.shakeIntensity, 2.5);
      }
      this.spawnBrickDestructionEffects(brick, palette);
    }

    const dropChance = Math.max(
      0.1,
      this.currentBlueprint.powerUpChance + this.getDifficultyDropBonus()
    );
    if (Math.random() < dropChance) {
      this.spawnPowerUp(centerX, centerY, owner);
    }

    this.callbacks.onGameEvent?.({
      type: 'brick_broken',
      value: this.comboCount,
      snapshot: this.getSnapshot(),
    });
  }

  private pushParticle(p: Particle): void {
    const cap = this.getMaxParticles();
    if (this.particles.length >= cap) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  private spawnMetallicSparks(
    x: number,
    y: number,
    count: number,
    coreColor: string,
    accentColor: string,
    baseAngle: number,
    spread: number
  ): void {
    const scaledCount = Math.max(2, Math.round(count * this.getParticleMultiplier()));
    for (let i = 0; i < scaledCount; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * spread;
      const speed = 135 + Math.random() * 290;
      const life = 0.24 + Math.random() * 0.34;
      const isWhiteHot = i % 3 === 0;
      this.pushParticle({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: isWhiteHot ? 2.2 : 1.7,
        width: 0,
        height: 0,
        rot: 0,
        vRot: 0,
        color: isWhiteHot ? '#ffffff' : i % 2 === 0 ? coreColor : accentColor,
        highlightColor: '',
        alpha: 1,
        life,
        maxLife: life,
        gravity: 420,
        drag: 0.965,
      });
    }
  }

  private spawnBrickDestructionEffects(
    brick: Brick,
    palette: (typeof BRICK_PALETTE)[BrickColorKey]
  ): void {
    const cx = brick.x + brick.width / 2;
    const cy = brick.y + brick.height / 2;

    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 8,
      maxRadius: 42,
      color: palette.topHighlight,
      lineWidth: 2,
      life: 0.22,
      maxLife: 0.22,
    });

    this.spawnMetallicSparks(cx, cy, 14, palette.spark, palette.particle, 0, Math.PI * 2);

    const shardCount = Math.max(2, Math.round(6 * this.getParticleMultiplier()));
    for (let i = 0; i < shardCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 170;
      const life = 0.4 + Math.random() * 0.32;
      this.pushParticle({
        kind: 'shard',
        x: brick.x + 8 + Math.random() * (brick.width - 16),
        y: brick.y + 4 + Math.random() * (brick.height - 8),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 65,
        size: 5,
        width: 5 + Math.random() * 6,
        height: 3 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 18,
        color: palette.fillTop,
        highlightColor: palette.topHighlight,
        alpha: 1,
        life,
        maxLife: life,
        gravity: 520,
        drag: 0.99,
      });
    }
  }

  private spawnExplosionParticles(x: number, y: number): void {
    this.spawnMetallicSparks(x, y, 26, '#fef08a', '#fb923c', 0, Math.PI * 2);

    const colors = ['#fb923c', '#facc15', '#ef4444', '#e2e8f0'];
    const count = Math.max(5, Math.round(14 * this.getParticleMultiplier()));
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 110 + Math.random() * 290;
      const life = 0.38 + Math.random() * 0.42;
      this.pushParticle({
        kind: i % 2 === 0 ? 'shard' : 'ember',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: 3.5 + Math.random() * 3.5,
        width: 6 + Math.random() * 5,
        height: 4 + Math.random() * 3,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 20,
        color: colors[i % colors.length],
        highlightColor: '#fef9c3',
        alpha: 1,
        life,
        maxLife: life,
        gravity: 340,
        drag: 0.97,
      });
    }
  }

  private spawnPowerUp(x: number, y: number, owner: 1 | 2): void {
    const pool: PowerUpType[] =
      this.mode === 'versus2p'
        ? ['WIDE', 'MULTI', 'FIREBALL', 'LASER', 'LIGHTNING', 'MEGABALL', 'LIFE', 'SHRINK']
        : [
            'WIDE',
            'WIDE',
            'MULTI',
            'MULTI',
            'FIREBALL',
            'LASER',
            'LIGHTNING',
            'SHIELD',
            'MEGABALL',
            'SLOW',
            'MAGNET',
            'LIFE',
            'SHRINK',
          ];
    const type = pool[Math.floor(Math.random() * pool.length)];
    const meta = POWERUP_META[type];
    const width = 76;
    const height = 22;
    this.powerUps.push({
      id: this.nextId++,
      owner,
      x: Math.max(14, Math.min(ARENA_WIDTH - width - 14, x - width / 2)),
      y: y - height / 2,
      width,
      height,
      vy: owner === 2 && this.mode === 'versus2p' ? -155 : 155,
      type,
      label: meta.label,
      positive: meta.positive,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private updateLasers(dt: number): void {
    const nextLasers: LaserBolt[] = [];
    const topLimit = this.mode === 'versus2p' ? 0 : 10;
    for (const laser of this.lasers) {
      laser.y += laser.vy * dt;
      if (laser.y + laser.height < topLimit || laser.y > ARENA_HEIGHT) {
        continue;
      }

      let hitBrick = false;
      for (const brick of this.bricks) {
        if (brick.destroyed) continue;
        if (
          laser.x + laser.width >= brick.x &&
          laser.x <= brick.x + brick.width &&
          laser.y <= brick.y + brick.height &&
          laser.y + laser.height >= brick.y
        ) {
          this.spawnMetallicSparks(
            laser.x + 2,
            laser.y,
            7,
            '#fef08a',
            '#fb7185',
            laser.vy < 0 ? Math.PI / 2 : -Math.PI / 2,
            1.5
          );
          this.damageBrick(brick, 1, laser.owner, laser.x + 2, laser.y, false);
          hitBrick = true;
          break;
        }
      }
      if (!hitBrick) {
        nextLasers.push(laser);
      }
    }
    this.lasers = nextLasers;
  }

  private updatePowerUps(dt: number): void {
    const nextCapsules: PowerUpCapsule[] = [];
    for (const cap of this.powerUps) {
      cap.y += cap.vy * dt;
      cap.phase += dt * 5;
      if (cap.y > ARENA_HEIGHT + 24 || cap.y + cap.height < -24) continue;

      const hitP1 =
        cap.x + cap.width >= this.paddle.x &&
        cap.x <= this.paddle.x + this.paddle.width &&
        cap.y + cap.height >= this.paddle.y &&
        cap.y <= this.paddle.y + this.paddle.height;

      const hitP2 =
        this.mode === 'versus2p' &&
        cap.x + cap.width >= this.p2Paddle.x &&
        cap.x <= this.p2Paddle.x + this.p2Paddle.width &&
        cap.y + cap.height >= this.p2Paddle.y &&
        cap.y <= this.p2Paddle.y + this.p2Paddle.height;

      if (hitP1) {
        this.applyPowerUp(cap, 1);
      } else if (hitP2) {
        this.applyPowerUp(cap, 2);
      } else {
        nextCapsules.push(cap);
      }
    }
    this.powerUps = nextCapsules;
  }

  private applyPowerUp(cap: PowerUpCapsule, catcher: 1 | 2): void {
    soundEngine.playPowerUp(cap.positive);
    const meta = POWERUP_META[cap.type];
    const pad = catcher === 1 ? this.paddle : this.p2Paddle;
    const t = catcher === 1 ? this.timers : this.p2Timers;
    const catchX = cap.x + cap.width / 2;
    const catchY = catcher === 1 ? pad.y : pad.y + pad.height;

    pad.recoilY = catcher === 1 ? 3 : -3;
    pad.impactFlash = 1;
    pad.impactX = catchX;

    this.spawnMetallicSparks(
      catchX,
      catchY,
      22,
      '#ffffff',
      meta.accent,
      catcher === 1 ? -Math.PI / 2 : Math.PI / 2,
      2.3
    );
    this.shockwaves.push({
      x: catchX,
      y: catchY,
      radius: 6,
      maxRadius: 56,
      color: meta.accent,
      lineWidth: 2.5,
      life: 0.3,
      maxLife: 0.3,
    });

    this.floatingTexts.push({
      x: catchX,
      y: catcher === 1 ? pad.y - 18 : pad.y + pad.height + 22,
      vy: catcher === 1 ? -48 : 48,
      text: meta.label,
      color: meta.accent,
      life: 0.9,
      maxLife: 0.9,
    });

    switch (cap.type) {
      case 'WIDE':
        t.shrink = 0;
        t.wide = 15;
        this.updatePaddleWidth(catcher);
        break;
      case 'SHRINK':
        t.wide = 0;
        t.shrink = 10;
        this.updatePaddleWidth(catcher);
        break;
      case 'FIREBALL':
        t.fireball = 10;
        break;
      case 'LASER':
        t.laser = 14;
        break;
      case 'SLOW':
        t.slow = 12;
        break;
      case 'MAGNET':
        t.magnet = 14;
        break;
      case 'LIGHTNING':
        t.lightning = 12;
        break;
      case 'SHIELD':
        t.shield = 14;
        break;
      case 'MEGABALL':
        t.megaball = 12;
        for (const b of this.balls) {
          if (b.owner === catcher) b.radius = MEGA_BALL_RADIUS;
        }
        break;
      case 'LIFE':
        if (catcher === 1) this.lives = Math.min(MAX_LIVES, this.lives + 1);
        else this.p2Lives = Math.min(MAX_LIVES, this.p2Lives + 1);
        break;
      case 'MULTI': {
        const spawned: Ball[] = [];
        const ownedCount = this.balls.filter((b) => b.owner === catcher).length;
        for (const ball of this.balls) {
          if (ownedCount + spawned.length >= 4) break;
          if (ball.owner !== catcher) continue;
          if (ball.stuckToPaddle) ball.stuckToPaddle = false;
          const speed = this.getEffectiveBallSpeed(ball.speed, catcher);
          const baseAngle = Math.atan2(ball.vy, ball.vx);
          for (const offset of [-0.35, 0.35]) {
            if (ownedCount + spawned.length >= 4) break;
            const a = baseAngle + offset;
            spawned.push({
              id: this.nextId++,
              owner: catcher,
              x: ball.x,
              y: ball.y,
              vx: Math.cos(a) * speed,
              vy: Math.sin(a) * speed,
              radius: t.megaball > 0 ? MEGA_BALL_RADIUS : BASE_BALL_RADIUS,
              speed: ball.speed,
              stuckToPaddle: false,
              paddleOffset: 0,
              trail: [],
            });
          }
        }
        this.balls.push(...spawned);
        break;
      }
    }

    this.callbacks.onGameEvent?.({
      type: 'powerup_caught',
      snapshot: this.getSnapshot(),
    });
    this.pushHud(true);
  }

  private updateEffects(dt: number): void {
    const dragPow = dt * 60;
    let writeIdx = 0;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;

      const dragFactor = p.drag === 0.99 ? 0.99 : Math.pow(p.drag, dragPow);
      p.vx *= dragFactor;
      p.vy *= dragFactor;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;

      if (p.kind === 'spark') {
        if (p.x < 10) {
          p.x = 10;
          p.vx = Math.abs(p.vx) * 0.68;
        } else if (p.x > ARENA_WIDTH - 10) {
          p.x = ARENA_WIDTH - 10;
          p.vx = -Math.abs(p.vx) * 0.68;
        }
        if (this.mode !== 'versus2p' && p.y < 10) {
          p.y = 10;
          p.vy = Math.abs(p.vy) * 0.68;
        }
        // Bounce sparks off the paddles for realistic metallic physics
        if (
          p.vy > 0 &&
          p.y >= this.paddle.y &&
          p.y <= this.paddle.y + 8 &&
          p.x >= this.paddle.x &&
          p.x <= this.paddle.x + this.paddle.width
        ) {
          p.y = this.paddle.y;
          p.vy = -Math.abs(p.vy) * 0.55;
        } else if (
          this.mode === 'versus2p' &&
          p.vy < 0 &&
          p.y <= this.p2Paddle.y + this.p2Paddle.height &&
          p.y >= this.p2Paddle.y + this.p2Paddle.height - 8 &&
          p.x >= this.p2Paddle.x &&
          p.x <= this.p2Paddle.x + this.p2Paddle.width
        ) {
          p.y = this.p2Paddle.y + this.p2Paddle.height;
          p.vy = Math.abs(p.vy) * 0.55;
        }
      }

      p.alpha = Math.max(0, p.life / p.maxLife);
      this.particles[writeIdx++] = p;
    }
    this.particles.length = writeIdx;

    // Update shockwaves in place
    let swWrite = 0;
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) continue;
      const progress = 1 - sw.life / sw.maxLife;
      sw.radius = 4 + (sw.maxRadius - 4) * (1 - Math.pow(1 - progress, 2));
      this.shockwaves[swWrite++] = sw;
    }
    this.shockwaves.length = swWrite;

    let arcWrite = 0;
    for (let i = 0; i < this.electricArcs.length; i++) {
      const arc = this.electricArcs[i];
      arc.life -= dt;
      if (arc.life > 0) this.electricArcs[arcWrite++] = arc;
    }
    this.electricArcs.length = arcWrite;

    let wfWrite = 0;
    for (let i = 0; i < this.wallFlashes.length; i++) {
      const wf = this.wallFlashes[i];
      wf.life -= dt;
      if (wf.life > 0) this.wallFlashes[wfWrite++] = wf;
    }
    this.wallFlashes.length = wfWrite;

    let ftWrite = 0;
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) continue;
      ft.y += ft.vy * dt;
      this.floatingTexts[ftWrite++] = ft;
    }
    this.floatingTexts.length = ftWrite;
  }

  private handleLifeLost(): void {
    soundEngine.playLifeLost();
    this.lives -= 1;
    this.comboCount = 0;
    this.powerUps = [];
    this.lasers = [];
    this.resetTimers();

    if (this.lives <= 0) {
      this.gameState = 'GAME_OVER';
      const snap = this.getSnapshot();
      this.callbacks.onGameEvent?.({ type: 'run_ended', snapshot: snap });
      this.pushHud(true);
    } else {
      this.spawnBallForPlayer(1);
      this.pushHud(true);
    }
  }

  private triggerSlowMoFinish(): void {
    this.pendingLevelClear = true;
    this.slowMoFinishTimer = 0.55;
    this.powerUps = [];
    this.lasers = [];
    if (this.mode !== 'versus2p') {
      this.runCreditsEarned += 15;
    }
    soundEngine.playLevelClear();
  }

  private completeLevelTransition(): void {
    this.resetTimers();

    if (this.mode === 'versus2p') {
      this.winner2p =
        this.score > this.p2Score
          ? 1
          : this.p2Score > this.score
            ? 2
            : this.lives >= this.p2Lives
              ? 1
              : 2;
      this.gameState = 'LEVEL_CLEAR';
      this.pushHud(true);
      return;
    }

    if (this.mode === 'campaign' && this.levelIndex + 1 >= LEVELS.length) {
      soundEngine.playVictory();
      this.runCreditsEarned += 35;
      this.gameState = 'VICTORY';
      const snap = this.getSnapshot();
      this.callbacks.onGameEvent?.({ type: 'campaign_victory', snapshot: snap });
      this.callbacks.onGameEvent?.({ type: 'run_ended', snapshot: snap });
    } else {
      this.gameState = 'LEVEL_CLEAR';
      this.callbacks.onGameEvent?.({
        type: 'level_cleared',
        snapshot: this.getSnapshot(),
      });
    }
    this.pushHud(true);
  }

  public getSnapshot(): HudSnapshot {
    let remaining = 0;
    for (let i = 0; i < this.bricks.length; i++) {
      if (!this.bricks[i].destroyed) remaining++;
    }
    return {
      gameState: this.gameState,
      mode: this.mode,
      score: this.score,
      p2Score: this.p2Score,
      highScore: this.highScore,
      levelIndex: this.levelIndex,
      totalLevels: this.mode === 'campaign' ? LEVELS.length : this.levelIndex + 1,
      levelName: this.currentBlueprint.name,
      brickRows: this.currentBlueprint.rows,
      lives: this.lives,
      p2Lives: this.p2Lives,
      winner2p: this.winner2p,
      bricksRemaining: remaining,
      bricksTotal: this.bricks.length,
      totalBricksBroken: this.totalBricksBroken,
      levelScore: this.levelScore,
      runCreditsEarned: this.runCreditsEarned,
      comboCount: this.comboCount,
      maxRunCombo: this.maxRunCombo,
      isNewHighScore: this.isNewHighScore,
      timers: { ...this.timers },
      ballStuck: this.balls.some((b) => b.stuckToPaddle),
      fps: this.fps,
    };
  }

  private pushHud(force: boolean, nowMs: number = performance.now()): void {
    if (force || nowMs - this.lastHudPush > 110) {
      this.lastHudPush = nowMs;
      this.callbacks.onHudChange(this.getSnapshot());
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    if (this.shakeTime > 0 && this.settings.shakeEnabled) {
      const dx = (Math.random() * 2 - 1) * this.shakeIntensity;
      const dy = (Math.random() * 2 - 1) * this.shakeIntensity;
      ctx.translate(dx, dy);
    }

    // 1. Pre-baked deep space backdrop & brushed steel arena rails (1 drawImage!)
    const bg = this.mode === 'versus2p' ? this.bgCache2P : this.bgCache1P;
    if (bg) {
      ctx.drawImage(bg, 0, 0);
    } else {
      ctx.fillStyle = '#060a15';
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    }

    // Lightweight foreground twinkling stars
    for (let i = 0; i < this.stars.length; i++) {
      const star = this.stars[i];
      const twinkle = 0.65 + 0.35 * Math.sin(star.twinklePhase);
      ctx.fillStyle = `rgba(226, 232, 240, ${star.alpha * twinkle})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }

    // Wall impact flashes (pre-baked radial glow sprites)
    if (this.wallFlashes.length > 0) {
      const cyanGlow = this.glowSprites.get('cyan');
      if (cyanGlow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.wallFlashes.length; i++) {
          const wf = this.wallFlashes[i];
          ctx.globalAlpha = wf.life / wf.maxLife;
          if (wf.side === 'left') {
            ctx.drawImage(cyanGlow, 10 - 32, wf.pos - 32, 64, 64);
          } else if (wf.side === 'right') {
            ctx.drawImage(cyanGlow, ARENA_WIDTH - 10 - 32, wf.pos - 32, 64, 64);
          } else {
            ctx.drawImage(cyanGlow, wf.pos - 32, 10 - 32, 64, 64);
          }
        }
        ctx.restore();
      }
    }

    // 2. Pre-baked 3D metallic bricks (single drawImage per brick!)
    for (let i = 0; i < this.bricks.length; i++) {
      const brick = this.bricks[i];
      if (brick.destroyed) continue;

      const dmg = Math.min(2, brick.maxHp - brick.hp);
      const sprite =
        this.brickSprites.get(`${brick.colorKey}_${dmg}`) ||
        this.brickSprites.get(`${brick.colorKey}_0`);
      if (sprite) {
        ctx.drawImage(sprite, brick.x - 3, brick.y - 3);
      }

      if (brick.hitFlash > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${brick.hitFlash * 0.72})`;
        ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
      }
    }

    // 3. Volumetric ball ambient lighting (pre-baked glow sprites, zero gradient alloc!)
    if (this.settings.particlesDensity !== 'low') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.24;
      for (let i = 0; i < this.balls.length; i++) {
        const ball = this.balls[i];
        const t = ball.owner === 1 ? this.timers : this.p2Timers;
        const glowKey =
          t.fireball > 0
            ? 'orange'
            : t.lightning > 0
              ? 'cyan'
              : ball.owner === 2 && this.mode === 'versus2p'
                ? 'rose'
                : 'amber';
        const g = this.glowSprites.get(glowKey);
        if (g) {
          ctx.drawImage(g, ball.x - 56, ball.y - 56, 112, 112);
        }
      }
      ctx.restore();
    }

    // 4. Pre-baked glossy 3D capsules
    for (let i = 0; i < this.powerUps.length; i++) {
      const cap = this.powerUps[i];
      const sprite = this.capsuleSprites.get(cap.type);
      if (sprite) {
        ctx.drawImage(sprite, cap.x - 4, cap.y - 4);
      }
    }

    // 5. Bottom Energy Shield
    if (this.timers.shield > 0) {
      this.renderShieldBarrier(ctx);
    }

    // 6. Lasers
    if (this.lasers.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.lasers.length; i++) {
        const laser = this.lasers[i];
        ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.fillRect(laser.x - 2, laser.y - 2, laser.width + 4, laser.height + 6);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(laser.x, laser.y, laser.width, laser.height);
      }
      ctx.restore();
    }

    // 7. Paddles (Player 1 bottom, Player 2 top in 2P mode)
    this.renderPaddle(ctx, 1);
    if (this.mode === 'versus2p') {
      this.renderPaddle(ctx, 2);
    }

    // 8. Chrome / Energy Balls & Trails
    for (let i = 0; i < this.balls.length; i++) {
      this.renderBall(ctx, this.balls[i]);
    }

    // 9. Particles, Electric Arcs, Shockwaves
    this.renderParticlesAndShockwaves(ctx);

    // 10. Floating Score Popups
    if (this.floatingTexts.length > 0) {
      ctx.textAlign = 'center';
      for (let i = 0; i < this.floatingTexts.length; i++) {
        const ft = this.floatingTexts[i];
        const alpha = Math.max(0, ft.life / ft.maxLife);
        ctx.globalAlpha = alpha;
        const px = ft.scale ? Math.round(14 * ft.scale) : 14;
        ctx.font = `700 ${px}px "JetBrains Mono", monospace`;
        ctx.fillStyle = '#020617';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;
    }

    if (this.screenFlashAlpha > 0) {
      ctx.fillStyle = this.screenFlashColor;
      ctx.globalAlpha = this.screenFlashAlpha;
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  private renderShieldBarrier(ctx: CanvasRenderingContext2D): void {
    const y = ARENA_HEIGHT - 8;
    const pulse = 0.65 + 0.35 * Math.sin(this.timeElapsed * 7);
    const boost = this.shieldHitFlash * 0.4;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(45, 212, 191, ${Math.min(1, 0.65 * pulse + boost)})`;
    ctx.lineWidth = 3 + this.shieldHitFlash * 3;
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(ARENA_WIDTH - 12, y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(204, 251, 241, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(ARENA_WIDTH - 12, y);
    ctx.stroke();
    ctx.restore();
  }

  private renderPaddle(ctx: CanvasRenderingContext2D, player: 1 | 2): void {
    const pad = player === 1 ? this.paddle : this.p2Paddle;
    const t = player === 1 ? this.timers : this.p2Timers;
    const x = pad.x;
    const y = pad.y + pad.recoilY;
    const w = pad.width;
    const h = pad.height;
    const endCapW = 16;

    // Thruster underglow (pre-baked sprite!)
    const glowKey = player === 2 ? 'rose' : 'cyan';
    const glow = this.glowSprites.get(glowKey);
    if (glow) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35;
      const glowY = player === 1 ? y + h - 10 : y - 14;
      ctx.drawImage(glow, x, glowY, w, 24);
      ctx.restore();
    }

    // Dynamic horizontal thruster flare when moving fast
    if (Math.abs(pad.velocityX) > 3) {
      ctx.fillStyle = player === 1 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(251, 113, 133, 0.55)';
      const flareX = pad.velocityX > 0 ? x - 8 : x + w;
      ctx.fillRect(flareX, y + 4, 8, h - 8);
    }

    const bodyGrad = ctx.createLinearGradient(0, y, 0, y + h);
    if (player === 2) {
      bodyGrad.addColorStop(0, '#ffe4e6');
      bodyGrad.addColorStop(0.32, '#e11d48');
      bodyGrad.addColorStop(1, '#4c0519');
    } else {
      bodyGrad.addColorStop(0, this.skin.paddleTop);
      bodyGrad.addColorStop(0.28, this.skin.paddleMid);
      bodyGrad.addColorStop(1, this.skin.paddleBot);
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();

    const capColor =
      t.laser > 0
        ? '#fb7185'
        : t.magnet > 0
          ? '#a5b4fc'
          : player === 2
            ? '#fda4af'
            : this.skin.capTop;

    ctx.fillStyle = capColor;
    ctx.beginPath();
    ctx.roundRect(x, y, endCapW, h, [8, 2, 2, 8]);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x + w - endCapW, y, endCapW, h, [2, 8, 8, 2]);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + w / 2 - 18, y + 5, 36, 5);
    ctx.fillStyle =
      t.laser > 0
        ? '#fb7185'
        : t.magnet > 0
          ? '#818cf8'
          : player === 2
            ? '#fecdd3'
            : this.skin.coreColor;
    ctx.fillRect(x + w / 2 - 14, y + 6.5, 28, 2);

    if (pad.impactFlash > 0) {
      const whiteGlow = this.glowSprites.get('white');
      if (whiteGlow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = pad.impactFlash * 0.85;
        ctx.drawImage(whiteGlow, pad.impactX - 36, y - 16, 72, 48);
        ctx.restore();
      }
    }

    if (t.laser > 0) {
      const turretY = player === 1 ? y - 6 : y + h;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 9, turretY, 6, 6);
      ctx.fillRect(x + w - 15, turretY, 6, 6);
    }
  }

  private renderBall(ctx: CanvasRenderingContext2D, ball: Ball): void {
    const t = ball.owner === 1 ? this.timers : this.p2Timers;
    const isFireball = t.fireball > 0;
    const isLightning = t.lightning > 0;
    const isMega = t.megaball > 0;

    // Motion trail (batched)
    if (ball.trail.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const trailRGB = isFireball
        ? '251, 146, 60'
        : isLightning
          ? '56, 189, 248'
          : ball.owner === 2 && this.mode === 'versus2p'
            ? '251, 113, 133'
            : this.skin.trailColor;
      for (let i = 0; i < ball.trail.length; i++) {
        const tr = ball.trail[i];
        const frac = (i + 1) / ball.trail.length;
        ctx.fillStyle = `rgba(${trailRGB}, ${frac * 0.28})`;
        const r = ball.radius * frac * 0.82;
        ctx.fillRect(tr.x - r, tr.y - r, r * 2, r * 2);
      }
      ctx.restore();
    }

    if (ball.stuckToPaddle) {
      const pad = ball.owner === 1 ? this.paddle : this.p2Paddle;
      const ratio = Math.max(-0.8, Math.min(0.8, ball.paddleOffset / (pad.width / 2)));
      const angle = ratio * (Math.PI / 3.2);
      const aimLen = 54;
      const tx = ball.x + Math.sin(angle) * aimLen;
      const ty = ball.owner === 1 ? ball.y - Math.cos(angle) * aimLen : ball.y + Math.cos(angle) * aimLen;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = ball.owner === 1 ? 'rgba(251, 191, 36, 0.72)' : 'rgba(253, 164, 175, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ball.x, ball.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    }

    const spriteKey = isFireball
      ? 'fireball'
      : isLightning
        ? 'lightning'
        : isMega
          ? 'megaball'
          : ball.owner === 2 && this.mode === 'versus2p'
            ? 'p2'
            : `skin_${this.skin.id}`;
    const sprite = this.ballSprites.get(spriteKey) || this.ballSprites.get('skin_classic');
    if (sprite) {
      const drawSize = ball.radius * 2.4;
      ctx.drawImage(sprite, ball.x - drawSize / 2, ball.y - drawSize / 2, drawSize, drawSize);
    }
  }

  private renderParticlesAndShockwaves(ctx: CanvasRenderingContext2D): void {
    // 1. Tumbling 3D brick shards
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.kind !== 'shard') continue;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
      if (p.highlightColor) {
        ctx.fillStyle = p.highlightColor;
        ctx.fillRect(-p.width / 2, -p.height / 2, p.width, 1.5);
      }
      ctx.restore();
    }

    // 2. Additive glowing sparks, embers, electric arcs & shockwaves
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < this.electricArcs.length; i++) {
      const arc = this.electricArcs[i];
      ctx.globalAlpha = Math.max(0, arc.life / arc.maxLife);
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let j = 0; j < arc.segments.length; j++) {
        const pt = arc.segments[j];
        if (j === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      const frac = sw.life / sw.maxLife;
      ctx.globalAlpha = Math.max(0, frac) * 0.72;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth * frac;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.lineCap = 'round';
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.kind === 'shard') continue;

      ctx.globalAlpha = p.alpha;
      if (p.kind === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 0.024, p.y - p.vy * 0.024);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }
}
