# Webcraft

纯前端、零外链依赖的可视化静态网页编辑器，支持桌面（1440px）/ 平板（768px）/ 手机（390px）三端独立响应版式与一键离线 HTML/CSS ZIP 导出。

- **在线体验（GitHub Pages）**：[https://mazkosoft.github.io/webcraft/](https://mazkosoft.github.io/webcraft/)
- **当前版本**：`v1.1-15539`

## 核心特性

- **光学玻璃与多层外观渲染**：支持每色标独立透明度（`alpha` 0–100%）、椭圆径向渐变（`rx / ry`）、真实 `backdrop-filter` 透光毛玻璃、多层内外阴影与描边叠层、闭合贝塞尔路径渐变（零 SVG ID 冲突）。
- **可复用玻璃部件与开放样式预设**：
  - 内置 6 个同步光学标准的联动玻璃部件（蓝玻璃 / 高透白晶胶囊与矩形按钮、银雾圆珠玻璃模块、玻璃作品小卡片），支持平板与手机清晰字号自适应。
  - 内置 12 套非锁死「光学样式预设」（玻璃材质 / 光影与球体 / 协调换色玻璃），一键套用到任意画框、矩形、圆形或路径，所有参数保持完全开放可调；支持「+ 存当前」保存为**跨项目个人样式预设**。
  - 内置「SORA 空镜 · 晴空玻璃模板」三端完整站点与「折线 · 独立书展」示例。
- **高频排版效率工具**：
  - 多选 6 向对齐（左/中/右/顶/垂直居中/底）与 3+ 对象水平/垂直等距分布。
  - 整层全部外观一键复制/粘贴（`Ctrl + Alt + C` / `Ctrl + Alt + V`），一步 `Ctrl + Z` 撤销。
  - 支持静态 HTML/SVG 导入、离线 `.wcp.json` 工程备份、`.wcr.json` 资源包复用及零依赖静态网站 ZIP 导出。

## 本地运行

1. 环境要求：**Node.js 20+**，推荐使用 Chrome 或 Microsoft Edge。
2. Windows 用户直接双击根目录 `START.cmd`，打开控制台显示的本机地址即可离线使用。
3. 命令行启动：
   ```bash
   node app/server.cjs
   ```

## 目录结构

- `app/`：Webcraft 纯静态前端应用与零依赖本地静态服务器（`server.cjs`），可直接部署至 GitHub Pages 或任意静态托管平台。
- `START.cmd`：Windows 一键启动脚本。
- `.github/workflows/pages.yml`：GitHub Pages 自动构建与发布工作流（发布 `app/` 目录）。
