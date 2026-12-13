import type { AppState, DocItem } from '../types';

export function formatDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDailyTitle(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${dt.getMonth() + 1} 月 ${dt.getDate()} 日，${weekdays[dt.getDay()]}`;
}

const SAMPLE_README_MD = `# 一次周末骑行

周六早晨，从北门出发。沿湖骑到木栈道，回来时在湖边喝一杯咖啡。

## 路线

| 时间 | 地点 | 安排 |
| --- | --- | --- |
| 08:00 | 公园北门 | 集合，检查车况 |
| 08:40 | 湖畔绿道 | 骑到木栈道 |
| 09:20 | 观景台 | 补水，拍合照 |
| 11:30 | 湖边咖啡馆 | 午餐，整理照片 |

## 出发之前

- [x] 检查头盔和车灯
- [ ] 带上水壶和打气筒
- [ ] 把路线发给同行的朋友

> 如果下雨，改去咖啡馆，带上上次拍的照片。

## 回来以后

挑一张最喜欢的照片，放进今日速记。写下这次最想再去的地方。
`;

export function createDailyDoc(dateKey: string): DocItem {
  const now = Date.now();
  return {
    id: `daily_${dateKey}`,
    title: formatDailyTitle(dateKey),
    folderId: null,
    isDaily: true,
    dailyDate: dateKey,
    createdAt: now,
    updatedAt: now,
    attachments: [],
    snapshots: [],
    mindmapLayout: 'balanced',
    mindmapTheme: 'classic',
    nodes: [
      {
        id: `dn_${dateKey}_1`,
        html: '',
        note: '',
        heading: 0,
        collapsed: false,
        checked: null,
        icon: '',
        images: [],
        updatedAt: now,
        children: [],
      },
    ],
  };
}

export function createSeedState(): AppState {
  const now = Date.now();
  const todayKey = formatDateKey(new Date());

  const guide: DocItem = {
    id: 'doc_guide',
    title: '从一行字开始',
    folderId: null,
    starred: true,
    createdAt: now - 1000 * 60 * 60,
    updatedAt: now - 1000 * 60 * 10,
    mindmapLayout: 'balanced',
    mindmapTheme: 'classic',
    attachments: [
      {
        id: 'att_ride',
        name: '骑行手记.md',
        content: SAMPLE_README_MD,
        size: new Blob([SAMPLE_README_MD]).size,
        updatedAt: now,
        mimeType: 'text/markdown',
      },
    ],
    snapshots: [],
    nodes: [
      {
        id: 'guide_write',
        html: '<b>写下一个想法</b>',
        heading: 2,
        children: [
          { id: 'guide_enter', html: '按 <code class="inline-code">Enter</code> 写下一行', children: [] },
          { id: 'guide_tab', html: '按 <code class="inline-code">Tab</code> 变成子主题，按 <code class="inline-code">Shift + Tab</code> 退回上一级', children: [] },
        ],
      },
      {
        id: 'guide_read',
        html: '<b>一边读，一边记</b>',
        heading: 2,
        children: [
          { id: 'guide_split', html: '点上方的「骑行手记.md」，在右侧打开原文', children: [] },
          { id: 'guide_note', html: '试着在这里补一条雨天备选路线', checked: false, children: [] },
        ],
      },
      {
        id: 'guide_map',
        html: '<b>换个角度看全局</b>',
        heading: 2,
        children: [
          { id: 'guide_switch', html: '打开「周末骑行计划」，点右上角切换到思维导图', children: [] },
          { id: 'guide_edit', html: '双击分支改几个字，再切回大纲看看', children: [] },
        ],
      },
      {
        id: 'guide_save',
        html: '<mark class="hl-yellow" data-hl="yellow">笔记保存在当前浏览器</mark>',
        note: '切换设备、域名或清理网站数据前，记得导出重要文档并另存附件。',
        children: [],
      },
    ],
  };

  const docRide: DocItem = {
    id: 'doc_riding',
    title: '周末骑行计划',
    folderId: null,
    starred: false,
    createdAt: now - 1000 * 60 * 60 * 24 * 3,
    updatedAt: now - 1000 * 60 * 45,
    mindmapLayout: 'balanced',
    mindmapTheme: 'classic',
    attachments: [],
    snapshots: [],
    nodes: [
      {
        id: 'r_1',
        html: '<b>骑行路线</b>',
        heading: 2,
        children: [
          {
            id: 'r_1_1',
            html: '湖畔绿道',
            note: '从北门出发，沿湖骑行 18 公里，路面平整适合巡航',
            children: [
              { id: 'r_1_1_1', html: '中途在木栈道观景台补水休息 15 分钟', children: [] },
            ],
          },
          {
            id: 'r_1_2',
            html: '河岸步道',
            children: [
              { id: 'r_1_2_1', html: '避开 10:00 后人流密集段', children: [] },
            ],
          },
        ],
      },
      {
        id: 'r_2',
        html: '<b>沿途风景参考</b>',
        heading: 2,
        images: [
          { id: 'img_r_1', src: './samples/0.jpg', name: '湖畔绿道晨光.jpg', width: 280 },
          { id: 'img_r_2', src: './samples/1.jpg', name: '林荫弯道实景.jpg', width: 280 },
        ],
        note: '悬停图片可拖拽右下角缩放宽度、调换顺序或点击放大查看原图',
        children: [],
      },
      {
        id: 'r_3',
        html: '<b>出发装备清单</b>',
        heading: 2,
        children: [
          { id: 'r_3_1', html: '头盔与防风眼镜', checked: true, note: '出发前检查搭扣松紧', children: [] },
          { id: 'r_3_2', html: '水壶、电解质与能量胶', checked: false, children: [] },
          { id: 'r_3_3', html: '便携打气筒与补胎工具', checked: false, children: [] },
        ],
      },
      {
        id: 'r_4',
        html: '<b>返程安排</b>',
        heading: 2,
        children: [
          { id: 'r_4_1', html: '11:30 湖边咖啡馆简餐复盘', children: [] },
        ],
      },
    ],
  };

  const docReview: DocItem = {
    id: 'doc_review',
    title: '产品体验验收清单',
    folderId: 'folder_work',
    starred: false,
    createdAt: now - 1000 * 60 * 60 * 24 * 5,
    updatedAt: now - 1000 * 60 * 120,
    mindmapLayout: 'right',
    mindmapTheme: 'indigo',
    attachments: [],
    snapshots: [],
    nodes: [
      {
        id: 'rv_1',
        html: '视觉质感与纸张模式',
        heading: 1,
        children: [
          { id: 'rv_1_1', html: '浅色纸张卡片与层次引导线', checked: true, children: [] },
          { id: 'rv_1_2', html: '深色模式与字体字号设置联动', checked: true, children: [] },
        ],
      },
      {
        id: 'rv_2',
        html: '交互深度核对',
        heading: 1,
        children: [
          { id: 'rv_2_1', html: '上传 .md 并在右侧分栏实时预览、目录跳转与缩放', checked: true, children: [] },
          { id: 'rv_2_2', html: '右侧目录悬浮展开、固定与独立折叠不影响正文', checked: true, children: [] },
          { id: 'rv_2_3', html: '导图模式双向编辑、结构切换与底部浮窗工具栏', checked: true, children: [] },
        ],
      },
    ],
  };

  const todayDaily: DocItem = {
    id: `daily_${todayKey}`,
    title: formatDailyTitle(todayKey),
    folderId: null,
    isDaily: true,
    dailyDate: todayKey,
    createdAt: now - 1000 * 60 * 60 * 2,
    updatedAt: now - 1000 * 60 * 5,
    mindmapLayout: 'balanced',
    mindmapTheme: 'classic',
    attachments: [],
    snapshots: [],
    nodes: [
      {
        id: 'dn_today_1',
        html: '今天的风景',
        images: [
          { id: 'img_d_1', src: './samples/0.jpg', name: '沿途风景 01.jpg', width: 260 },
          { id: 'img_d_2', src: './samples/2.jpg', name: '沿途风景 02.jpg', width: 260 },
        ],
        note: '支持直接粘贴截图或拖入多张图片，按住右侧边缘可自由拉伸大小',
        children: [
          { id: 'dn_today_1_1', html: '今日速记可随时按日期翻页或打开日历定位', checked: true, children: [] },
        ],
      },
      {
        id: 'dn_today_2',
        html: '待跟进事项',
        children: [
          { id: 'dn_today_2_1', html: '整理团队周报要点并一键导出为 Markdown', checked: false, children: [] },
        ],
      },
    ],
  };

  return {
    docs: [guide, docRide, docReview, todayDaily],
    folders: [
      { id: 'folder_work', name: '工作与复盘', parentId: null, collapsed: false },
    ],
    customTemplates: [],
    activeDocId: guide.id,
    sidebarFilter: 'all',
    viewMode: 'outline',
    sidebarOpen: true,
    tocPinned: false,
    display: {
      theme: 'light',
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
      spellCheck: false,
    },
  };
}
