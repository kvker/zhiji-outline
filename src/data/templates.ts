import type { OutlineNode, TemplateCategory, TemplateItem } from '../types';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  '推荐模板',
  '思路梳理',
  '学习笔记',
  '计划待办',
  '读书写作',
  '备考专区',
  '工作必备',
  '生活日常',
];

const n = (
  id: string,
  html: string,
  opts: Partial<OutlineNode> = {}
): OutlineNode => ({
  id,
  html,
  note: opts.note || '',
  heading: opts.heading || 0,
  collapsed: opts.collapsed || false,
  checked: opts.checked ?? null,
  icon: opts.icon || '',
  images: [],
  children: opts.children || [],
});

export const BUILTIN_TEMPLATES: TemplateItem[] = [
  {
    id: 'tpl_2026_canvas',
    title: '2026 年度画布',
    categories: ['推荐模板', '生活日常', '计划待办'],
    badge: '上新',
    nodes: [
      n('t1_1', '<span class="tc-purple" data-color="purple"><b>2025 快速盘点</b></span>', {
        heading: 2,
        children: [
          n('t1_1_1', '<span class="tc-green" data-color="green"><b>工作 / 学习</b></span>', {
            children: [
              n('t1_1_1_1', '<span class="tc-orange" data-color="orange">最满意的一件事：</span>'),
              n('t1_1_1_2', '<span class="tc-orange" data-color="orange">最遗憾的一件事：</span>'),
              n('t1_1_1_3', '<span class="tc-orange" data-color="orange">打分与原因：</span>'),
            ],
          }),
          n('t1_1_2', '<span class="tc-green" data-color="green"><b>健康 / 身体</b></span>', {
            children: [
              n('t1_1_2_1', '<span class="tc-orange" data-color="orange">运动习惯与体能变化：</span>'),
            ],
          }),
        ],
      }),
      n('t1_2', '<span class="tc-blue" data-color="blue"><b>2026 核心年度主题</b></span>', {
        heading: 2,
        children: [
          n('t1_2_1', '年度三个关键词：'),
          n('t1_2_2', '必须完成的三件大事：', { checked: false }),
          n('t1_2_3', '决定停止做的事（减法清单）：'),
        ],
      }),
    ],
  },
  {
    id: 'tpl_wish_list',
    title: '人生愿望清单',
    categories: ['推荐模板', '生活日常'],
    nodes: [
      n('t2_1', '<b>模板说明</b>', {
        icon: '📌',
        children: [
          n('t2_1_1', '愿望清单是写给自己的「人生地图」：把想做的事写下来，逐一勾掉，让未来逐渐成真。'),
        ],
      }),
      n('t2_2', '<b>学习与成长</b>', {
        icon: '🎓',
        children: [
          n('t2_2_1', '雅思 / 英语口语流利表达', { checked: false }),
          n('t2_2_2', '独立打造并发布一款自己的数字产品', { checked: false }),
          n('t2_2_3', '完整精读 30 本经典好书', { checked: false }),
        ],
      }),
      n('t2_3', '<b>看世界与体验</b>', {
        icon: '✈️',
        children: [
          n('t2_3_1', '看一次极光或雪山日出', { checked: false }),
          n('t2_3_2', '完成一次百公里环湖骑行', { checked: false }),
        ],
      }),
    ],
  },
  {
    id: 'tpl_gtd',
    title: 'GTD 待办清单',
    categories: ['推荐模板', '计划待办', '工作必备'],
    nodes: [
      n('t3_1', '<b>模板说明</b>', {
        icon: '📝',
        children: [
          n('t3_1_1', 'GTD（Getting Things Done）是一种任务管理方法：先把所有事情收集到一个地方，再逐步理清、组织和执行。'),
        ],
      }),
      n('t3_2', '<span class="tc-blue" data-color="blue"><b>📥 收集箱 Inbox</b></span>', {
        heading: 2,
        children: [
          n('t3_2_1', '随时清空大脑里冒出的所有想法与杂事', { checked: false }),
        ],
      }),
      n('t3_3', '<span class="tc-green" data-color="green"><b>⚡ 下一步行动 Next Actions</b></span>', {
        heading: 2,
        children: [
          n('t3_3_1', '两分钟内能完成的事立刻做', { checked: false }),
          n('t3_3_2', '明确下一步具体动作（动词开头）', { checked: false }),
        ],
      }),
      n('t3_4', '<span class="tc-orange" data-color="orange"><b>⏳ 等待跟进 Waiting For</b></span>', {
        heading: 2,
        children: [
          n('t3_4_1', '等待他人回复或审批的事项', { checked: false }),
        ],
      }),
    ],
  },
  {
    id: 'tpl_project50',
    title: 'Project 50',
    categories: ['推荐模板', '计划待办', '生活日常'],
    nodes: [
      n('t4_1', '<span class="tc-purple" data-color="purple"><b>模板说明</b></span>', {
        icon: '📝',
        children: [
          n('t4_1_1', 'Project 50 是一种自律挑战：连续 50 天坚持一套简单的习惯，比如早起、运动、阅读、学习，通过高频率的小行动积累长期成长。'),
        ],
      }),
      n('t4_2', '<b>每日 7 项核心打卡规则</b>', {
        heading: 2,
        children: [
          n('t4_2_1', '早上 8 点前起床，不赖床刷手机', { checked: false }),
          n('t4_2_2', '晨间 1 小时专注启动仪式', { checked: false }),
          n('t4_2_3', '每天运动 1 小时', { checked: false }),
          n('t4_2_4', '每天阅读 10 页书', { checked: false }),
          n('t4_2_5', '每天学习一项新技能 1 小时', { checked: false }),
          n('t4_2_6', '健康饮食，戒掉含糖饮料', { checked: false }),
          n('t4_2_7', '睡前记录当日复盘进度', { checked: false }),
        ],
      }),
    ],
  },
  {
    id: 'tpl_vocab',
    title: '单词复习挖空模板',
    categories: ['推荐模板', '备考专区', '学习笔记'],
    nodes: [
      n('t5_1', '<span class="tc-purple" data-color="purple"><b>模板说明</b></span>', {
        note: '折叠子级即可实现「主动回忆挖空自测」，展开核对释义与例句',
      }),
      n('t5_2', '<span class="tc-blue" data-color="blue"><b>案例</b></span>', {
        children: [
          n('t5_2_1', '<span class="tc-red" data-color="red">问题与解决</span>', {
            icon: '🔍',
            children: [
              n('t5_2_1_1', '<b>deal with</b>　处理，应对', {
                children: [
                  n('t5_2_1_1_1', '例句：How do you <b>deal with</b> stress at work?'),
                ],
              }),
              n('t5_2_1_2', '<b>tackle</b>　着手解决（难题）', {
                children: [
                  n('t5_2_1_2_1', '例句：We need a clear plan to <b>tackle</b> this bottleneck.'),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  },
  {
    id: 'tpl_term',
    title: '名词解释挖空模板',
    categories: ['推荐模板', '备考专区', '学习笔记'],
    nodes: [
      n('t6_1', '<span class="tc-purple" data-color="purple"><b>模板说明</b></span>', {
        note: '考试中经常有一类考题是名词解释，按「定义 → 代表人物/背景 → 核心意义」三段记忆',
      }),
      n('t6_2', '<span class="tc-blue" data-color="blue"><b>案例</b></span>', {
        children: [
          n('t6_2_1', '<span class="tc-red" data-color="red">生物起源论</span>', {
            children: [
              n('t6_2_1_1', '人类教育起源于动物界中各类动物的生存本能活动。代表人物有法国的勒图尔诺、英国的沛西·能。'),
              n('t6_2_1_2', '评价：第一个正式提出的教育起源学说，但忽视了教育的社会性。'),
            ],
          }),
        ],
      }),
    ],
  },
  {
    id: 'tpl_cornell',
    title: '康奈尔笔记法',
    categories: ['推荐模板', '学习笔记', '读书写作'],
    nodes: [
      n('t7_1', '<b>模板介绍</b>', {
        note: '康奈尔笔记法也被称为 5R 笔记法：记录 Record → 简化 Reduce → 背诵 Recite → 思考 Reflect → 复习 Review',
      }),
      n('t7_2', '<b>课程基本信息</b>', {
        icon: '📚',
        children: [
          n('t7_2_1', '课程主题：'),
          n('t7_2_2', '指导老师 / 资料来源：'),
          n('t7_2_3', '学习时间：'),
        ],
      }),
      n('t7_3', '<b>笔记栏（主区）</b>', {
        icon: '📒',
        heading: 2,
        children: [
          n('t7_3_1', '核心概念与关键推导过程'),
          n('t7_3_2', '典型案例与公式'),
        ],
      }),
      n('t7_4', '<b>线索栏（关键词与提问）</b>', {
        icon: '💡',
        heading: 2,
        children: [
          n('t7_4_1', '这一节最核心要解决什么问题？'),
        ],
      }),
      n('t7_5', '<b>底部总结栏（用自己的话概括）</b>', {
        icon: '🎯',
        heading: 2,
        children: [
          n('t7_5_1', '用 3 句话总结今天学到的可迁移结论：'),
        ],
      }),
    ],
  },
  {
    id: 'tpl_daily_time',
    title: '每日时间管理',
    categories: ['推荐模板', '计划待办', '生活日常'],
    nodes: [
      n('t8_1', '<b>日期</b>', {
        icon: '📅',
        children: [n('t8_1_1', '2026.12.xx')],
      }),
      n('t8_2', '<b>作息追踪</b>', {
        icon: '⏱️',
        children: [
          n('t8_2_1', '<span class="tc-blue" data-color="blue">起床时间：</span>07:10'),
          n('t8_2_2', '<span class="tc-blue" data-color="blue">睡觉时间：</span>23:20'),
        ],
      }),
      n('t8_3', '<b>今日计划</b>', {
        icon: '📝',
        children: [
          n('t8_3_1', '<span class="tc-red" data-color="red">07:00：</span>洗漱与晨间准备', { checked: false }),
          n('t8_3_2', '<span class="tc-orange" data-color="orange">09:30：</span>深度工作块（最重要的一件事）', { checked: false }),
          n('t8_3_3', '<span class="tc-green" data-color="green">19:00：</span>运动与阅读放松', { checked: false }),
        ],
      }),
    ],
  },
  {
    id: 'tpl_swot',
    title: 'SWOT 战略分析',
    categories: ['思路梳理', '工作必备'],
    nodes: [
      n('t9_1', '<span class="tc-green" data-color="green"><b>S · 内部优势 Strengths</b></span>', {
        heading: 2,
        children: [n('t9_1_1', '核心壁垒与已有资源：')],
      }),
      n('t9_2', '<span class="tc-orange" data-color="orange"><b>W · 内部劣势 Weaknesses</b></span>', {
        heading: 2,
        children: [n('t9_2_1', '当前短板与瓶颈：')],
      }),
      n('t9_3', '<span class="tc-blue" data-color="blue"><b>O · 外部机会 Opportunities</b></span>', {
        heading: 2,
        children: [n('t9_3_1', '行业趋势与增量窗口：')],
      }),
      n('t9_4', '<span class="tc-red" data-color="red"><b>T · 外部威胁 Threats</b></span>', {
        heading: 2,
        children: [n('t9_4_1', '竞争变化与潜在风险：')],
      }),
    ],
  },
  {
    id: 'tpl_prd',
    title: '产品需求文档 PRD',
    categories: ['工作必备', '思路梳理'],
    nodes: [
      n('t10_1', '<b>1. 背景与目标</b>', {
        icon: '🎯',
        heading: 2,
        children: [
          n('t10_1_1', '用户痛点与真实场景：'),
          n('t10_1_2', '核心衡量指标（North Star）：'),
        ],
      }),
      n('t10_2', '<b>2. 功能范围与交互细节</b>', {
        icon: '🛠️',
        heading: 2,
        children: [
          n('t10_2_1', 'P0 必做核心闭环', { checked: false }),
          n('t10_2_2', '边界态与异常兜底', { checked: false }),
        ],
      }),
      n('t10_3', '<b>3. 验收标准与上线节奏</b>', {
        icon: '✅',
        heading: 2,
        children: [
          n('t10_3_1', '联调与灰度验收节点：'),
        ],
      }),
    ],
  },
  {
    id: 'tpl_meeting',
    title: '高效会议纪要',
    categories: ['工作必备'],
    nodes: [
      n('t11_1', '<b>会议信息</b>', {
        icon: '📌',
        children: [
          n('t11_1_1', '时间 / 参会人：'),
          n('t11_1_2', '本次核心议题：'),
        ],
      }),
      n('t11_2', '<b>关键结论与共识</b>', {
        icon: '💡',
        heading: 2,
        children: [n('t11_2_1', '结论一：')],
      }),
      n('t11_3', '<b>Action Items（行动项）</b>', {
        icon: '⚡',
        heading: 2,
        children: [
          n('t11_3_1', '@负责人 · 任务内容 · 截止日期', { checked: false }),
        ],
      }),
    ],
  },
  {
    id: 'tpl_book_note',
    title: '深度读书笔记',
    categories: ['读书写作', '学习笔记'],
    nodes: [
      n('t12_1', '<b>书籍档案</b>', {
        icon: '📚',
        children: [
          n('t12_1_1', '书名 / 作者 / 评分：'),
          n('t12_1_2', '一句话概括全书核心论点：'),
        ],
      }),
      n('t12_2', '<b>章节精华与金句摘录</b>', {
        icon: '✨',
        heading: 2,
        children: [n('t12_2_1', '最触动自己的观点与原文摘录：')],
      }),
      n('t12_3', '<b>行动转化（读完要改变什么）</b>', {
        icon: '🚀',
        heading: 2,
        children: [n('t12_3_1', '立刻落地的一个小实验：', { checked: false })],
      }),
    ],
  },
];
