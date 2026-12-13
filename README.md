# 枝记 · Zhiji

[打开枝记](https://zhiji.paws.rodeo/) · [第三方许可与示例照片](https://zhiji.paws.rodeo/THIRD-PARTY-NOTICES.txt)

写大纲时按 Tab 理清层级，切到思维导图看全局。双击分支改几个字，回到大纲就能接着写。

笔记保存在当前浏览器。换设备或域名前，请逐篇导出 Markdown 或 OPML，另存图片和附件。

## 本地运行

使用 Node.js 24 和 pnpm 10。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

运行 `pnpm build` 可生成静态站点，发布 `dist/` 的完整内容即可。
