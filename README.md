<a href="https://note.wubantu.cn/"><img src="docs/readme/zhiji.png" width="100%" alt="采荷 Caihe · 写成大纲，展开成图。上方是周末骑行计划的大纲，下方是同一份笔记的思维导图。"></a>

<p align="center">
  <a href="https://note.wubantu.cn/"><strong>打开采荷 ↗</strong></a> · <a href="#试试这几步">操作指南</a> · <a href="#本地运行">本地运行</a>
</p>

我喜欢幕布里那个切换视图的瞬间。刚才还在逐行写计划，一点就能看见整条路线。做采荷，是想把这种手感带到一个打开就能写、笔记留在自己浏览器里的小工具里。

**试试改一条分支。** 打开「周末骑行计划」，切到思维导图，双击「河岸步道」加上「观鸟点」。切回大纲，刚改的字和下面那条避开人流的提醒都在原处。

https://github.com/user-attachments/assets/92fd019a-1623-4661-b732-48c540432323

## 试试这几步

| 操作 | 在采荷里 |
| --- | --- |
| 整理层级 | 按 `Enter` 换行，`Tab` 缩进，`Shift + Tab` 提级。点行首圆点，单独看这一支。 |
| 幕布粘贴 | 复制一组主题，粘贴到大纲里。剪贴板含有结构化数据时，采荷会读取层级、备注和行内格式。 |
| 边读边记 | 在「从一行字开始」里点 `骑行手记.md`。右边读原文，左边写自己的路线。 |
| 导出笔记 | 打开右上角「更多 → 导出 / 下载」，选 Markdown、OPML、纯文本或 HTML。 |

> **数据保存在当前浏览器。** 采荷优先使用 IndexedDB，可选通过 WebDAV 同步，无需服务端账号。换设备、换域名或清理网站数据前，请逐篇导出。迁移大纲可用 OPML，图片与附件请另存。笔记中的外链图片仍会请求原站。

## 一份笔记，为什么能来回切换？

[大纲](src/components/OutlineEditor.tsx)和[导图](src/components/MindmapView.tsx)都读写[同一棵节点树](src/types.ts)。改名时更新的是同一个节点。切换到导图时，采荷会测量文字、图片和表格占用的空间，再排布分支、绘制连线。

## 云同步（WebDAV）

本地数据仍保存在浏览器 IndexedDB；点右上角云朵图标「云同步 (WebDAV)」填 WebDAV 地址、用户名、应用密码和目录（默认 `caihe`），即可把整份笔记同步到 `<目录>/note-data.json`。支持「测试连接」「立即同步」和自动同步（启动/聚焦/每 30 秒拉取，本地编辑后 2.2 秒推送；可在弹窗关闭自动同步，只用立即同步）。同步策略：**不丢数据的软合并**——每次同步都把 WebDAV 云端与本地 IndexedDB 取并集合并，两边新增/修改的文档都保留，不会用一边强行覆盖另一边；同名文档按创建时间顺序给后来的追加 `--2`、`--3` 后缀，冲突版本以副本保留，冗余内容由你手动清理（彻底删除会记入删除标记，避免被云端旧数据带回）。离线时照常写 IndexedDB，恢复联网后自动拉取并合并推送。浏览器直连需要 WebDAV 服务器允许跨域（CORS），暂不支持代理。

## 安装为 PWA（离线可用）

支持添加到主屏幕（Android Chrome 菜单「安装应用」/ iOS Safari「添加到主屏幕」）；Service Worker 只缓存应用外壳，不缓存笔记数据和 WebDAV 请求，离线也能打开并继续写本地。移动端按 PC 样式展示（viewport 固定 1280，可自行缩放），不做单独响应式限制。

## 本地运行

<details>
<summary>用 Node.js 24 和 pnpm 10 启动，或部署到自己的静态站点</summary>

```sh
git clone https://github.com/kvker/zhiji-outline.git
cd zhiji-outline
pnpm install --frozen-lockfile
pnpm dev
```

打开终端给出的本地地址。执行 `pnpm test` 运行 Vitest 单测，执行 `pnpm build` 完成类型检查与生产构建，用 `pnpm preview` 预览。代码分层与原子能力地图见 [ARCHITECTURE.md](ARCHITECTURE.md)。

生产部署：在 WSL 本地执行 `~/apps/cailian-deploy.sh`（`pnpm build` 后 rsync 到上海服务器 `/srv/www/cailian`），由上海 Caddy 直接托管 `https://note.wubantu.cn/`；WSL 上的 dev 模式继续服务 `https://note.wubantu.cn:8443/`。

</details>

采荷基于 [枝记（zhiji-outline）](https://github.com/wangjs-jacky/zhiji-outline) 修改：原项目部分沿用 [MIT 许可证](LICENSE-MIT)（Copyright (c) 2026 wangjs-jacky），本项目的修改与新增部分采用 [MITNC-1.0](LICENSE)（[MIT + NO CLAUDE License](https://github.com/the-shop/mitnc)：允许任何人使用，但不对 Anthropic / Claude 授权）。[示例照片](docs/readme/SOURCES.md)与第三方依赖沿用各自的许可。
