# Webcraft R2-A 第一段：快速属性栏直达 CSS 来源（2026-11-21）

状态：已实现并通过构建、单元及 CSS 来源专项浏览器测试；**R2-A 尚未整体完成；R2–R6 不可标记完成。**

## 原因与设计决策
以往需要通过顶层「样式来源」入口，再在技术面板里选择属性，无法从当前画布属性字段直接了解 CSS 来源和影响范围。沿用已有 `createStyleProvenance`、`structureInspector.reveal(property)`、实际浏览器计算结果和共享样式写回，不增加第二套 CSS 写入机制。

## 已交付
- `src/context-properties.js`：在快捷属性栏常见 CSS 字段（宽、高、不透明度、字体、字号、圆角、横纵间距）旁加入语义明确的「源」按钮；支持键盘焦点与可访问性标签；当无选择、多选、锁定或正在编辑路径/图片内容时禁用；根据原有的 `quickFieldsFor` 条件隐藏整组。
- `src/dom-workspace.js`：把快捷栏的属性名直接传递到既有 `structureInspector.reveal(property)`，统一使用现有来源检测、共享规则入口、断点覆盖移除与历史操作。
- `src/design-workflow.css`：中性深灰紧凑辅助控件；不更换原版图标。
- `tests/e2e-s3-style-provenance.mjs`：在真实双页共享 CSS 项目中，增加从快捷属性栏直接打开字号来源、检查浏览器计算值、切回颜色来源的浏览器操作断言。保留原本来源/局部覆盖/断点撤销重做/跨页共享 CSS 测试。

## 验证记录
- `node scripts/build.mjs`：149 JS 模块，PASS。
- 定向单测（quick-properties、style-provenance）：6/6，PASS。
- `node --test --test-concurrency=1 tests\*.test.mjs`：510/510，PASS（`test-results/audit-r2-manual-unit.log`）。
- CSS 来源 E2E `tests/e2e-s3-style-provenance.mjs`：三组完整操作 PASS，含新增快捷来源入口（使用 48235 端口上的独立预览服务）。
- 完整画布 GUI 回归：67/67，PASS，`test-results/audit-r2-manual-browser.log`。

## 重要限制与后续 R2 工作
当前是改善 CSS 来源入口的最小可复用切片，并未完成以下高风险广度：
1. 选择属性时立即显示「本对象 / 共享 / 变量 / 断点」的就地作用范围，而非通过技术面板；需要准确可计算的共享匹配数量与保守处理复杂 CSS 层叠。
2. 用户直接在属性控件中选择「只改这个 / 改共享 / 改变量」的单事务写回与预览。
3. 对象稳定 ID 的统一契约、导入 HTML 改写与冲突恢复；并非简单迁移现有补丁键。
4. R3 响应式多视口、R4 组件与交互、R5 引导任务引擎、R6 架构性能。
5. Codex CLI 运行本轮 R2 全面开发任务时遇到 **usage limit**，提示当地时间 04:19 之后重试。此次完整 R2 开发由 Codex 执行失败，不能宣称已自动完成。

## 保护和回退
修改前备份至 `M:\git clone\webcraft-r2a-scope-rollback-20261121`，包括对应 src 文件及测试。工作树其他未提交改动保留；没有 commit、push、部署或清理。当前文档为新的未跟踪文件，不属于现有发布网站资源。

## 后续联动改进（2026-11-21）

- 常用字段的「源／来源」在参数旁打开浮层，并复用已有的计算值、声明来源、变量跳转和覆盖重置。支持直接写入当前对象或当前宽度档的覆盖。能确认匹配来源时，从同一处进入共享规则并预填对应参数。复杂层叠仍凭实际计算值和可读候选说明。
- 容器选中时，快捷栏可调整宽度行为。随内容收缩使用 CSS fit-content，宽度上限以当前尺寸为基准，铺满可明确解除最大宽度。沿用现有布局意图、影响范围和撤销处理。
- 手机宽度下在全尺寸范围改宽度等属性，只把变化字段写入基础 CSS。修复了侧栏编辑会把手机单栏抄回桌面的情况。局部编辑同时保留其他对象的断点覆盖。
- 视口边缘拖动保留原缩放和左边缘位置。方向键按 1 px 调整，Shift 按 10 px，Esc 回到拖动前宽度。
- 双页项目验收覆盖局部修改与共享修改、来源变量、断点复位、撤销重做、保存重开及静态 ZIP。整站引导专项验证在手机预览调整已有网格宽度后，切回桌面仍为三栏。
- 验收证据：test-results/r2-current-source.log、r2-current-guided.log、r2-current-edge.log、r2-current-structural.log、r2-current-ux.log、r2-property-scope.png。
- 宽度控制是单画布直接预览。并排断点、组件内容插槽和对象身份整体迁移属于后续改造范围。

最终验收通过。构建检查 149 个 JavaScript 模块，514/514 项单元测试及 67/67 项完整浏览器回归通过。Chrome 与 Edge 各通过 9 项建站专项。Chrome 另通过对象 CSS 来源和双页导出、窄窗口浮层及 S1/S2-A/S2-B 布局专项。最终日志为 test-results/r2-current-build-final.log、r2-current-unit.log、r2-current-browser-final.log。原版图标无差异，Git HEAD 仍为 725f70e。
