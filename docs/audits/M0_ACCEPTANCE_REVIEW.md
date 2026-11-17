# Webcraft M0 验收报告（复核版）

> 验收日期：2026-11-17
> 审核对象：`mazkosoft/webcraft` / PR #1 / `refactor/m0-baseline` / `ed38a5c2a7005a8689205a816ba85104fd1c0fdb`
> 对照规范：`docs/webcraft-spec/05_ROADMAP_TASK_BREAKDOWN.md` §4、`06_ACCEPTANCE_TEST_MATRIX.md`、`docs/audits/M0_FIXTURE_GUIDE.md`
> 验收方式：由当前助手独立重跑测试和浏览器操作；**不是外部第三方验收，也不是用户实测**。测试使用隔离、临时的 Chrome 浏览器配置，不操作用户已有的浏览器档案。

## 一、结论

**M0 尚不符合全部退出条件，暂不批准标记为“工程/体验验收完成”。**

- 源码、测试基线和 19 条需求映射均有实际证据，三套样例可在真实浏览器访问、导入。
- GUI 交互中发现一项可复现旧版缺陷：导入网页并选中 `h1` 后，修改文字点击“应用”，出现 `Cannot read properties of null (reading 'ancestors')`，修改未提交。
- `TASK-M0-03` 要求的关键操作录屏和完整五个高频卡点的真实观察尚未完成；本轮提供多状态真实截图、CDP 事件和脚本复现，**不能冒充录屏或真人 UX 研究**。
- Firefox 当前未安装/不可定位，明确记为 `BLOCKED`；Chrome 和 Edge 的加载验证已执行。
- 本轮只验收旧版**现状基线**，不把未来 M1–M7 功能未实现直接判为 M0 不通过。

## 二、按任务判定

| TASK-ID | 状态 | 具体证据 | 尚欠内容 |
|---|---|---|---|
| TASK-M0-01 代码审计 | **PASS（事实基线）** | `M0_SOURCE_BASELINE.md` 核查入口、自由画布/HTML 双模型、存储/撤销、预览服务、导出和 CSS 加载链 | 后续 M1 需确定统一模型的具体 ADR |
| TASK-M0-02 三套演示工程 | **PASS** | `tests/fixtures/m0/site-a/`、`site-b/`、`site-c/`；`tests/m0-fixtures.test.mjs` 四项通过；Chrome/Edge 均能打开；Chrome 实际导入 A/B/C | B 的重复导航不等于关联组件；不声称共享组件已具备 |
| TASK-M0-03 GUI 基线 | **FAIL / 待补** | 真实编辑器、项目首页、导入、图层选中和 B/C 场景截图；Chrome 连续交互证据见下文 | 修改文字时报错；关键操作录屏、真实设计师五步观察未完成 |
| TASK-M0-04 测试环境 | **BLOCKED（部分通过）** | Windows Node v24.22.3；`npm.cmd test` **220/220 PASS**；`npm.cmd run build` PASS；Chrome、Edge 三套 fixture 渲染 PASS | Firefox 未检测到；完整跨浏览器 GUI 操作套件未运行 |
| TASK-M0-05 需求映射 | **PASS（初步源码证据）** | `M0_REQUIREMENTS_MATRIX.md` 已覆盖 R-001～R-019，各项按“部分/缺失”标记并附路径，不把规划写成现有功能 | M1–M7 阶段继续更新验证状态 |

## 三、独立重跑的测试结果

### 单元与构建
- `npm.cmd test`：220 个通过，0 失败（返回码 0）。
- `npm.cmd run build`：`Build passed: dist/`（返回码 0）。
- 这只证明当前测试覆盖下没有回归；不代表完整编辑体验通过。

### 真实浏览器（隔离 Profile）

- Chrome：编辑器打开、A/B/C 站点访问；在主界面中关闭文档到首页、新建空白文档均可操作。
- Edge：编辑器打开、A/B/C 站点访问；B 样例两张 SVG 资源正常。
- Chrome 的额外连续操作检查（`node tests/m0-acceptance-browser.mjs`）：
  - **PASS**：首次启动、返回项目首页、空白新建、单文件导入 A、选择图层、文件夹导入 B（3 页、0 张破损图片）、切换到“关于”页面、导入 C 并保持原站脚本默认关闭。
  - **FAIL**：选中 `h1` 之后点击“应用文字修改”，出现运行时错误，文本不更新。
  - **受上一步失败影响**：修改后的文字无法通过“保存→关闭→恢复”与 JSON 备份断言；这些是**依赖性失败**，不能另外推断保存系统普遍损坏。
  - 具体 JSON 结果保存在 `test-results/m0-acceptance/interactive-report.json`；该目录被 `.gitignore` 排除，避免自动提交运行日志。
- Chrome 记录 iframe 沙箱组合 `allow-scripts allow-same-origin` 警告。C 项目外部 JS 默认未启用；**不能仅据警告声称沙箱安全已失败或已通过**。

## 四、缺陷与风险清单

### BUG-M0-01：导入项目后应用文字修改失败（重要）

**复现：**
1. 打开隔离的 Chrome 测试会话，进入项目首页。
2. 通过“导入单个 HTML”选择 `tests/fixtures/m0/site-a/index.html`。
3. 在图层面板选择 `h1 标题`（单击画布文字的第一下可能先选中外部容器，这也是使用习惯待优化点）。
4. 在右侧文字属性输入 `M0 验收测试标题`，点击“应用元素修改”。
5. 观察 `#source-status` 报错：`Cannot read properties of null (reading 'ancestors')`。
6. 预览内仍是 `我的个人主页`；撤销按钮也未因这次操作启用。

**可能根因（尚未通过调用栈最后确认）**：`src/dom-workspace.js` 的 `publishCurrentTarget` 中，`lastSelectionInfo?.selector === selected[0]` 在两者都为 `undefined` 时可能成立，从而对 `null` 的 `lastSelectionInfo.ancestors` 读取属性。须先用调试栈复核，再在单独修复任务中加回归测试。

**建议处理**：在独立修复分支修复上下文为空时的防御判断；回归必须覆盖“选择 h1 → 应用 → 撤销/重做 → 保存 → 重新打开 → 导出”。修复前不允许把文本编辑链路视为正常。

### 其他已证实问题 / 约束

- `M0-RISK-01`：HTML 预览调用 `/api/source-project`，阻碍直接纯静态托管。
- `M0-RISK-02`：自由画布与 HTML 工作区是两套核心文档模型。
- `M0-RISK-03`：同源 iframe 沙箱组合警告，需安全建模和授权边界专项审查。
- `M0-RISK-04`：默认启动绕过项目首页；首页自身存在且可经关闭文档进入。
- `M0-RISK-05`：CSS 样式规则多文件叠加，需 M2 按计算样式证据清理。
- `M0-RISK-06`：Firefox/完整 Playwright E2E 环境尚缺，M0 的跨浏览器和录屏证据不完整。

## 五、五个可能造成设计师卡顿的操作点

> 这是本次源码与操作检查提出的**候选 UX 卡点**，不是通过真实用户调查统计出的“最高频前五”。

1. 第一次进入 Webcraft 直接打开工作区，用户无法先选择项目创建流程。
2. 在 A 样例点击标题区域，第一次选中了父容器，须转到图层面板明确选择子标题。
3. 在标题属性中输入后点击应用出现运行时异常，操作未落地。
4. 右侧同类属性分散于不同模块，复杂对象的调整范围不易识别；需 AT-05 真实 6 状态测试。
5. 导入后的预览依赖临时 Node 服务，并存在脚本权限、安全提示和项目发布之间的概念边界，需明确引导。

## 六、可见证据与复现

- [首屏完整编辑器](m0-editor-startup.png) — 上一轮原始基线
- [项目首页](m0-accept-home.png) — 真实 Chrome 自动化操作后显示
- [A 样例选中外容器时的图层/属性](m0-accept-selected.png) — 真实编辑器截图
- [B 三页网站导入](m0-accept-import-b.png) — 真实浏览器画面
- `tests/m0-acceptance-browser.mjs`：无需安装 Playwright、通过 Chromium DevTools 协议执行检查；当前 **预期报告已知失败**，不会接入默认 `npm test`。
- `tests/m0-browser-probe.mjs`：最小启动与静态渲染检查。
- `docs/webcraft-spec/09_TRACEABILITY_ADR.md`：已登记 ADR-01/02/04 等待设计决策。

## 七、验收处理建议

**PR #1 继续保持 Draft，不立即合并 `main`。** 当前可以作为事实基线阅读和讨论，但不应将 M0 标注为完整通过。

下一项最小任务：修复 BUG-M0-01 并重跑 A 样例编辑/撤销/保存/重开，同时补充录屏/操作路径记录。Firefox 未安装时可正式记录 `BLOCKED` 并安排后续环境补测，但不得虚构结果。
