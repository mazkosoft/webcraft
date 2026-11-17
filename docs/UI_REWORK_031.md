# Homepage Studio 0.31 · 任意 HTML 的入口

0.31 只做一件事：让“改一个已经存在的网页”不必先凑齐整个文件夹。

## 三种入口

| 入口 | 适合 | 行为 |
|---|---|---|
| 打开 HTML 文件夹 | 有 CSS、图片、字体、脚本的完整站点 | 保留目录结构，原有行为不变 |
| 导入单个 HTML | 单文件页面、别人发来的一个 .html、导出的落地页 | 文件按原名进入项目，内联 `<style>`、`<script>`、SVG 原样保留 |
| 粘贴 HTML | 从聊天、文档、浏览器查看源码里复制来的片段 | 保存为 `index.html`，直接进入同一张画布 |

入口出现在三处：首页、打开文档对话框、`Ctrl/Cmd+K` 命令面板（「导入单个 HTML 文件」「粘贴 HTML 源码」）。已有的 `#source-folder`、`#source-open`、`#home-open` 保持不变。

## 单文件导入的真实边界

单个 HTML 里如果写的是 `<link href="style.css">` 或 `<img src="assets/hero.jpg">`，编辑器不会凭空拿到这些文件。页面仍会打开、DOM 仍可编辑、内联样式仍可改；缺失资源会出现在右侧「资源加载诊断」里，列出前 50 条路径。要补齐外部资源，用文件夹导入同一个站点。

这不是限制，而是诚实：单文件能改什么、不能改什么，界面直接说清楚。

## 实现

- `src/source-ui.js`：
  - 抽出 `importProject(entries,name)`，三种入口共用同一套校验、保存、`workbench()` 流程。
  - 新增隐藏输入 `#source-file-input` 与粘贴对话框 `#source-paste`。
  - 首页与打开文档对话框新增「导入单个 HTML」「粘贴 HTML」。
  - 命令面板新增两条文件命令。
- `src/studio-shell.css`：粘贴对话框样式、首页按钮换行。
- `tests/e2e-import-entries.mjs`：单文件导入后能选中图层，粘贴导入后能读到新 DOM，页面零错误。

## 没有做的事

- ZIP 导入还没做（需要浏览器内解压与目录安全校验）。
- 单文件里的相对资源不会自动内联。
- CSS 仍以运行时补丁导出，没有“烘焙回 .css”的选项。

## 回归

36 组浏览器场景（新增 import-entries）与 126 单元、构建、启动器见 `VALIDATION.md` 的 0.31 节。
