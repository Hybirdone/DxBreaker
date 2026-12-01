import { BrickColorKey, BrickKind, LevelBlueprint } from './types';

/**
 * Legend for 12-column level grids:
 * '.' = Empty space
 * 'R' = Ruby standard brick (1 hit, +10)
 * 'A' = Amber standard brick (1 hit, +10)
 * 'E' = Emerald standard brick (1 hit, +10)
 * 'C' = Cobalt standard brick (1 hit, +10)
 * 'Y' = Cyan standard brick (1 hit, +10)
 * 'P' = Amethyst standard brick (1 hit, +10)
 * 'S' = Armored Steel brick (2 hits, +10 on break)
 * 'T' = Armored Titanium brick (3 hits, +10 on break)
 * 'X' = Explosive TNT brick (1 hit, chains adjacent bricks, +10 per brick)
 */

export const CHAR_TO_BRICK: Record<
  string,
  { kind: BrickKind; colorKey: BrickColorKey; hp: number }
> = {
  R: { kind: 'standard', colorKey: 'ruby', hp: 1 },
  A: { kind: 'standard', colorKey: 'amber', hp: 1 },
  E: { kind: 'standard', colorKey: 'emerald', hp: 1 },
  C: { kind: 'standard', colorKey: 'cobalt', hp: 1 },
  Y: { kind: 'standard', colorKey: 'cyan', hp: 1 },
  P: { kind: 'standard', colorKey: 'amethyst', hp: 1 },
  S: { kind: 'armored2', colorKey: 'steel', hp: 2 },
  T: { kind: 'armored3', colorKey: 'titanium', hp: 3 },
  X: { kind: 'tnt', colorKey: 'tnt', hp: 1 },
};

export const LEVELS: LevelBlueprint[] = [
  {
    id: 1,
    name: 'Yörünge Kapısı',
    subtitle: '4 sıra klasik metalik dizilim',
    rows: 4,
    ballSpeed: 420,
    powerUpChance: 0.24,
    grid: [
      'CCCCCCCCCCCC',
      'YYYYYYYYYYYY',
      'EEEEEEEEEEEE',
      'AA.SSSSSS.AA',
    ],
  },
  {
    id: 2,
    name: 'Kızıl Kalkan',
    subtitle: '5 sıra zırhlı ve patlayıcı hat',
    rows: 5,
    ballSpeed: 445,
    powerUpChance: 0.26,
    grid: [
      '.RRRRRRRRRR.',
      'AA.X.AA.X.AA',
      'CCCCCCCCCCCC',
      'SS.YYYYYY.SS',
      '.EEEEEEEEEE.',
    ],
  },
  {
    id: 3,
    name: 'İkiz Çekirdek',
    subtitle: '6 sıra titanyum çekirdek ve koridorlar',
    rows: 6,
    ballSpeed: 470,
    powerUpChance: 0.27,
    grid: [
      'PPPP....PPPP',
      'PCXP....PXCP',
      'CCSS....SSCC',
      'YY.TTTTTT.YY',
      'EE.AAXXAA.EE',
      'SS..CCCC..SS',
    ],
  },
  {
    id: 4,
    name: 'Patlayıcı Matris',
    subtitle: '7 sıra çapraz zincirleme reaksiyon',
    rows: 7,
    ballSpeed: 495,
    powerUpChance: 0.28,
    grid: [
      'T.R.A.E.C.T.',
      'RRRR.XX.RRRR',
      'AA.SSYYSS.AA',
      'EE.SXTTXS.EE',
      'CC.SSYYSS.CC',
      'PPPP.XX.PPPP',
      'S.Y.E..E.Y.S',
    ],
  },
  {
    id: 5,
    name: 'Galaktik Kale',
    subtitle: '8 sıra büyük final kalesi',
    rows: 8,
    ballSpeed: 525,
    powerUpChance: 0.3,
    grid: [
      'TT.PPPPPP.TT',
      'T.RRRRRRRR.T',
      'S.AAXAAXAA.S',
      'C.EEEEEEEE.C',
      'Y.SSXTTXSS.Y',
      'P.CCCCCCCC.P',
      'A.YYXAAXYY.A',
      'SS..SSSS..SS',
    ],
  },
];
