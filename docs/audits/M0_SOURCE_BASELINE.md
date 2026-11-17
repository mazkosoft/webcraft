# M0｜Homepage Studio 0.44 → Webcraft 实际工程基线

> 审查基线：`f269e3516c4bd658f454074092bcf69a3b936e11`（`main` 和 `refactor/m0-baseline` 起点）
> 日期：2026-11-17；环境：Windows / Remote Desktop Commander / Node.js v24.22.3
> 对应：TASK-M0-01 / TASK-M0-03 / TASK-M0-04；本报告不是“新 Webcraft 已完成”的证明。

## 1. 可复核的运行方式

- `npm.cmd test`：基线 216/216 通过，0 失败（加入 M0 测试后应重新执行）。
- `npm.cmd run build`：通过；`scripts/build.mjs` 主要执行 JS 语法校验和文件复制，**不等于完整浏览器验收**。
- `npm.cmd run dev`：`scripts/server.mjs` 默认监听 `127.0.0.1:4173`。
- Chrome 本地已安装；Edge 本地已安装；本轮未发现 Firefox；`playwright`、`playwright-core`、`puppeteer` 未在项目 Node 模块解析路径中安装。
- 无依赖浏览器诊断：启动服务器后运行 `node tests/m0-browser-probe.mjs`；自定义端口可设置 `WEBCRAFT_TEST_URL`。截图和状态报告生成到被 `.gitignore` 排除的 `test-results/m0-baseline/`。
- 真实编辑器初始 GUI 截图：`docs/audits/m0-editor-startup.png`（由真实 Chrome CDP 生成的基线，不是设计稿）。

## 2. 运行架构与明确边界

| 关注面 | 现有真实模块 | 事实 / 缺口 |
|---|---|---|
| 启动入口 | `index.html` → `src/app.js:init()` → `src/source-ui.js` | `legacy=1` 以外默认隐藏旧 `#app`，调用 `start-workbench`，直接打开 HTML 设计器；项目首页并非默认界面 |
| 旧自由画布 | `src/model.js`、`src/scene.js`、`src/canvas.js`、`src/studio.js` | 独立的项目/节点模型及 `History` |
| HTML 设计器 | `src/source-ui.js`、`src/source-project.js`、`src/dom-canvas.js`、`src/dom-effects.js` | 以源文件和补丁为核心；与旧自由画布仍不是单一工程模型 |
| 选择上下文 | `src/design-session.js` | 统一的是选择目标显示契约；源代码注释明确尚未合并编辑器文档格式 |
| 保存/历史 | `src/storage.js`、`src/history-journal.js`、`src/source-history-operations.js` | 各工作区具有独立历史与本地存储流程；必须分别测数据一致性 |
| 工程归档 | `src/native-project.js`、`src/zip.js` | 已有草案 ZIP 工程，`source/` + `site/` + 清单；不能等同目标统一项目格式全面完成 |
| 静态导出 | `src/native-export.js`、`src/source-project.js`、`src/export.js` | 存在静态优先和兼容运行时导出；复杂功能是否可靠需逐项走通 |
| 浏览器预览 | `src/source-ui.js:refresh()`、`scripts/server.mjs`、`scripts/source-server.mjs` | HTML 预览依赖 POST `/api/source-project`；直接 GitHub Pages 静态部署不能提供此接口 |
| 工作区停靠 | `src/workspace-layout.js` | 已有标签、堆叠、图标化、浮动、保存工作区代码；未完成真实手感验收 |
| 右侧属性 | `src/inspector-sections.js`、`src/source-ui.js`、`src/appearance-panel.js`、`src/design-workflow.js` | 入口叠加、属性层级和命名尚未通过 AT-05/17 的设计师验收 |
| 外观 / SVG | `src/appearance-model.js`、`src/drawing.js`、`src/path-edit.js`、`src/gradient-presets.js` | 已有部分基础能力，不代表完整外观/组件共享系统 |

## 3. 现有 UI/CSS 基线

- `index.html` 顺序加载 11 个 CSS 文件，从 `styles.css` 到 `design-workflow.css`。
- 后加载的 `design-workflow.css` 已超过 52 KB，且存在属性面板相关规则；`studio-shell.css`、`desktop-ui.css`、`theme.css` 等也包含同类选择器。**出现相同选择器不等于规则一定冲突**；M2 必须对实际计算样式、响应式和覆盖链作专项验收。
- 真实 Chrome 首屏：`#app.hidden === true`、`dialog.source-full[open] === true`，标题仍为 Homepage Studio。
- 启动时自动建立编辑文档，项目首页未先让用户选择新建或打开，与 R-014 目标不一致。
- GUI 截图记录的是当时的真实表现，不能作为 M2 完成证据。

## 4. 风险与不可忽略的技术问题

| ID | 证据 | 风险 / 下一步 |
|---|---|---|
| M0-RISK-01 | `src/source-ui.js:refresh()` 调用 `/api/source-project` | 静态托管目标与服务器依赖不一致；M1 需架构决策和迁移，禁止直接删除服务端实现 |
| M0-RISK-02 | `src/app.js` 的旧节点文档 vs `src/source-project.js` 的文件/补丁文档 | 两套核心状态并存；必须先有迁移样例和回滚路线，再移除旧系统 |
| M0-RISK-03 | `src/source-ui.js` 中画布 iframe 声明 `sandbox="allow-scripts allow-same-origin"` | Chrome 记录多次沙箱警告；需审计预览文档的同源性、脚本授权及隔离，不据此单独宣称已有漏洞 |
| M0-RISK-04 | 初始 UI 跳过项目首页 | 与已确认 R-014 不符，建立入口设计验收 |
| M0-RISK-05 | 多份样式的逐层覆盖 | 需 M2 样式所有权清理，禁止再叠加一份全局覆盖层 |
| M0-RISK-06 | Playwright 项目依赖缺失、Firefox 未装 | 完整 GUI 交互与跨浏览器验收不能标为通过；CDP 启动截图只覆盖部分 L2 |

## 5. 本轮可以证明的与尚不能证明的

**已经证明**：Windows 上能运行 Node 测试与构建；现有源码和 10 份规范可访问；Git 分支独立；Chrome 能在真实浏览器中启动编辑器；三个测试站点的资源可以通过本地开发服务器访问（详见 `M0_FIXTURE_GUIDE.md`）。

**尚未证明**：用户从画框到导出完成真实设计任务；项目导入/保存/重新打开/导出的端到端无损；共享组件跨页联动；Firefox/Safari 兼容；浏览器沙箱安全；最终用户对 PS/AI 工作流的主观易用性。

## 6. M0 完成口径

M0 的代码、需求与运行事实可由本目录材料追踪，但 TASK-M0-03 所需完整交互录屏和 Firefox 全覆盖仍待补；`M0_REQUIREMENTS_MATRIX.md` 不能把“部分实现”写为“验收通过”。未决架构事项继续在 `09_TRACEABILITY_ADR.md` 记录，任何新架构迁移需先做小范围验证。
