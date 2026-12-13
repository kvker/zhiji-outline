<a href="https://zhiji.paws.rodeo/"><img src="docs/readme/zhiji.png" width="100%" alt="枝记 Zhiji · 写成大纲，展开成图。上方是周末骑行计划的大纲，下方是同一份笔记的思维导图。"></a>

<p align="center">
  <a href="https://zhiji.paws.rodeo/"><strong>打开枝记 ↗</strong></a> · <a href="#试试这几步">操作指南</a> · <a href="#本地运行">本地运行</a>
</p>

我喜欢幕布里那个切换视图的瞬间。刚才还在逐行写计划，一点就能看见整条路线。做枝记，是想把这种手感带到一个打开就能写、笔记留在自己浏览器里的小工具里。

**试试改一条分支。** 打开「周末骑行计划」，切到思维导图，双击「河岸步道」加上「观鸟点」。切回大纲，刚改的字和下面那条避开人流的提醒都在原处。

https://github.com/user-attachments/assets/92fd019a-1623-4661-b732-48c540432323

## 试试这几步

| 操作 | 在枝记里 |
| --- | --- |
| 整理层级 | 按 `Enter` 换行，`Tab` 缩进，`Shift + Tab` 提级。点行首圆点，单独看这一支。 |
| 幕布粘贴 | 复制一组主题，粘贴到大纲里。剪贴板含有结构化数据时，枝记会读取层级、备注和行内格式。 |
| 边读边记 | 在「从一行字开始」里点 `骑行手记.md`。右边读原文，左边写自己的路线。 |
| 导出笔记 | 打开右上角「更多 → 导出 / 下载」，选 Markdown、OPML、纯文本或 HTML。 |

> **数据保存在当前浏览器。** 枝记优先使用 IndexedDB，没有账号同步。换设备、换域名或清理网站数据前，请逐篇导出。迁移大纲可用 OPML，图片与附件请另存。笔记中的外链图片仍会请求原站。

## 一份笔记，为什么能来回切换？

[大纲](src/components/OutlineEditor.tsx)和[导图](src/components/MindmapView.tsx)都读写[同一棵节点树](src/types.ts)。改名时更新的是同一个节点。切换到导图时，枝记会测量文字、图片和表格占用的空间，再排布分支、绘制连线。

## 本地运行

<details>
<summary>用 Node.js 24 和 pnpm 10 启动，或部署到自己的静态站点</summary>

```sh
git clone https://github.com/wangjs-jacky/zhiji-outline.git
cd zhiji-outline
pnpm install --frozen-lockfile
pnpm dev
```

打开终端给出的本地地址。执行 `pnpm build` 完成类型检查与生产构建，用 `pnpm preview` 预览。部署时上传整个 `dist/` 目录的内容，无需配置后端。

</details>

枝记是受幕布启发的独立项目。项目源码采用 [MIT 许可证](LICENSE)。[示例照片](docs/readme/SOURCES.md)与[第三方依赖](https://zhiji.paws.rodeo/THIRD-PARTY-NOTICES.txt)沿用各自的许可。
