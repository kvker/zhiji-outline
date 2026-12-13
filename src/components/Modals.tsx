import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  FileText,
  History,
  RotateCcw,
  Save,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type { DocItem, DocSnapshot, OutlineNode } from '../types';
import {
  docToStandaloneHtml,
  nodesToMarkdown,
  nodesToOpml,
  nodesToPlainText,
  triggerDownload,
} from '../utils/exportImport';
import { stripHtml } from '../utils/tree';

/* ---------- 1. 使用教程 Modal (Screenshot 8) ---------- */
export const TutorialModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
    <div className="modal-card wide" data-testid="tutorial-modal">
      <div className="modal-header">
        <span>使用教程</span>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
          <X size={18} />
        </button>
      </div>
      <div className="modal-body" style={{ lineHeight: 1.75, fontSize: 14 }}>
        <p style={{ marginTop: 0, color: 'var(--text-secondary)' }}>
          欢迎使用枝记，以下是快速上手指南，帮助你高效地记录大纲、预览 Markdown 附件并一键切换思维导图。
        </p>

        <h3 style={{ fontSize: 15.5, margin: '18px 0 10px', color: 'var(--text-strong)' }}>• 基本用法</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 18, alignItems: 'center', marginBottom: 16 }}>
          <div style={{ padding: 14, borderRadius: 8, border: '1px solid var(--border-light)', background: 'var(--bg-canvas)', fontSize: 12.5, lineHeight: 1.8 }}>
            <div>• 确定愿景和价值观</div>
            <div style={{ paddingLeft: 16 }}>• 安全感</div>
            <div style={{ paddingLeft: 32, color: 'var(--text-muted)' }}>• 价值观</div>
            <div style={{ paddingLeft: 32, color: 'var(--text-muted)' }}>• 情感归属</div>
            <div style={{ paddingLeft: 16 }}>• 个人基本能力</div>
            <div style={{ paddingLeft: 32, color: 'var(--accent)' }}>• 内心 |</div>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)' }}>
            <li>枝记像笔记本一样，直接在主题行输入文字即可</li>
            <li>每段文字前都有一个小圆点，一个圆点代表一个主题</li>
            <li>创建新主题：按 <span className="kbd-badge">Enter</span> 回车键（光标中间按会拆分主题）</li>
            <li>调整主题层级：<span className="kbd-badge">Tab</span> 缩进一级，<span className="kbd-badge">⇧ + Tab</span> 提升一级</li>
            <li>添加备注描述：按 <span className="kbd-badge">⇧ + Enter</span> 在主题下方写灰色描述</li>
          </ul>
        </div>

        <h3 style={{ fontSize: 15.5, margin: '18px 0 10px', color: 'var(--text-strong)' }}>• 进阶技巧</h3>
        <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)' }}>
          <li><strong>折叠与聚焦</strong>：悬停主题左侧可展开/收起子级（<span className="kbd-badge">⌘ + .</span>）；点击圆点可聚焦进入子主题（<span className="kbd-badge">⌘ + ]</span>），面包屑返回上级（<span className="kbd-badge">⌘ + [</span>）。</li>
          <li><strong>拖拽整理</strong>：按住主题左侧小圆点上下拖动可调序，向右侧拉动可移入成为子主题。</li>
          <li><strong>Markdown 右侧分栏预览</strong>：点击标题下方「上传文件 (.md)」或附件标签，可在右侧分栏实时阅读带代码高亮、目录跳转与缩放控制的 Markdown 文档。</li>
          <li><strong>多图与悬浮格式栏</strong>：直接 <span className="kbd-badge">⌘ + V</span> 粘贴截图或拖入图片到主题行，支持拖边缘调宽度、灯箱放大翻图；选中任意文字即弹出悬浮样式栏。</li>
          <li><strong>一键思维导图</strong>：点击右上角紫色「思维导图」按钮（<span className="kbd-badge">⌘+⌥+⇧+M</span>），右侧悬浮胶囊支持 30%–250% 滑块缩放、5 大类结构 × 形状 × 线型和 15 套内置配色，底部悬浮栏支持格式刷、挖空、表格、连线与概要括号。</li>
        </ul>
      </div>
      <div className="modal-footer">
        <button type="button" className="btn-primary" style={{ background: '#232328' }} onClick={onClose}>
          关闭
        </button>
      </div>
    </div>
  </div>
);

/* ---------- 2. 快捷键列表 Slide-Over Drawer ---------- */
const SHORTCUT_GROUPS = [
  {
    title: '常用编辑与层级',
    items: [
      ['创建新主题', 'Enter'],
      ['缩进 / 提升层级', 'Tab / ⇧+Tab'],
      ['编辑主题描述', '⇧ + Enter'],
      ['创建副本', '⌘ + D'],
      ['撤销 / 重做', '⌘+Z / ⇧+⌘+Z'],
      ['展开 / 收起子主题', '⌘ + .'],
      ['展开 / 收起同级主题', '⌘ + ⇧ + .'],
      ['展开到 1 / 2 / 3 级', '⌘+⌥+1 / 2 / 3'],
      ['聚焦进入 / 返回上级', '⌘+] / ⌘+['],
      ['上下移动整枝主题', '⌘+⇧+↑ / ↓'],
      ['多选连续主题', '⇧+↑ / ↓ 或 ⇧+点击'],
      ['文档内查找 / 全局搜索', '⌘+F / ⌘+⇧+F'],
    ],
  },
  {
    title: '格式、挖空、表格与视图',
    items: [
      ['加粗 / 斜体 / 下划线', '⌘+B / ⌘+I / ⌘+U'],
      ['添加待办 / 勾选完成', '⌘+⇧+L / ⌘+⇧+K'],
      ['挖空记忆（点击显隐）', '⌘ + ⇧ + X'],
      ['插入 / 编辑表格', '⌘ + ⌥ + T'],
      ['格式刷复制 / 应用', '⌘+⇧+C / ⌘+⇧+V'],
      ['6 色文字颜色', '⌥ + R/Y/G/B/P/D'],
      ['7 色荧光笔高亮', '⌘+⌥ + Y/R/H/G/B/P/C'],
      ['行内代码', '⌥ + L 或 `code`'],
      ['画面放大 / 缩小 / 还原', '⌘+ / ⌘- / ⌘0'],
      ['大纲 ⇄ 思维导图', '⌘ + ⌥ + ⇧ + M'],
      ['演示模式', '⌘ + ⌥ + ⇧ + P'],
      ['快捷键列表', '⌘ + /'],
    ],
  },
  {
    title: '思维导图模式',
    items: [
      ['插入同级 / 下级 / 上级', 'Enter / Tab / ⇧+Tab'],
      ['复制 / 剪切 / 粘贴 / 副本', '⌘+C / X / V / D'],
      ['双击或空格编辑', 'Double Click / Space'],
      ['删除当前及下级', 'Delete / Backspace'],
      ['缩放画布 / 回到中心', '⌘+滚轮 / ⌘+ / ⌘- / ⌘0'],
    ],
  },
];

export const ShortcutsDrawer: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <aside className="slide-drawer" data-testid="shortcuts-drawer" aria-label="快捷键列表">
    <div className="modal-header" style={{ padding: '14px 16px' }}>
      <span style={{ fontSize: 15 }}>快捷键</span>
      <button type="button" className="icon-btn sm" onClick={onClose} aria-label="关闭快捷键">
        <X size={16} />
      </button>
    </div>
    <div className="modal-body" style={{ padding: '12px 16px' }}>
      {SHORTCUT_GROUPS.map((g) => (
        <div key={g.title} style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 8 }}>
            {g.title}
          </div>
          {g.items.map(([label, keys]) => (
            <div
              key={label}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '7px 0',
                fontSize: 13.5,
                borderBottom: '1px solid var(--border-light)',
              }}
            >
              <span>{label}</span>
              <span className="kbd-badge">{keys}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  </aside>
);

/* ---------- 3. 分享与协作 Modal (Screenshot 7) ---------- */
export const ShareModal: React.FC<{
  doc: DocItem;
  onClose: () => void;
  onToast: (msg: string) => void;
}> = ({ doc, onClose, onToast }) => {
  const [tab, setTab] = useState<'share' | 'collab'>('share');
  const [shareOn, setShareOn] = useState(true);
  const [noSave, setNoSave] = useState(false);

  const shareUrl = `${window.location.origin}${window.location.pathname}#doc=${encodeURIComponent(doc.id)}`;

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card" style={{ maxWidth: 440 }} data-testid="share-modal">
        <div style={{ padding: '18px 20px 10px' }}>
          <div style={{ display: 'flex', background: 'var(--bg-muted)', borderRadius: 18, padding: 3 }}>
            <button
              type="button"
              style={{
                flex: 1,
                height: 32,
                borderRadius: 15,
                fontWeight: 500,
                fontSize: 14,
                background: tab === 'share' ? 'var(--bg-surface)' : 'transparent',
                boxShadow: tab === 'share' ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
              }}
              onClick={() => setTab('share')}
            >
              分享
            </button>
            <button
              type="button"
              style={{
                flex: 1,
                height: 32,
                borderRadius: 15,
                fontWeight: 500,
                fontSize: 14,
                background: tab === 'collab' ? 'var(--bg-surface)' : 'transparent',
                boxShadow: tab === 'collab' ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
              }}
              onClick={() => setTab('collab')}
            >
              协作
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ padding: '10px 20px 18px' }}>
          {tab === 'share' ? (
            <>
              <button
                type="button"
                className="setting-row"
                style={{ width: '100%', padding: '10px 0', borderBottom: '1px solid var(--border-light)', borderRadius: 0 }}
                onClick={() => setShareOn((v) => !v)}
              >
                <span style={{ fontSize: 14.5 }}>开启本地分享出口</span>
                <span className={`toggle-switch ${shareOn ? 'on' : ''}`} />
              </button>

              <button
                type="button"
                className="setting-row"
                style={{ width: '100%', padding: '10px 0', borderBottom: '1px solid var(--border-light)', borderRadius: 0 }}
                onClick={() => setNoSave((v) => !v)}
              >
                <span style={{ fontSize: 14.5 }}>导出 HTML 隐藏编辑控件</span>
                <span className={`toggle-switch ${noSave ? 'on' : ''}`} />
              </button>

              {shareOn && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                    <input
                      readOnly
                      value={shareUrl}
                      style={{
                        flex: 1,
                        height: 36,
                        padding: '0 10px',
                        borderRadius: 8,
                        border: '1px solid var(--border-medium)',
                        background: 'var(--bg-muted)',
                        fontSize: 12.5,
                        color: 'var(--text-secondary)',
                      }}
                    />
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 36 }}
                      onClick={() => {
                        navigator.clipboard?.writeText(shareUrl);
                        onToast('已复制当前文档直达链接');
                      }}
                    >
                      复制链接
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ flex: 1 }}
                      onClick={() => {
                        triggerDownload(`${doc.title || '文档'}.html`, docToStandaloneHtml(doc), 'text/html;charset=utf-8');
                        onToast('已导出可离线发给他人阅读的独立 HTML');
                      }}
                    >
                      <Download size={14} />
                      <span>导出独立分享页 HTML</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        navigator.clipboard?.writeText(nodesToMarkdown(doc.nodes, doc.title));
                        onToast('已复制全文 Markdown');
                      }}
                    >
                      <Copy size={14} />
                      <span>复制 MD</span>
                    </button>
                  </div>
                </div>
              )}

              <p style={{ marginTop: 14, marginBottom: 0, fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                提示：当前为纯本地浏览器版，数据保存在本机 IndexedDB；如需把文档发给他人离线阅读，请直接点击「导出独立分享页 HTML」。
              </p>
            </>
          ) : (
            <div style={{ padding: '18px 0', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.7 }}>
              <p style={{ margin: '0 0 12px' }}>多人实时云端协作需要接入服务端同步与账号权限体系。</p>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
                可逐篇导出 Markdown 或 OPML 迁移大纲。图片和附件请另外保存。
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------- 4. 历史版本 Drawer ---------- */
export const HistoryDrawer: React.FC<{
  doc: DocItem;
  onSaveSnapshot: () => void;
  onRestoreSnapshot: (snap: DocSnapshot) => void;
  onClose: () => void;
}> = ({ doc, onSaveSnapshot, onRestoreSnapshot, onClose }) => {
  const [previewId, setPreviewId] = useState<string | null>(doc.snapshots[0]?.id || null);
  const preview = doc.snapshots.find((s) => s.id === previewId) || null;

  const fmt = (ts: number) => {
    const d = new Date(ts);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };

  const renderPreviewTree = (list: OutlineNode[], depth = 0): React.ReactNode =>
    list.map((n) => (
      <div key={n.id} style={{ paddingLeft: depth * 14, fontSize: 12.5, lineHeight: 1.65 }}>
        <span>• {n.icon ? `${n.icon} ` : ''}{stripHtml(n.html) || '(空主题)'}</span>
        {n.children.length > 0 && renderPreviewTree(n.children, depth + 1)}
      </div>
    ));

  return (
    <aside className="slide-drawer" data-testid="history-drawer" aria-label="历史版本">
      <div className="modal-header" style={{ padding: '14px 16px' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 15 }}>
          <History size={16} />
          历史版本
        </span>
        <button type="button" className="icon-btn sm" onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--border-light)' }}>
        <button type="button" className="btn-primary" style={{ width: '100%', height: 32, fontSize: 13 }} onClick={onSaveSnapshot}>
          <Save size={14} />
          <span>保存当前版本快照</span>
        </button>
      </div>
      <div className="modal-body" style={{ padding: '10px 14px' }}>
        {doc.snapshots.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0', fontSize: 13 }}>
            暂无历史快照，点击上方按钮随时留存里程碑版本
          </div>
        ) : (
          <>
            {doc.snapshots.map((snap) => (
              <div
                key={snap.id}
                onClick={() => setPreviewId(snap.id)}
                style={{
                  padding: '9px 10px',
                  borderRadius: 8,
                  marginBottom: 6,
                  cursor: 'pointer',
                  background: snap.id === previewId ? 'var(--accent-soft)' : 'var(--bg-muted)',
                  border: `1px solid ${snap.id === previewId ? 'var(--accent)' : 'transparent'}`,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-strong)' }}>{snap.label}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{fmt(snap.createdAt)}</div>
              </div>
            ))}
            {preview && (
              <div style={{ marginTop: 12, padding: 12, borderRadius: 8, border: '1px solid var(--border-light)', background: 'var(--bg-canvas)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>版本预览：{preview.title}</span>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ height: 26, padding: '0 10px', fontSize: 12 }}
                    onClick={() => {
                      onRestoreSnapshot(preview);
                      onClose();
                    }}
                  >
                    <RotateCcw size={12} />
                    <span>恢复</span>
                  </button>
                </div>
                <div style={{ maxHeight: 220, overflowY: 'auto', color: 'var(--text-secondary)' }}>
                  {renderPreviewTree(preview.nodes)}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};

/* ---------- 5. 导出与导入 Modal ---------- */
export const ExportImportModal: React.FC<{
  doc: DocItem;
  onImportMarkdownAsDoc: (filename: string, content: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}> = ({ doc, onImportMarkdownAsDoc, onClose, onToast }) => {
  const safeName = (doc.title || '枝记文档').replace(/[\\/:*?"<>|]/g, '_');

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onImportMarkdownAsDoc(file.name, String(reader.result || ''));
      onClose();
    };
    reader.readAsText(file);
  };

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card" data-testid="export-modal">
        <div className="modal-header">
          <span>导出 / 导入文档</span>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 10 }}>导出当前文档「{doc.title}」</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 20 }}>
            {[
              {
                name: 'Markdown (.md)',
                desc: '保留标题、层级、待办、行内样式与备注',
                run: () => {
                  triggerDownload(`${safeName}.md`, nodesToMarkdown(doc.nodes, doc.title), 'text/markdown;charset=utf-8');
                  onToast('已导出 Markdown');
                },
              },
              {
                name: 'OPML (.opml)',
                desc: '兼容幕布 / XMind / Workflowy 导入',
                run: () => {
                  triggerDownload(`${safeName}.opml`, nodesToOpml(doc.nodes, doc.title), 'text/xml;charset=utf-8');
                  onToast('已导出 OPML');
                },
              },
              {
                name: '独立网页 (.html)',
                desc: '离线可双击打开的清爽排版文档',
                run: () => {
                  triggerDownload(`${safeName}.html`, docToStandaloneHtml(doc), 'text/html;charset=utf-8');
                  onToast('已导出独立 HTML');
                },
              },
              {
                name: '纯文本 (.txt)',
                desc: '简洁缩进列表，方便粘贴聊天或邮件',
                run: () => {
                  triggerDownload(`${safeName}.txt`, nodesToPlainText(doc.nodes, doc.title));
                  onToast('已导出纯文本');
                },
              },
            ].map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={item.run}
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid var(--border-light)',
                  background: 'var(--bg-canvas)',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Download size={14} color="var(--accent)" />
                  {item.name}
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{item.desc}</span>
              </button>
            ))}
          </div>

          <div className="menu-divider" />
          <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 500 }}>将 Markdown 导入为新大纲文档</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>把 .md 标题与列表直接解析为大纲节点树</div>
            </div>
            <label className="btn-secondary" style={{ cursor: 'pointer' }}>
              <Upload size={14} />
              <span>选择 .md 导入</span>
              <input type="file" accept=".md,.markdown,.txt" hidden onChange={handleImportFile} />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------- 6. 全局搜索 Modal (⌘+⇧+F / ⌘+K) ---------- */
export const GlobalSearchModal: React.FC<{
  docs: DocItem[];
  onSelectResult: (docId: string, nodeId?: string, attachmentId?: string) => void;
  onClose: () => void;
}> = ({ docs, onSelectResult, onClose }) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: Array<{
      key: string;
      docId: string;
      docTitle: string;
      snippet: string;
      kind: 'doc' | 'node' | 'md';
      nodeId?: string;
      attachmentId?: string;
    }> = [];

    for (const d of docs) {
      if (d.trashed) continue;
      if (!q || d.title.toLowerCase().includes(q)) {
        list.push({ key: `d_${d.id}`, docId: d.id, docTitle: d.title || '无标题文档', snippet: d.isDaily ? '今日速记' : '文档标题', kind: 'doc' });
      }
      if (!q) continue;
      const walk = (nodes: OutlineNode[]) => {
        for (const n of nodes) {
          const text = stripHtml(n.html);
          if (text.toLowerCase().includes(q) || (n.note || '').toLowerCase().includes(q)) {
            list.push({
              key: `n_${d.id}_${n.id}`,
              docId: d.id,
              docTitle: d.title || '无标题文档',
              snippet: text || n.note || '',
              kind: 'node',
              nodeId: n.id,
            });
          }
          if (n.children.length) walk(n.children);
        }
      };
      walk(d.nodes);

      for (const att of d.attachments) {
        if (att.name.toLowerCase().includes(q) || att.content.toLowerCase().includes(q)) {
          list.push({
            key: `a_${d.id}_${att.id}`,
            docId: d.id,
            docTitle: `${d.title} · ${att.name}`,
            snippet: 'Markdown 附件命中',
            kind: 'md',
            attachmentId: att.id,
          });
        }
      }
    }
    return list.slice(0, 30);
  }, [docs, query]);

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card" data-testid="global-search-modal">
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Search size={17} color="var(--text-muted)" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索全部文档、主题内容或 Markdown 附件..."
            style={{ flex: 1, border: 0, outline: 0, background: 'transparent', fontSize: 15, color: 'var(--text-strong)' }}
          />
          <span className="kbd-badge">Esc</span>
        </div>
        <div className="modal-body" style={{ padding: 8, maxHeight: 400 }}>
          {results.length === 0 ? (
            <div style={{ padding: '28px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13.5 }}>
              没有找到包含「{query}」的内容
            </div>
          ) : (
            results.map((r) => (
              <button
                key={r.key}
                type="button"
                className="menu-item"
                style={{ padding: '9px 10px', alignItems: 'flex-start' }}
                onClick={() => {
                  onSelectResult(r.docId, r.nodeId, r.attachmentId);
                  onClose();
                }}
              >
                {r.kind === 'md' ? (
                  <FileCode2 size={15} color="var(--accent)" style={{ marginTop: 2 }} />
                ) : (
                  <FileText size={15} style={{ opacity: 0.65, marginTop: 2 }} />
                )}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--text-strong)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {r.docTitle}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {r.snippet}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------- 7. 演示模式 Overlay (⌘+⌥+⇧+P) ---------- */
export const PresentationOverlay: React.FC<{
  doc: DocItem;
  onClose: () => void;
}> = ({ doc, onClose }) => {
  const slides = useMemo(() => {
    const list: Array<{ title: string; subtitle?: string; nodes: OutlineNode[] }> = [
      { title: doc.title || '无标题文档', subtitle: `共 ${doc.nodes.length} 个核心章节`, nodes: [] },
    ];
    for (const n of doc.nodes) {
      list.push({
        title: `${n.icon ? `${n.icon} ` : ''}${stripHtml(n.html) || '未命名章节'}`,
        subtitle: n.note,
        nodes: n.children,
      });
    }
    return list;
  }, [doc]);

  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === ' ') setIdx((i) => Math.min(slides.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, slides.length]);

  const current = slides[idx];

  const renderSlideList = (list: OutlineNode[], depth = 0): React.ReactNode => (
    <ul style={{ listStyle: 'disc', paddingLeft: depth === 0 ? 24 : 26, margin: '10px 0' }}>
      {list.map((n) => (
        <li key={n.id} style={{ fontSize: Math.max(17, 22 - depth * 2), lineHeight: 1.75, margin: '8px 0' }}>
          <span dangerouslySetInnerHTML={{ __html: (n.icon ? `${n.icon} ` : '') + n.html }} />
          {n.note && <div style={{ fontSize: 15, color: 'var(--text-muted)', marginTop: 2 }}>{n.note}</div>}
          {n.children.length > 0 && renderSlideList(n.children, depth + 1)}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="present-overlay" data-testid="present-overlay">
      <div className="present-stage">
        <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600, marginBottom: 12 }}>
          {doc.title}
        </div>
        <h1 style={{ fontSize: idx === 0 ? 44 : 34, margin: '0 0 16px', color: 'var(--text-strong)', lineHeight: 1.35 }}>
          {current.title}
        </h1>
        {current.subtitle && (
          <p style={{ fontSize: 18, color: 'var(--text-muted)', margin: '0 0 24px' }}>{current.subtitle}</p>
        )}
        {current.nodes.length > 0 && renderSlideList(current.nodes)}
      </div>
      <div className="present-footer">
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          第 {idx + 1} / {slides.length} 页 · 使用 ← / → 方向键翻页，Esc 退出
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn-secondary" disabled={idx === 0} onClick={() => setIdx((i) => Math.max(0, i - 1))}>
            <ChevronLeft size={15} /> 上一页
          </button>
          <button type="button" className="btn-secondary" disabled={idx === slides.length - 1} onClick={() => setIdx((i) => Math.min(slides.length - 1, i + 1))}>
            下一页 <ChevronRight size={15} />
          </button>
          <button type="button" className="btn-primary" onClick={onClose}>
            退出演示
          </button>
        </div>
      </div>
    </div>
  );
};
