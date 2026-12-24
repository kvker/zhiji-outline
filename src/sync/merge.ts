import type { AppState, DocItem, FolderItem, TemplateItem } from '../types';
import { quickHash, stableSerialize } from './hash';

function docBodyForCompare(doc: DocItem): string {
  const { title: _title, trashed: _trashed, updatedAt: _updatedAt, ...rest } = doc;
  return stableSerialize(rest);
}

export function mergeStates(local: AppState, remote: AppState): AppState {
  const deleted = new Set<string>([...(local.deletedDocIds || []), ...(remote.deletedDocIds || [])]);

  const byId = new Map<string, Map<string, DocItem[]>>();
  const idOrder: string[] = [];
  for (const src of [local.docs, remote.docs]) {
    for (const doc of src || []) {
      if (deleted.has(doc.id)) continue;
      // 已移除的「今日速记」旧数据不再合并回来
      if ((doc as { isDaily?: boolean }).isDaily || doc.id.startsWith('daily_')) continue;
      const sig = quickHash(docBodyForCompare(doc));
      let sigMap = byId.get(doc.id);
      if (!sigMap) {
        sigMap = new Map();
        byId.set(doc.id, sigMap);
        idOrder.push(doc.id);
      }
      const variants = sigMap.get(sig) || [];
      variants.push(doc);
      sigMap.set(sig, variants);
    }
  }

  const usedIds = new Set<string>(byId.keys());
  const mergedDocs: DocItem[] = [];
  for (const origId of idOrder) {
    const sigMap = byId.get(origId)!;
    const clusters = Array.from(sigMap.entries()).map(([sig, variants]) => {
      const sorted = variants
        .slice()
        .sort(
          (a, b) =>
            (b.updatedAt || 0) - (a.updatedAt || 0) ||
            (a.title || '').localeCompare(b.title || '') ||
            a.id.localeCompare(b.id)
        );
      const base = sorted[0];
      return {
        sig,
        latest: Math.max(...variants.map((v) => v.updatedAt || 0)),
        doc: {
          ...base,
          updatedAt: Math.max(...variants.map((v) => v.updatedAt || 0)),
        },
      };
    });
    clusters.sort((a, b) => b.latest - a.latest || a.sig.localeCompare(b.sig));
    clusters.forEach((cluster, idx) => {
      let id = origId;
      if (idx > 0) {
        const stem = `${origId}--${cluster.sig.slice(0, 8)}`;
        let candidate = stem;
        let n = 2;
        while (usedIds.has(candidate)) candidate = `${stem}-${n++}`;
        usedIds.add(candidate);
        id = candidate;
      }
      mergedDocs.push({ ...cluster.doc, id });
    });
  }

  // 同名文档（未在回收站）：按创建时间先后，后来的加 --2 / --3 后缀
  const usedTitles = new Set<string>();
  const titleOrder = mergedDocs
    .filter((d) => !d.trashed && (d.title || '').trim())
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || a.id.localeCompare(b.id));
  for (const doc of titleOrder) {
    const baseTitle = doc.title;
    let candidate = baseTitle;
    let n = 2;
    while (usedTitles.has(candidate)) candidate = `${baseTitle}--${n++}`;
    if (candidate !== doc.title) doc.title = candidate;
    usedTitles.add(candidate);
  }

  // 文件夹并集；同 id 不同名字时按序列化结果确定性取一个
  const folderMap = new Map<string, FolderItem>();
  for (const src of [local.folders, remote.folders]) {
    for (const folder of src || []) {
      const existing = folderMap.get(folder.id);
      if (!existing) {
        folderMap.set(folder.id, { ...folder });
      } else if (stableSerialize(existing) !== stableSerialize(folder)) {
        if (stableSerialize(folder) < stableSerialize(existing)) {
          folderMap.set(folder.id, { ...folder });
        }
      }
    }
  }

  // 模板并集（同 id 不同内容取确定性一个）
  const templateMap = new Map<string, TemplateItem>();
  for (const src of [local.customTemplates, remote.customTemplates]) {
    for (const tpl of src || []) {
      const existing = templateMap.get(tpl.id);
      if (!existing) {
        templateMap.set(tpl.id, { ...tpl });
      } else if (stableSerialize(existing) !== stableSerialize(tpl)) {
        if (stableSerialize(tpl) < stableSerialize(existing)) {
          templateMap.set(tpl.id, { ...tpl });
        }
      }
    }
  }

  const activeDocId = mergedDocs.some((d) => d.id === local.activeDocId && !d.trashed)
    ? local.activeDocId
    : mergedDocs.find((d) => !d.trashed)?.id || local.activeDocId;

  return {
    ...local,
    docs: mergedDocs,
    folders: Array.from(folderMap.values()),
    customTemplates: Array.from(templateMap.values()),
    deletedDocIds: Array.from(deleted).sort(),
    activeDocId,
  };
}
