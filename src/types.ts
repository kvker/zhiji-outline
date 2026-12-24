export interface OutlineImage {
  id: string;
  src: string;
  name: string;
  width?: number;
  naturalWidth?: number;
  naturalHeight?: number;
}

export interface OutlineTable {
  rows: string[][];
}

export interface DocAttachment {
  id: string;
  name: string;
  content: string;
  size: number;
  updatedAt: number;
  mimeType: string;
}

export interface OutlineNode {
  id: string;
  html: string;
  note?: string;
  heading?: 0 | 1 | 2 | 3;
  collapsed?: boolean;
  checked?: boolean | null;
  icon?: string;
  images?: OutlineImage[];
  table?: OutlineTable | null;
  updatedAt?: number;
  children: OutlineNode[];
}

export interface DocSnapshot {
  id: string;
  createdAt: number;
  label: string;
  title: string;
  nodes: OutlineNode[];
}

export type MindmapStructureFamily =
  | 'mindmap'
  | 'logic_right'
  | 'logic_left'
  | 'org_down'
  | 'org_up'
  | 'timeline'
  | 'tree_right'
  | 'tree_left';

export type MindmapNodeShape = 'rounded' | 'rect';
export type MindmapLineStyle = 'poly' | 'round' | 'curve';

export interface MindmapStructureConfig {
  family: MindmapStructureFamily;
  nodeShape: MindmapNodeShape;
  lineStyle: MindmapLineStyle;
}

export type MindmapThemeId =
  | 'chunjing'
  | 'mingxian'
  | 'suye'
  | 'mogao'
  | 'yanpi'
  | 'bowu'
  | 'qingfeng'
  | 'maibo'
  | 'yuanhang'
  | 'jiaodian'
  | 'shenqian'
  | 'yetu'
  | 'milin'
  | 'huoshan'
  | 'menghu';

export interface MindmapConnection {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
}

export interface MindmapSummary {
  id: string;
  targetNodeId: string; // Summarizes this node (or its children when it's a parent)
  text: string;
}

export interface FormatBrush {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  color: string | null;
  highlight: string | null;
  heading: 0 | 1 | 2 | 3;
  continuous: boolean;
}

// Legacy aliases kept for backwards-compatible saved IndexedDB hydration
export type MindmapLayout = 'balanced' | 'right' | 'org' | 'tree';
export type MindmapTheme = MindmapThemeId | 'classic' | 'indigo' | 'mint' | 'amber' | 'midnight';

export interface DocItem {
  id: string;
  title: string;
  folderId: string | null;
  trashed?: boolean;
  createdAt: number;
  updatedAt: number;
  nodes: OutlineNode[];
  attachments: DocAttachment[];
  snapshots: DocSnapshot[];
  mindmapStructure?: MindmapStructureConfig;
  mindmapTheme?: MindmapTheme;
  mindmapBg?: string;
  mindmapLayout?: MindmapLayout; // legacy fallback
  connections?: MindmapConnection[];
  summaries?: MindmapSummary[];
}

export interface FolderItem {
  id: string;
  name: string;
  parentId?: string | null;
  collapsed?: boolean;
}

export type TemplateCategory =
  | '推荐模板'
  | '思路梳理'
  | '学习笔记'
  | '计划待办'
  | '读书写作'
  | '备考专区'
  | '工作必备'
  | '生活日常';

export interface TemplateItem {
  id: string;
  title: string;
  categories: TemplateCategory[];
  badge?: string;
  isCustom?: boolean;
  createdAt?: number;
  nodes: OutlineNode[];
}

export interface DisplaySettings {
  theme: 'system' | 'light' | 'dark';
  fontFamily: 'system' | 'serif' | 'mono';
  fontSize: 'sm' | 'md' | 'lg' | 'xl';
  relaxedSpacing: boolean;
  noteDisplay: 'all' | 'first-line' | 'hidden';
  thumbnailMode: boolean;
  fluidWidth: boolean;
  paperMode: boolean;
}

export interface FeatureSwitches {
  showToc: boolean;
  showHoverToolbar: boolean;
  showSlashMenu: boolean;
  markdownShortcuts: boolean;
}

export type SidebarFilter = 'all' | 'trash';

export interface AppState {
  docs: DocItem[];
  folders: FolderItem[];
  customTemplates: TemplateItem[];
  activeDocId: string;
  sidebarFilter: SidebarFilter;
  allDocsLabel?: string;
  deletedDocIds?: string[];
  viewMode: 'outline' | 'mindmap';
  sidebarOpen: boolean;
  display: DisplaySettings;
  features: FeatureSwitches;
  tocPinned: boolean;
  defaultMindmapStructure?: MindmapStructureConfig;
  defaultMindmapTheme?: MindmapThemeId;
  historyStructures?: MindmapStructureConfig[];
  historyThemes?: MindmapThemeId[];
}

export interface DragTarget {
  targetId: string;
  position: 'before' | 'after' | 'child';
  depth: number;
  lineTop: number;
  lineLeft: number;
  lineWidth: number;
}


export type MutateActiveDoc = (
  updater: (doc: DocItem) => DocItem,
  recordUndo?: boolean,
  bumpEpoch?: boolean
) => void;

export type RequestFocus = (nodeId: string, field?: 'text' | 'note', offset?: number) => void;

export interface FloatToolbarState {
  nodeId: string;
  top: number;
  left: number;
  formats: {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strike: boolean;
    code: boolean;
    cloze: boolean;
    highlight: string | null;
    color: string | null;
    link: string | null;
  };
  heading: 0 | 1 | 2 | 3;
  hasTodo: boolean;
  hasTable: boolean;
}
