import type {
  MindmapLayout,
  MindmapStructureConfig,
  MindmapTheme,
  MindmapThemeId,
} from '../types';

export interface MindmapThemePalette {
  id: MindmapThemeId;
  name: string;
  group: '简约' | '浅色' | '深色';
  isDark: boolean;
  bg: string;
  rootBg: string;
  rootBorder?: string;
  rootFg: string;
  l1Bg: string;
  l1Border: string;
  l1Fg: string;
  l2Bg: string; // tinted leaf pill for 清风/脉搏/远航/秘林/火山/梦湖!
  l2Border: string;
  leafFg: string;
  noteFg: string;
  line: string;
  selectedBorder: string;
  badgeBg: string;
  badgeFg: string;
  pureMinimal?: boolean; // 纯境 / 素页 bare typography on L1/L2
  // Swatch preview colors matching Mubu's exact 3-bar card preview
  cardBg: string;
  cardTitleFg: string;
  swatches: [string, string, string];
}

export const MINDMAP_THEMES: MindmapThemePalette[] = [
  // ===== 简约 (3) — exact Mubu DOM colors =====
  {
    id: 'chunjing',
    name: '纯境',
    group: '简约',
    isDark: false,
    bg: '#ffffff',
    rootBg: 'transparent',
    rootBorder: 'none',
    rootFg: '#1f1f23',
    l1Bg: 'transparent',
    l1Border: 'transparent',
    l1Fg: '#1f1f23',
    l2Bg: 'transparent',
    l2Border: 'transparent',
    leafFg: '#2c2c32',
    noteFg: '#8c8c96',
    line: '#414141',
    selectedBorder: '#1f1f23',
    badgeBg: '#3a3a40',
    badgeFg: '#ffffff',
    pureMinimal: true,
    cardBg: '#ffffff',
    cardTitleFg: '#414141',
    swatches: ['#d4d6dc', '#e2e4ea', '#eceef2'],
  },
  {
    id: 'mingxian',
    name: '明线',
    group: '简约',
    isDark: false,
    bg: '#ffffff',
    rootBg: '#ffffff',
    rootBorder: '1.5px solid #2c2c30',
    rootFg: '#1f1f23',
    l1Bg: '#ffffff',
    l1Border: '#b8bac2',
    l1Fg: '#1f1f23',
    l2Bg: 'transparent',
    l2Border: 'transparent',
    leafFg: '#2c2c32',
    noteFg: '#8c8c96',
    line: '#9fa2ac',
    selectedBorder: '#2c2c30',
    badgeBg: '#3a3a40',
    badgeFg: '#ffffff',
    cardBg: '#ffffff',
    cardTitleFg: '#414141',
    swatches: ['#ffffff', '#e6e7ec', '#eceef2'],
  },
  {
    id: 'suye',
    name: '素页',
    group: '简约',
    isDark: false,
    bg: '#ffffff',
    rootBg: '#3a3a3a',
    rootFg: '#ffffff',
    l1Bg: 'transparent',
    l1Border: 'transparent',
    l1Fg: '#1f1f23',
    l2Bg: 'transparent',
    l2Border: 'transparent',
    leafFg: '#2c2c32',
    noteFg: '#8c8c96',
    line: '#a6a8b0',
    selectedBorder: '#3a3a3a',
    badgeBg: '#3a3a3a',
    badgeFg: '#ffffff',
    pureMinimal: true,
    cardBg: '#ffffff',
    cardTitleFg: '#414141',
    swatches: ['#3a3a3a', '#c8cbd4', '#e4e6ec'],
  },

  // ===== 浅色 (6) — exact Mubu DOM colors & tinted L2 pills =====
  {
    id: 'mogao',
    name: '墨稿',
    group: '浅色',
    isDark: false,
    bg: '#ffffff',
    rootBg: '#363638',
    rootFg: '#ffffff',
    l1Bg: '#f0f0f2',
    l1Border: 'transparent',
    l1Fg: '#1f1f23',
    l2Bg: 'transparent',
    l2Border: 'transparent',
    leafFg: '#26262a',
    noteFg: '#868690',
    line: '#b4b6be',
    selectedBorder: '#363638',
    badgeBg: '#46464c',
    badgeFg: '#ffffff',
    cardBg: '#f7f8fa',
    cardTitleFg: '#414141',
    swatches: ['#414141', '#e3e4e8', '#eceef2'],
  },
  {
    id: 'yanpi',
    name: '雁皮',
    group: '浅色',
    isDark: false,
    bg: '#fbf9f5',
    rootBg: '#8c7c69',
    rootFg: '#ffffff',
    l1Bg: 'rgba(140, 124, 105, 0.16)',
    l1Border: 'transparent',
    l1Fg: '#524436',
    l2Bg: 'transparent',
    l2Border: 'transparent',
    leafFg: '#5a4c3e',
    noteFg: '#968a7e',
    line: '#c4b7a7',
    selectedBorder: '#8c7c69',
    badgeBg: '#8c7c69',
    badgeFg: '#ffffff',
    cardBg: '#f8f5f1',
    cardTitleFg: '#715c42',
    swatches: ['#8c7c69', '#dcd3c7', '#ebe4db'],
  },
  {
    id: 'bowu',
    name: '薄雾',
    group: '浅色',
    isDark: false,
    bg: '#f7f9fc',
    rootBg: '#677c9b',
    rootFg: '#ffffff',
    l1Bg: 'rgba(103, 124, 155, 0.16)',
    l1Border: 'transparent',
    l1Fg: '#32445e',
    l2Bg: 'transparent',
    l2Border: 'transparent',
    leafFg: '#3c4e66',
    noteFg: '#7c8ea3',
    line: '#aebccb',
    selectedBorder: '#677c9b',
    badgeBg: '#677c9b',
    badgeFg: '#ffffff',
    cardBg: '#f1f5fa',
    cardTitleFg: '#546988',
    swatches: ['#677c9b', '#cbd7e6', '#e0e8f2'],
  },
  {
    id: 'qingfeng',
    name: '清风',
    group: '浅色',
    isDark: false,
    bg: '#f8fcf7',
    rootBg: '#4ab446',
    rootFg: '#ffffff',
    l1Bg: 'rgba(74, 180, 70, 0.2)',
    l1Border: 'transparent',
    l1Fg: '#285a26',
    l2Bg: 'rgba(74, 180, 70, 0.09)',
    l2Border: 'transparent',
    leafFg: '#2c532a',
    noteFg: '#6c8d71',
    line: '#9bd898',
    selectedBorder: '#4ab446',
    badgeBg: '#4ab446',
    badgeFg: '#ffffff',
    cardBg: '#f2faf3',
    cardTitleFg: '#569152',
    swatches: ['#4ab446', '#b6e6bd', '#daf3de'],
  },
  {
    id: 'maibo',
    name: '脉搏',
    group: '浅色',
    isDark: false,
    bg: '#fefaf7',
    rootBg: '#e9844a',
    rootFg: '#ffffff',
    l1Bg: 'rgba(236, 94, 12, 0.17)',
    l1Border: 'transparent',
    l1Fg: '#7d3b15',
    l2Bg: 'rgba(236, 94, 12, 0.08)',
    l2Border: 'transparent',
    leafFg: '#6b381b',
    noteFg: '#9e7c69',
    line: '#efb492',
    selectedBorder: '#e9844a',
    badgeBg: '#e9844a',
    badgeFg: '#ffffff',
    cardBg: '#fdf6f2',
    cardTitleFg: '#db6d2e',
    swatches: ['#e9844a', '#f2c5aa', '#fae2d4'],
  },
  {
    id: 'yuanhang',
    name: '远航',
    group: '浅色',
    isDark: false,
    bg: '#f6fafe',
    rootBg: '#2596f2',
    rootFg: '#ffffff',
    l1Bg: 'rgba(37, 150, 242, 0.17)',
    l1Border: 'transparent',
    l1Fg: '#134e82',
    l2Bg: 'rgba(37, 150, 242, 0.08)',
    l2Border: 'transparent',
    leafFg: '#1d4970',
    noteFg: '#6c88a8',
    line: '#8cc7f7',
    selectedBorder: '#2596f2',
    badgeBg: '#2596f2',
    badgeFg: '#ffffff',
    cardBg: '#f0f7fe',
    cardTitleFg: '#1784db',
    swatches: ['#2596f2', '#a9d3fa', '#d8ecfe'],
  },

  // ===== 深色 (6) — exact Mubu DOM colors & tinted L2 pills =====
  {
    id: 'jiaodian',
    name: '焦点',
    group: '深色',
    isDark: true,
    bg: '#18181b',
    rootBg: '#d1d1d1',
    rootFg: '#18181b',
    l1Bg: 'rgba(209, 209, 209, 0.18)',
    l1Border: 'transparent',
    l1Fg: '#ededf2',
    l2Bg: 'transparent',
    l2Border: 'transparent',
    leafFg: '#d6d6de',
    noteFg: '#888894',
    line: '#585862',
    selectedBorder: '#d1d1d1',
    badgeBg: '#b8b8c0',
    badgeFg: '#18181b',
    cardBg: '#1a1a1d',
    cardTitleFg: '#d1d1d1',
    swatches: ['#d1d1d1', '#45454d', '#2e2e34'],
  },
  {
    id: 'shenqian',
    name: '深潜',
    group: '深色',
    isDark: true,
    bg: '#0f1422',
    rootBg: '#8495c4',
    rootFg: '#0e1320',
    l1Bg: 'rgba(132, 149, 196, 0.2)',
    l1Border: 'transparent',
    l1Fg: '#dbe4f7',
    l2Bg: 'transparent',
    l2Border: 'transparent',
    leafFg: '#c2cfe8',
    noteFg: '#7c8eb3',
    line: '#52638c',
    selectedBorder: '#8495c4',
    badgeBg: '#8495c4',
    badgeFg: '#0e1320',
    cardBg: '#111829',
    cardTitleFg: '#97a3c4',
    swatches: ['#8495c4', '#314266', '#212d47'],
  },
  {
    id: 'yetu',
    name: '夜图',
    group: '深色',
    isDark: true,
    bg: '#16111e',
    rootBg: '#9f83be',
    rootFg: '#16111e',
    l1Bg: 'rgba(159, 131, 190, 0.22)',
    l1Border: 'transparent',
    l1Fg: '#e8dcf5',
    l2Bg: 'transparent',
    l2Border: 'transparent',
    leafFg: '#cfc0e0',
    noteFg: '#8c7aa6',
    line: '#655180',
    selectedBorder: '#9f83be',
    badgeBg: '#9f83be',
    badgeFg: '#16111e',
    cardBg: '#1b1424',
    cardTitleFg: '#b4a3c6',
    swatches: ['#9f83be', '#4a3863', '#2e223d'],
  },
  {
    id: 'milin',
    name: '秘林',
    group: '深色',
    isDark: true,
    bg: '#121810',
    rootBg: '#677720',
    rootFg: '#f2f7dc',
    l1Bg: 'rgba(103, 119, 32, 0.28)',
    l1Border: 'transparent',
    l1Fg: '#dce6c8',
    l2Bg: 'rgba(103, 119, 32, 0.13)',
    l2Border: 'transparent',
    leafFg: '#c6d4b2',
    noteFg: '#7e916f',
    line: '#526128',
    selectedBorder: '#8ca12f',
    badgeBg: '#7a8c28',
    badgeFg: '#f2f7dc',
    cardBg: '#141c14',
    cardTitleFg: '#97a182',
    swatches: ['#677720', '#3b4a2b', '#26301d'],
  },
  {
    id: 'huoshan',
    name: '火山',
    group: '深色',
    isDark: true,
    bg: '#1a120f',
    rootBg: '#985130',
    rootFg: '#fff2eb',
    l1Bg: 'rgba(152, 81, 48, 0.28)',
    l1Border: 'transparent',
    l1Fg: '#f2d9cc',
    l2Bg: 'rgba(152, 81, 48, 0.13)',
    l2Border: 'transparent',
    leafFg: '#dec0b2',
    noteFg: '#997b6d',
    line: '#73442e',
    selectedBorder: '#bd6942',
    badgeBg: '#985130',
    badgeFg: '#fff2eb',
    cardBg: '#1f1512',
    cardTitleFg: '#be9d8e',
    swatches: ['#985130', '#543528', '#332018'],
  },
  {
    id: 'menghu',
    name: '梦湖',
    group: '深色',
    isDark: true,
    bg: '#0e1a1b',
    rootBg: '#297e7b',
    rootFg: '#ecfffe',
    l1Bg: 'rgba(41, 126, 123, 0.28)',
    l1Border: 'transparent',
    l1Fg: '#d0eeec',
    l2Bg: 'rgba(41, 126, 123, 0.13)',
    l2Border: 'transparent',
    leafFg: '#b3dad8',
    noteFg: '#6f9694',
    line: '#2e6866',
    selectedBorder: '#3aa39f',
    badgeBg: '#297e7b',
    badgeFg: '#ecfffe',
    cardBg: '#132022',
    cardTitleFg: '#72a7a5',
    swatches: ['#297e7b', '#234a48', '#193030'],
  },
];

export const CUSTOM_BG_PRESETS = [
  { label: '跟随主题', value: '' },
  { label: '纯白', value: '#ffffff' },
  { label: '浅灰纸', value: '#f5f6f8' },
  { label: '暖米纸', value: '#faf7f0' },
  { label: '薄荷青', value: '#f2faf5' },
  { label: '晴空蓝', value: '#f2f7fd' },
  { label: '暗夜黑', value: '#161618' },
  { label: '深海蓝', value: '#0f1624' },
];

export const DEFAULT_MINDMAP_STRUCTURE: MindmapStructureConfig = {
  family: 'mindmap',
  nodeShape: 'rounded',
  lineStyle: 'round',
};

export function resolveMindmapTheme(raw?: MindmapTheme): MindmapThemePalette {
  const legacyMap: Record<string, MindmapThemeId> = {
    classic: 'mogao',
    indigo: 'yuanhang',
    mint: 'qingfeng',
    amber: 'maibo',
    midnight: 'jiaodian',
  };
  const id = (raw && legacyMap[raw]) || (raw as MindmapThemeId) || 'mogao';
  return MINDMAP_THEMES.find((t) => t.id === id) || MINDMAP_THEMES.find((t) => t.id === 'mogao')!;
}

export function resolveMindmapStructure(
  cfg?: MindmapStructureConfig,
  legacyLayout?: MindmapLayout
): MindmapStructureConfig {
  if (cfg && cfg.family) return cfg;
  if (legacyLayout === 'right') return { family: 'logic_right', nodeShape: 'rounded', lineStyle: 'round' };
  if (legacyLayout === 'org') return { family: 'org_down', nodeShape: 'rounded', lineStyle: 'poly' };
  if (legacyLayout === 'tree') return { family: 'tree_right', nodeShape: 'rounded', lineStyle: 'round' };
  return DEFAULT_MINDMAP_STRUCTURE;
}

export interface StructureGroupDef {
  title: string;
  items: Array<MindmapStructureConfig & { key: string; label: string }>;
}

const makeSix = (
  family: MindmapStructureConfig['family'],
  labelPrefix: string
): Array<MindmapStructureConfig & { key: string; label: string }> => [
  { key: `${family}_rect_poly`, family, nodeShape: 'rect', lineStyle: 'poly', label: `${labelPrefix} · 矩形折线` },
  { key: `${family}_rect_round`, family, nodeShape: 'rect', lineStyle: 'round', label: `${labelPrefix} · 矩形圆弯` },
  { key: `${family}_rect_curve`, family, nodeShape: 'rect', lineStyle: 'curve', label: `${labelPrefix} · 矩形弧线` },
  { key: `${family}_rounded_poly`, family, nodeShape: 'rounded', lineStyle: 'poly', label: `${labelPrefix} · 胶囊折线` },
  { key: `${family}_rounded_round`, family, nodeShape: 'rounded', lineStyle: 'round', label: `${labelPrefix} · 胶囊圆弯` },
  { key: `${family}_rounded_curve`, family, nodeShape: 'rounded', lineStyle: 'curve', label: `${labelPrefix} · 胶囊弧线` },
];

export const STRUCTURE_GROUPS: StructureGroupDef[] = [
  {
    title: '思维导图',
    items: makeSix('mindmap', '思维导图'),
  },
  {
    title: '逻辑图',
    items: [
      ...makeSix('logic_right', '向右逻辑图'),
      ...makeSix('logic_left', '向左逻辑图'),
    ],
  },
  {
    title: '组织结构图',
    items: [
      ...makeSix('org_down', '向下组织图'),
      ...makeSix('org_up', '向上组织图'),
    ],
  },
  {
    title: '时间轴',
    items: makeSix('timeline', '横向时间轴'),
  },
  {
    title: '树形图',
    items: [
      ...makeSix('tree_right', '向右树形图'),
      ...makeSix('tree_left', '向左树形图'),
    ],
  },
];

export function sameStructure(a: MindmapStructureConfig, b: MindmapStructureConfig): boolean {
  return a.family === b.family && a.nodeShape === b.nodeShape && a.lineStyle === b.lineStyle;
}
