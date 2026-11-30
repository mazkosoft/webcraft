# Webcraft 工程交接

2026-11-30。重构已停止。工作树为 feat/m1-integration，HEAD 为 725f70e。交接前有 81 个已跟踪文件被修改、95 个未跟踪路径。全部保留，包含既有工作和新测试。以 Git diff 和实际源码为准。规格在 `spec-v3/`，逐项证据在 [执行台账](docs/webcraft-spec/SPEC_V3_EXECUTION.md)。

## 已实现且有实测证据

| 能力 | 源码及证据 |
| --- | --- |
| 多页面总览和独立母版标签。切页恢复选区和视图，支持跨页原位粘贴。页面分组、改名、地址迁移、设首页及复制删除 | `src/artboard-overview.js`、`src/page-view-state.js`、`src/source-ui.js`、`src/m5-project-ops.js`。Chrome／Edge 母版与导航专项 |
| 从真实页面提取公共版式，按具名正文区映射，支持变体、局部覆盖、引用替换、正文区迁移与撤销 | `src/component-master-draft.js`、`src/source-project.js`、`src/m5-project-ops.js`、`src/source-ui.js`。双浏览器实测和离线 HTML |
| 共享组件按落点插入并选中。项目样式拖到真实对象，可预览完整关联外观或独立背景，支持取消与撤销 | `src/left-dock.js`、`src/source-ui.js`、`src/dom-canvas.js`、`src/site-design.js`。双浏览器拖放及创作专项 |
| HTML 容器嵌套蒙版，反相、停用、来源锚点编辑、取消、撤销、重开及静态导出 | `src/visual-mask.js`、`src/dom-workspace.js`、`src/desktop-workflow.js`、`src/dom-effects.js`、`src/source-project.js`。双浏览器专项与离线截图像素检查 |
| 主页渲染项目封面，基础布局、站点模板 DIY、原画布教学，以及选定场景的 Frame 分合、跨页共享样式与离线输出 | `src/project-covers.js`、`src/basic-layouts.js`、`src/guided-templates.js`、`src/guided-creation.js`、`src/dom-canvas.js`。product-master 专项。仅覆盖该用例场景 |

## 剩余差距与风险

- V01–V40 的台账为 8 项通过、2 项部分通过、30 项无完整逐项结论。未验收项中已有部分实现。V40 的历史回归尚未收口。
- 图 01 工作区已具备独立文档栏、底部设备控制和五尺寸检查。属性层级、工具密度、专业停靠和窄屏交互仍需逐图逐控件验收。直接 Frame 的四种布局、间距、分栏、嵌套、不同尺寸规则及跨断点组合仍缺完整闭环。
- 图 08 资源浏览器仍缺统一类型目录、真实缩略图全覆盖、完整停靠／悬浮与各类型拖放。最新底栏入口、个人库浏览、卡片／列表、缩略图大小、收藏及右键分组已写入源码，仅通过语法与 diff 检查。分组使用浏览器本机存储，创建后需在全部分组中右键归类。缺少改名、删除及分组可发现性验证。相关未验收修改在 `src/left-dock.js`、`src/source-ui.js`、`src/studio-workspace.css`、`src/dom-workspace.js`、`src/m5-ui.js`。
- 蒙版仍缺逻辑图层组、画布直接移动、位置关联／解除和明暗与混合专项。现有 HTML 蒙版使用真实 CSS；逻辑组选层不能直接复用同一 DOM 元素作为作用域。
- `source-ui.js` 和 `dom-workspace.js` 同时承担工作区挂载、选区、iframe 消息和事务协调。跨页或预览重载时需警惕旧消息与选区时序。外观变更同时经过原样式、断点覆盖、编辑器补丁与静态编译，改动需核对三条路径的行为与历史一致性。多层 CSS 规则叠加也增加了视觉回归风险。

## 启动与已有测试

- Node.js 20 或更新版本。双击根目录 `启动编辑器.bat`，或在根目录运行 `npm start`（同入口的开发命令为 `npm run dev`）。按终端显示的地址打开。
- 构建 `npm run build`，单测 `npm test`，默认双浏览器 GUI `npm run test:e2e`，启动器 `npm run test:launcher`。专项可在 PowerShell 设 `$env:STUDIO_SUITES='v3-master-document,v3-left-dock,v3-masks'` 后运行 GUI 命令。历史回归用 `$env:STUDIO_SUITES='legacy'`。若未安装本地 Playwright，设 `STUDIO_PLAYWRIGHT` 指向实际 Playwright 模块目录。需要 JSZip 的旧专项可设 `NODE_PATH` 指向包含它的 node_modules。
- 已留存真实结果。构建检查 163 个模块（`masks-build.log`），全量单测 543/543（`resource-drop-unit.log`），默认 GUI Chrome 和 Edge 各 67/67（`final-gui.log`）。这些是较早工作树的结果。后续双浏览器专项通过见 `resource-drop-final.log`、`masks-and-master-regression.log`、`style-drop-chrome.log`、`style-drop-edge.log`。以上日志均在 `test-results/spec-v3/`，不覆盖最新资源浏览改动。
- 历史全量回归未通过（`final-legacy.log`）。记录包括 JSZip 解析问题、旧界面定位和启动假设。启动竞争已单独复测通过（`startup-import-rerun.log`）。不能据此判定其余历史失败均来自用例。此次交接没有重跑测试。

## 恢复开发后的三个优先项

1. 收口图 01／08 和直接 Frame 工作流。重点检查 `src/left-dock.js`、`src/workspace-layout.js`、`src/studio-workspace.css`、`src/dom-workspace.js`、`src/dom-canvas.js`。先补可发现的资源分组操作和真实分类预览，再补界面与拖放缺口。
2. 补齐蒙版的逻辑组作用域、直接操作与关联语义。涉及 `src/visual-mask.js`、`src/dom-canvas.js`、`src/dom-effects.js`、`src/source-project.js`、`src/native-export.js`，同步扩展 `tests/e2e-v3-masks.mjs`。
3. 开发收口后统一验收。用 `tests/e2e-suite.mjs`、`tests/e2e-product-master.mjs` 和 V01–V40 台账逐条核对。先分清依赖、过期用例和真实产品回归，再复验保存重开、撤销重做、独立静态产物及五尺寸表现。记录真实浏览器证据，单列真人设计验收。
