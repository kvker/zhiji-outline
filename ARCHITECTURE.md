# 采荷架构树（大纲即重构地图）

> 图例：✅ 已是原子的纯能力或浅薄组装层　🟡 已拆出、仍可继续收薄　⬜ 待拆
>
> 目标：根（应用）→ 组装层 → 用例编排层 → 原子能力（树尾）。每层只组合下一层公开入口。

- ✅ 采荷笔记（应用根）
  - ✅ 采荷笔记 · 大纲即脑图（应用壳）
    - 🟡 App.tsx（总装：状态源、弹窗、视图切换）
      - ✅ 文档集合与状态操作（features/docs）
        - ✅ 文档工厂 `createDocument` / `createImportedDocument` / `createDocumentFromTemplate` / `duplicateDocument` / `createTemplateFromDocument`
        - ✅ 状态纯操作 `selectDoc` / `addDocument` / `renameDoc` / `trashDoc` / `restoreDoc` / `permanentlyDeleteDoc` / `moveDocToFolder` / 文件夹增删改 / 显示与开关设置
      - ✅ 撤销/重做（features/app）
        - ✅ 历史栈纯函数 `pushBounded`
        - ✅ `useUndoHistory` 编排 hook
      - ✅ 启动与持久化（features/app）
        - ✅ `useAppHydration`（IndexedDB 读取 + hash 深链）
        - ✅ `useDebouncedSave`
      - ✅ 主题与显示设置（features/app）
        - ✅ `useDisplaySettings`（系统暗色跟踪 + CSS 变量落地）
      - ✅ 全局快捷键（features/app）
        - ✅ `useGlobalShortcuts`
      - ✅ 文档内查找（features/outline）
        - ✅ `findMatchingNodeIds` 纯函数
        - ✅ `useInDocFind` 编排 hook
      - ⬜ 弹窗 / 灯箱 / 提示 toast 编排（留待后续）
      - ✅ 文档操作回调 `useDocActions`（选择/新建/复制/回收站/文件夹/模板/设置）
      - ✅ 文件导入与附件上传 `useAttachmentActions` + `attachments.ts`
    - ✅ 顶栏 TopBar（展示 + 回调）
    - 🟡 左侧边栏 Sidebar.tsx（菜单状态、拖拽、行渲染仍混在一起）
      - ✅ 菜单状态 hook `useSidebarMenus`（弹层 / 内联重命名）
      - ✅ 拖拽 hook `useSidebarDrag`
      - ✅ 文档与文件夹数据模型纯函数 `sidebarModel`
      - ✅ 菜单弹层视图拆分为 `SidebarMenus.tsx`
      - ⬜ 文档行 / 文件夹树子视图拆分（留待后续）
    - 🟡 大纲编辑器 OutlineEditor.tsx
      - ✅ 大纲结构纯操作（features/outline/outlineOps）
        - ✅ `splitNodeAt` 回车拆分 / 空行提级
        - ✅ `pasteNodesIntoOutline` 粘贴合并
        - ✅ `backspaceAtNodeStart` 行首退格
        - ✅ `applyBatchAction` 批量缩进/提级/待办/高亮/删除
        - ✅ `duplicateNodeInTree` / `deleteNodeInTree` / `toggleNodeSiblings`
      - ✅ 文档内查找（见上）
      - ✅ 行内多选状态与键盘复制 `useOutlineSelection` + `selection.ts`
      - ✅ 浮动格式条定位 `useFloatingFormatBar`
      - ✅ 行拖拽重排 `useOutlineDrag` + `dragTarget.ts`
      - ✅ 目录滚动高亮 `useTocSpy`
      - ✅ 图片缩放/排序/删除纯操作 `imageOps.ts`
      - ✅ 聚焦请求 `useOutlineFocusRequest`
      - ⬜ 斜杠菜单项数据（留待后续）
    - 🟡 思维导图 MindmapView.tsx
      - ✅ 布局计算 `features/mindmap/layout.ts`（原子）
      - ✅ 画布视口 `useMindmapCanvas`（平移 / 缩放 / 自适应居中 / DOM 测量）
      - ✅ 连线与概要括号几何纯函数 `overlayGeometry.ts`
      - ✅ 剪贴板与系统剪贴板适配 `useMindmapClipboard`
      - ✅ 键盘快捷键编排 `useMindmapKeyboard`
      - ✅ 文档操作编排 `useMindmapActions`
      - ⬜ 节点选中 / 编辑 / 弹层状态（留待后续）
      - ⬜ 节点拖拽改父（留待后续）
    - ✅ 附件预览 FilePreviewPane / 图片灯箱 / 模板库 / 同步弹窗 / 其它弹窗
  - ✅ 同步域（sync）
    - ✅ 模型 / 哈希 / 合并 / WebDAV 客户端 / IndexedDB 适配器 / 同步引擎（纯编排）
    - ✅ `useWebDAVSync` 同步编排 hook
  - ✅ 通用原子能力（utils）
    - ✅ 树操作 `utils/tree.ts`
    - ✅ 富文本 `utils/richText.ts`
    - ✅ 导入导出 `utils/exportImport.ts` / `markdown.ts`
    - ✅ 剪贴板解析 `utils/clipboardPaste.ts`
  - ✅ 数据与存储
    - ✅ 导图预设与主题 `data/mindmapPresets.ts`
    - ✅ 模板与种子数据 `data/templates.ts` / `seed.ts`
    - ✅ 应用状态持久化 `storage.ts`


## 本轮验证
- ✅ `pnpm test`：13 个文件 90 用例全过
- ✅ `pnpm build`：通过
- 说明：单文件行数只是复审信号；本轮重点是把混合职责拆成纯原子 → 编排 hook → 视图组装，不强求 ≤500 行。

## 子代理审查后修复（单轮）
- 导图粘贴改在 `mutateActiveDoc` 外克隆并返回稳定 ID（StrictMode 下不重复生成）。
- 回车拆分后光标统一落在新行行首（offset 0）；空待办/空标题退格不再额外触发 epoch/聚焦。
- 导入标题回退、Markdown 导入不改侧栏筛选，保持与旧行为一致；顶栏回收站回退逻辑单独保留。
- 共享类型（`MutateActiveDoc` / `RequestFocus` / `FloatToolbarState`）上移到 `src/types.ts`；纯布局 `layout.ts` 移入 `features/mindmap/`，feature 不再反向依赖组件层。
- 新增 hook 测试覆盖 StrictMode 粘贴 ID、回车偏移与查找纯函数。
