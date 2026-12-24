import type { AppState, DocItem, OutlineNode, TemplateItem } from '../../types';
import { DEFAULT_MINDMAP_STRUCTURE } from '../../data/mindmapPresets';
import { cloneSubtree, createNode, uid } from '../../utils/tree';

export interface NewDocOptions {
  folderId?: string | null;
  title?: string;
  nodes?: OutlineNode[];
  state?: Pick<AppState, 'defaultMindmapStructure' | 'defaultMindmapTheme'>;
}

/** Build a fresh document with the app-wide defaults applied. */
export function createDocument(options: NewDocOptions = {}): DocItem {
  const now = Date.now();
  const title = options.title ?? '无标题文档';
  return {
    id: uid('doc'),
    title,
    folderId: options.folderId ?? null,
    createdAt: now,
    updatedAt: now,
    nodes: options.nodes && options.nodes.length > 0 ? options.nodes : [createNode({ html: '' })],
    attachments: [],
    snapshots: [],
    mindmapStructure: options.state?.defaultMindmapStructure || DEFAULT_MINDMAP_STRUCTURE,
    mindmapTheme: options.state?.defaultMindmapTheme || 'mogao',
    connections: [],
    summaries: [],
  };
}

/** Build a document that imports nodes from a Markdown / OPML / TXT file. */
export function createImportedDocument(
  title: string,
  nodes: OutlineNode[],
  folderId: string | null = null
): DocItem {
  const now = Date.now();
  return {
    id: uid('doc'),
    title,
    folderId,
    createdAt: now,
    updatedAt: now,
    nodes,
    attachments: [],
    snapshots: [],
    mindmapLayout: 'balanced',
    mindmapTheme: 'classic',
  };
}

/** Build a document from a template. */
export function createDocumentFromTemplate(templ: TemplateItem, folderId: string | null = null): DocItem {
  return createImportedDocument(
    templ.title,
    templ.nodes.map((n) => cloneSubtree(n, true)),
    folderId
  );
}

/** Deep-clone a document for "duplicate document". */
export function duplicateDocument(src: DocItem): DocItem {
  const now = Date.now();
  return {
    ...src,
    id: uid('doc'),
    title: `${src.title} 副本`,
    createdAt: now,
    updatedAt: now,
    nodes: src.nodes.map((n) => cloneSubtree(n, true)),
    attachments: src.attachments.map((a) => ({ ...a, id: uid('att') })),
    snapshots: [],
  };
}

/** Build a custom template snapshot from the active document. */
export function createTemplateFromDocument(doc: DocItem): TemplateItem {
  return {
    id: uid('tpl'),
    title: doc.title || '自定义模板',
    categories: ['推荐模板'],
    isCustom: true,
    createdAt: Date.now(),
    nodes: doc.nodes.map((n) => cloneSubtree(n, true)),
  };
}
