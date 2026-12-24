import { useCallback, useRef } from 'react';
import type {Dispatch, SetStateAction} from 'react';
import type { AppState, DocAttachment, DocItem, OutlineImage } from '../../types';
import { updateNode } from '../../utils/tree';
import { markdownToNodes, opmlToNodes, plainTextToNodes } from '../../utils/exportImport';
import {
  detectImportFormat,
  isMarkdownFile,
  makeMarkdownAttachment,
  makeOutlineImage,
  stripImportExtension,
  type ImportedFormat,
} from './attachments';
import { addDocument } from './stateOps';
import { createImportedDocument } from './documents';
import type { MutateActiveDoc } from '../outline/useOutlineActions';

export interface AttachmentActionsParams {
  activeDoc: DocItem;
  mutateActiveDoc: MutateActiveDoc;
  setState: Dispatch<SetStateAction<AppState>>;
  setActiveAttachmentId: Dispatch<SetStateAction<string | null>>;
  resetDocView: () => void;
  setRenderEpoch: Dispatch<SetStateAction<number>>;
  showToast: (msg: string) => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

function readImageDimensions(dataUrl: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve({ w: im.naturalWidth, h: im.naturalHeight });
    im.onerror = () => resolve({ w: 0, h: 0 });
    im.src = dataUrl;
  });
}

/** File inputs + async attachment/image/import flows for the active document. */
export function useAttachmentActions({
  activeDoc,
  mutateActiveDoc,
  setState,
  setActiveAttachmentId,
  resetDocView,
  setRenderEpoch,
  showToast,
}: AttachmentActionsParams) {
  const mdUploadInputRef = useRef<HTMLInputElement>(null);
  const imgUploadInputRef = useRef<HTMLInputElement>(null);
  const importDocInputRef = useRef<HTMLInputElement>(null);
  const importConfigRef = useRef<{ format: ImportedFormat; folderId: string | null }>({
    format: 'md',
    folderId: null,
  });
  const imgTargetNodeRef = useRef<string | null>(null);

  const triggerUploadMd = useCallback(() => mdUploadInputRef.current?.click(), []);

  const onTriggerImagePicker = useCallback((nodeId: string) => {
    imgTargetNodeRef.current = nodeId;
    imgUploadInputRef.current?.click();
  }, []);

  const handleMdFileUpload = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const validFiles: File[] = [];
      const rejected: string[] = [];
      for (const f of Array.from(files)) {
        if (isMarkdownFile(f)) validFiles.push(f);
        else rejected.push(f.name);
      }
      if (rejected.length > 0) {
        showToast(`仅支持上传 .md / .markdown 文件在右侧预览（已忽略：${rejected.join('、')}）`);
      }
      if (validFiles.length === 0) return;

      const created: DocAttachment[] = [];
      for (const f of validFiles) {
        created.push(makeMarkdownAttachment(f, await f.text()));
      }
      mutateActiveDoc((d) => ({ ...d, attachments: [...d.attachments, ...created] }));
      setState((s) => ({ ...s, viewMode: 'outline' }));
      setActiveAttachmentId(created[created.length - 1].id);
      showToast(`已上传并打开 ${created[created.length - 1].name}`);
    },
    [mutateActiveDoc, setActiveAttachmentId, setState, showToast]
  );

  const handleAddImagesToNode = useCallback(
    async (nodeId: string, files: File[]) => {
      const images: OutlineImage[] = [];
      for (const f of files) {
        if (!f.type.startsWith('image/')) continue;
        const dataUrl = await readFileAsDataUrl(f);
        const dims = await readImageDimensions(dataUrl);
        images.push(makeOutlineImage(dataUrl, f.name, dims.w, dims.h));
      }
      if (images.length === 0) return;
      mutateActiveDoc(
        (d) => ({
          ...d,
          nodes: updateNode(d.nodes, nodeId, (n) => ({
            ...n,
            images: [...(n.images || []), ...images],
            updatedAt: Date.now(),
          })),
        }),
        true
      );
      showToast(`已添加 ${images.length} 张图片`);
    },
    [mutateActiveDoc, showToast]
  );

  const openImportFile = useCallback((format: ImportedFormat, folderId: string | null) => {
    importConfigRef.current = { format, folderId };
    if (importDocInputRef.current) {
      importDocInputRef.current.accept =
        format === 'md' ? '.md,.markdown' : format === 'opml' ? '.opml,.xml' : '.txt';
      importDocInputRef.current.click();
    }
  }, []);

  const handleImportFile = useCallback(
    async (file: File) => {
      const text = await file.text();
      const { format, folderId } = importConfigRef.current;
      const effective = detectImportFormat(format, file.name);
      const parsed =
        effective === 'opml'
          ? opmlToNodes(text)
          : effective === 'txt'
            ? plainTextToNodes(text, stripImportExtension(file.name))
            : markdownToNodes(text);
      const fresh = createImportedDocument(
        parsed.title || stripImportExtension(file.name),
        parsed.nodes,
        folderId
      );
      resetDocView();
      setState((s) => ({
        ...addDocument(s, fresh),
        folders: folderId
          ? s.folders.map((f) => (f.id === folderId ? { ...f, collapsed: false } : f))
          : s.folders,
        sidebarFilter: 'all',
        viewMode: 'outline',
      }));
      setRenderEpoch((ep) => ep + 1);
      showToast(`已导入「${fresh.title}」`);
    },
    [resetDocView, setRenderEpoch, setState, showToast]
  );

  const onImportMarkdownAsDoc = useCallback(
    (filename: string, content: string) => {
      const parsed = markdownToNodes(content);
      const fresh = createImportedDocument(parsed.title || stripImportExtension(filename), parsed.nodes, null);
      resetDocView();
      setState((s) => ({ ...addDocument(s, fresh), sidebarFilter: 'all', viewMode: 'outline' }));
      setRenderEpoch((e) => e + 1);
      showToast(`已导入「${fresh.title}」`);
    },
    [resetDocView, setRenderEpoch, setState, showToast]
  );

  const onUpdateAttachmentContent = useCallback(
    (attId: string, content: string) =>
      mutateActiveDoc((d) => ({
        ...d,
        attachments: d.attachments.map((a) =>
          a.id === attId ? { ...a, content, size: new Blob([content]).size, updatedAt: Date.now() } : a
        ),
      })),
    [mutateActiveDoc]
  );

  const onDeleteAttachment = useCallback(
    (attId: string) => {
      const remaining = activeDoc.attachments.filter((a) => a.id !== attId);
      mutateActiveDoc((d) => ({ ...d, attachments: remaining }));
      setActiveAttachmentId(remaining[0]?.id || null);
      showToast('已移除 Markdown 附件');
    },
    [activeDoc.attachments, mutateActiveDoc, setActiveAttachmentId, showToast]
  );

  return {
    mdUploadInputRef,
    imgUploadInputRef,
    importDocInputRef,
    importConfigRef,
    imgTargetNodeRef,
    triggerUploadMd,
    onTriggerImagePicker,
    handleMdFileUpload,
    handleAddImagesToNode,
    openImportFile,
    handleImportFile,
    onImportMarkdownAsDoc,
    onUpdateAttachmentContent,
    onDeleteAttachment,
  };
}
