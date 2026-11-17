# Webcraft M0｜PR #2 合并后回归验收

> 复核日期：2026-11-17
> 仓库：`mazkosoft/webcraft`（私有）
> 测试提交：`908f53530a9c45fa96cbdf7dfca9f64d847efa20`
> 当前开发分支：`refactor/m0-baseline`（`main` 未修改）
> 关联 PR：[PR #1（M0 开发基线）](https://github.com/mazkosoft/webcraft/pull/1)、[PR #2（BUG-M0-01 修复，已合并到开发分支）](https://github.com/mazkosoft/webcraft/pull/2)

## 1. 验收总判定

**M0 工程事实基线：PASS（可以用作下一阶段 M1 的技术起点）。**

**M0 的完整 GUI / 人类可用性签收：PENDING，不得标记为全部通过。**

说明：M0 退出条款要求缺陷和风险可追踪、A/B/C 样例可启动、ADR 未决项已登记，这几项均已建立证据。TASK-M0-03 所要求的连续录屏、五步真实用户焦点观察尚未提供；Firefox 范围已记录为受环境阻断。根据 `06_ACCEPTANCE_TEST_MATRIX.md`，自动化 L0–L2 成功不等于 L3 的真实用户验收。

## 2. 修复项与代码审查

| 项目 | 状态 | 证据 |
|---|---|---|
| BUG-M0-01 空选择读取 `null.ancestors` | **PASS：已合并** | `src/designer-context.js` 中 `selectionAncestors`；`src/dom-workspace.js` 使用该规则 |
| 代码审查 | **PASS（限定范围）** | PR #2 差异核对；只修改编辑上下文与测试，不触及旧项目格式和双引擎迁移 |
| 代码同步 | **PASS** | 本地 `HEAD=908f535...`，与远程开发分支合并提交一致，`main` 不变 |
| 测试工具修正 | **PASS** | `tests/m0-acceptance-browser.mjs` 使用真实鼠标命中及滚动；结束前尝试关闭文档释放预览会话 |

注意：上述“审查”由开发流程中的 AI 执行；尚未由独立第三方审阅或真实用户签收。

## 3. 合并后重新执行的证据

| 测试范围 | 状态 | 可复核结果 |
|---|---|---|
| Windows Node.js 单元测试 | **PASS** | `npm.cmd test` → **222/222**，0 fail，退出码 0 |
| 构建 | **PASS** | `npm.cmd run build` → `Build passed: dist/`，退出码 0 |
| Chrome 真实 GUI | **PASS** | `node tests/m0-acceptance-browser.mjs` → **15/15** |
| Microsoft Edge 真实 GUI | **PASS** | 使用 `WEBCRAFT_CHROME` 指向 `msedge.exe` → **15/15** |
| 静态网站 ZIP | **PASS** | 将 `test-results/m0-acceptance/index-edited.zip` 解压；`index.html` 包含 `M0 验收测试标题` |
| Firefox | **BLOCKED** | Windows 当前无法定位 Firefox；未运行，不得推断兼容 |
| 真实设计师五步操作 / 焦点观察 | **NOT_RUN** | 待人工执行 [M0 人工体验检查](M0_HUMAN_UX_CHECKLIST.md) |
| 连续视频录屏 | **NOT_RUN** | 已有真实 Chrome/Edge 状态截图和脚本记录，但尚无连续操作视频 |

合并后跑的浏览器操作覆盖：默认进入编辑器、关闭回首页、新建空白文档、导入 A、点选/通过图层定位标题、修改文字、撤销/重做、保存关闭恢复、下载并重导入 JSON、导出严格静态 ZIP、导入 B 的三页及切页、导入 C 并验证外部脚本默认关闭。

截图：`docs/audits/m0-fix-edited-edge.png` 与 `docs/audits/m0-fix-export-edge.png`；原始连续事件报告位于被忽略的 `test-results/m0-acceptance/interactive-report.json`，独立验收可按脚本重新生成。

## 4. 仍然存在的事实、风险和不通过范围

| ID | 结论 | 后续处理 |
|---|---|---|
| M0-RISK-01 | HTML 预览仍依赖 `/api/source-project` 与 Node.js | M1 静态化架构设计；不能称 GitHub Pages 无后端可用 |
| M0-RISK-02 | 旧自由画布与 HTML 工作区存在两套模型与历史 | M1-01/02 定义统一模型与事务，迁移前保留原件 |
| M0-RISK-03 | 同源 iframe 使用 `allow-scripts allow-same-origin` 的警告未审计完成 | 安全模型专项；C 的脚本默认禁用不代表整体安全通过 |
| M0-RISK-04 | 初次打开仍直接进入工作区、跳过项目首页 | M6 / R-014 设计目标，**未修复** |
| M0-RISK-05 | 多 CSS 文件可能覆盖同类属性面板规则 | M2 检查实际计算样式与交互一致性 |
| M0-RISK-06 | Firefox 未安装、部分跨浏览器与 L3 实测缺失 | 后续补测与真实设计师验收 |
| M0-RISK-07 | 预览服务最多保留 8 个会话，闲置回收 30 分钟；异常关闭可能占满 | 当前浏览器测试清理会话只解决测试误报，不代表服务端问题根治 |

## 5. 对独立验收者的复核指令

1. 从 `908f53530a9c45fa96cbdf7dfca9f64d847efa20` 检出，确认 Git 工作区干净。
2. 运行 `npm.cmd test` 和 `npm.cmd run build`。
3. 启动 `npm.cmd run dev`，在另一个终端运行 `node tests/m0-acceptance-browser.mjs`；对 Edge 设置 `WEBCRAFT_CHROME`。
4. 打开 FIX-A/B/C 文件、截图与 `M0_FIXTURE_GUIDE.md`；检查项目/图层/右侧属性/撤销/保存/重开/导出。
5. 确认纯静态 ZIP 的 `index.html` 包含修改后的标题，而不仅是存在下载文件。
6. **严格区分** `PASS`、`FAIL`、`BLOCKED`、`NOT_RUN`，不得把“未测试”写为“通过”。
7. 最后安排真实设计师执行 [五项人工体验测试](M0_HUMAN_UX_CHECKLIST.md)，在其签收之前不把 M0 标成 L3 体验通过。

## 6. 向 M1 交接的明确边界

下一阶段首先处理 `TASK-M1-01/M1-02` 和 `ADR-01/02/04`：统一文档与稳定 ID、命令事务、保留旧版转换/回退，不可在没有往返迁移样例的情况下删除旧工作区。

**本报告是合并后技术回归结论，不是 Webcraft 2.0 产品发布验收书。**
