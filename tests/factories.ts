import type { AppState, DocItem, OutlineNode } from '../src/types';

export function makeNode(id: string, html = id, children: OutlineNode[] = []): OutlineNode {
  return { id, html, children };
}

export function makeDoc(
  id: string,
  title: string,
  overrides: Partial<DocItem> = {}
): DocItem {
  return {
    id,
    title,
    folderId: null,
    createdAt: 1000,
    updatedAt: 2000,
    nodes: [makeNode(`${id}_n1`, title)],
    attachments: [],
    snapshots: [],
    ...overrides,
  };
}

export function makeState(overrides: Partial<AppState> = {}): AppState {
  return {
    docs: [],
    folders: [],
    customTemplates: [],
    activeDocId: 'doc1',
    sidebarFilter: 'all',
    viewMode: 'outline',
    sidebarOpen: true,
    display: {
      theme: 'system',
      fontFamily: 'system',
      fontSize: 'md',
      relaxedSpacing: false,
      noteDisplay: 'all',
      thumbnailMode: false,
      fluidWidth: false,
      paperMode: true,
    },
    features: {
      showToc: true,
      showHoverToolbar: true,
      showSlashMenu: true,
      markdownShortcuts: true,
    },
    tocPinned: false,
    ...overrides,
  };
}
