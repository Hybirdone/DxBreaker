import {
  AchievementDef,
  GameSettings,
  LevelBlueprint,
  PlayerProfile,
  SkinDef,
} from './types';

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  soundVolume: 0.75,
  ambientEnabled: false,
  shakeEnabled: true,
  particlesDensity: 'ultra',
  showFps: false,
  paddleSpeed: 'normal',
  difficulty: 'classic',
};

export const DEFAULT_PROFILE: PlayerProfile = {
  displayName: 'Oyuncu',
  highScore: 0,
  highestLevel: 1,
  credits: 0,
  totalBricksBroken: 0,
  totalGamesPlayed: 0,
  totalPowerUpsCaught: 0,
  maxCombo: 0,
  equippedSkin: 'classic',
  unlockedSkins: ['classic'],
  unlockedAchievements: [],
  settings: { ...DEFAULT_SETTINGS },
};

export const SKINS: SkinDef[] = [
  {
    id: 'classic',
    name: 'Klasik Krom',
    description: 'Fırçalanmış gümüş çelik gövde ve kehribar enerji uçları.',
    cost: 0,
    paddleTop: '#f8fafc',
    paddleMid: '#94a3b8',
    paddleBot: '#1e293b',
    capTop: '#fbbf24',
    capBot: '#b45309',
    coreColor: '#38bdf8',
    trailColor: '56, 189, 248',
    ballHighlight: '#e2e8f0',
  },
  {
    id: 'plasma',
    name: 'Plazma Mavisi',
    description: 'Yüksek iletken kobalt alaşım ve elektrik mavisi iz.',
    cost: 60,
    paddleTop: '#e0f2fe',
    paddleMid: '#38bdf8',
    paddleBot: '#0c4a6e',
    capTop: '#22d3ee',
    capBot: '#155e75',
    coreColor: '#67e8f9',
    trailColor: '34, 211, 238',
    ballHighlight: '#bae6fd',
  },
  {
    id: 'inferno',
    name: 'Volkanik Kızıl',
    description: 'Koyu obsidyen zırh ve erimiş altın-kızıl kenar çekirdeği.',
    cost: 120,
    paddleTop: '#fecaca',
    paddleMid: '#dc2626',
    paddleBot: '#450a0a',
    capTop: '#fb923c',
    capBot: '#9a3412',
    coreColor: '#fde047',
    trailColor: '251, 146, 60',
    ballHighlight: '#fed7aa',
  },
  {
    id: 'emerald',
    name: 'Zümrüt Titanyum',
    description: 'Uzay istasyonu titanyum gövdesi ve saf zümrüt reaktör.',
    cost: 180,
    paddleTop: '#d1fae5',
    paddleMid: '#10b981',
    paddleBot: '#064e3b',
    capTop: '#34d399',
    capBot: '#047857',
    coreColor: '#a7f3d0',
    trailColor: '52, 211, 153',
    ballHighlight: '#a7f3d0',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_spark',
    title: 'İlk Kıvılcım',
    description: 'Toplam 25 tuğla kır.',
    rewardCredits: 15,
  },
  {
    id: 'brick_crusher',
    title: 'Tuğla Kasırgası',
    description: 'Toplam 250 tuğla kır.',
    rewardCredits: 40,
  },
  {
    id: 'combo_5',
    title: 'Kombo Ustası',
    description: 'Raket değmeden arka arkaya 6 tuğla kır.',
    rewardCredits: 25,
  },
  {
    id: 'combo_12',
    title: 'Durdurulamaz',
    description: 'Raket değmeden arka arkaya 12 tuğla kır.',
    rewardCredits: 50,
  },
  {
    id: 'tnt_master',
    title: 'Zincirleme Patlama',
    description: 'Bir TNT tuğlasıyla çevredeki tuğlaları patlat.',
    rewardCredits: 20,
  },
  {
    id: 'capsule_hunter',
    title: 'Kapsül Avcısı',
    description: 'Toplam 15 güçlendirme kapsülü yakala.',
    rewardCredits: 30,
  },
  {
    id: 'score_1000',
    title: 'Binlik Efsane',
    description: 'Tek oyunda 1.000 puana ulaş.',
    rewardCredits: 45,
  },
  {
    id: 'galactic_champion',
    title: 'Galaktik Şampiyon',
    description: 'Hikaye modundaki 5 bölümü de tamamla.',
    rewardCredits: 100,
  },
];

export function generateEndlessLevel(waveNumber: number): LevelBlueprint {
  const rows = Math.min(9, 4 + Math.floor((waveNumber - 1) / 2));
  const palette = ['C', 'Y', 'E', 'A', 'R', 'P'];
  const grid: string[] = [];

  for (let r = 0; r < rows; r++) {
    let rowStr = '';
    const baseChar = palette[(r + waveNumber) % palette.length];
    for (let c = 0; c < 12; c++) {
      const sym = c < 6 ? c : 11 - c;
      const seed = (waveNumber * 17 + r * 31 + sym * 13) % 100;
      if (seed < 14 && r > 0) {
        rowStr += '.';
      } else if (seed > 91) {
        rowStr += 'X';
      } else if (seed > 80 && waveNumber >= 2) {
        rowStr += waveNumber >= 4 && r < 2 ? 'T' : 'S';
      } else {
        rowStr += baseChar;
      }
    }
    grid.push(rowStr);
  }

  return {
    id: waveNumber,
    name: `Sonsuz Dalga ${waveNumber}`,
    subtitle: `${rows} sıra prosedürel uzay dizilimi`,
    rows,
    ballSpeed: Math.min(620, 425 + (waveNumber - 1) * 18),
    powerUpChance: 0.28,
    grid,
  };
}

export function generateVersusLevel(roundNumber: number): LevelBlueprint {
  const rows = Math.min(7, 4 + ((roundNumber - 1) % 3));
  const grids: string[][] = [
    [
      'SS.CCCCCC.SS',
      'AA.RRXXRR.AA',
      'EE.YYTTYY.EE',
      'SS.PPPPPP.SS',
    ],
    [
      'CC.SSSSSS.CC',
      'YY.AAXXAA.YY',
      'RR.TT..TT.RR',
      'EE.AAXXAA.EE',
      'CC.SSSSSS.CC',
    ],
    [
      'PP.RRRRRR.PP',
      'S.AAXAAXAA.S',
      'C.YYTTTTYY.C',
      'E.SSXXXXSS.E',
      'S.AAXAAXAA.S',
      'PP.CCCCCC.PP',
    ],
  ];
  const grid = grids[(roundNumber - 1) % grids.length];
  return {
    id: roundNumber,
    name: `2P Arena · Tur ${roundNumber}`,
    subtitle: `${grid.length} sıra merkez kale düellosu`,
    rows: grid.length,
    ballSpeed: Math.min(540, 430 + (roundNumber - 1) * 20),
    powerUpChance: 0.24,
    grid,
  };
}
