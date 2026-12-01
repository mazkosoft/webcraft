# E2 · 外观面板工程收口，待总负责人视觉验收

参照 UI-02/03/07、E-04，[提案 08 §09 主界面](../../../spec-v3/visual/approved/01_网页设计主界面.png)。本表对比 E2 最初基线 `7ebd8ec3feadd6c88289e854b64df59380f0a6ae` 与含本报告的最终 E2 候选，同一 ART STUDIO 作品卡片、同工作台、同 CSS 尺寸、Chromium 151 / Linux 中的 Noto Sans CJK SC、浏览器 100%、DPR 1，画布按窗口适应；不是 Windows 字体或视觉签字。使用[同一复现脚本](../e2a/capture.cjs)。原图只转换 WebP。无需部署或公开项目。

| 条件 | E2 前 | E2 后 |
|---|---|---|
| 1280×720 默认停靠 | [前](before/1280-docked.webp) | [后](after/1280-docked.webp) |
| 1280×720，右栏实拖至 249px | [前](before/1280-narrow-docked.webp) | [后](after/1280-narrow-docked.webp) |
| 1440×900 默认停靠 | [前](before/1440-docked.webp) | [后](after/1440-docked.webp) |
| 1920×1080 默认停靠 | [前](before/1920-docked.webp) | [后](after/1920-docked.webp) |
| 1280×720 实际浮窗 | [前](before/1280-floating.webp) | [后](after/1280-floating.webp) |
| V3 测试夹具，同选区，聚焦描边线型（E2b→E2c） | [前](before/1280-keyboard-focus.webp) | [后](after/1280-keyboard-focus.webp) |
| V3 测试夹具，同选区，编辑右上圆角（E2a→E2b） | [前](../e2b/before.webp) | [后](../e2b/after.webp) |

- E2a：保留叠色块、渐变条、来源与原数值（填充不透明度 / 描边宽度），把标签、值和单位放入独立位置；区块 121→103 CSS px，实测窄栏不再横向溢出（2→0px）。
- E2b：每个角保留 28px 数值框；点击原单位按钮时借用整组宽度，窄栏实际输入约 24→145 CSS px，支持长 CSS 值、Enter 提交和 Escape 全量保留原值。
- E2c：原有原生线型移到描边宽度之后、四角之前，无重复按钮；在 1280 窄栏由 y742 移到 y651，并能完全露出，未减小点击高度（28px）。四角/多层背景可用滚动和键盘继续进入；249px 矮栏**没有**强行把所有精细控件同屏压小。常规 1440 面板和浮窗可显示摘要和四角。现有多层背景入口显示实际层数，不打开也能区分 0/1 或更多层；不牺牲复杂来源保护。
- [前](before/metrics.json) / [后](after/metrics.json) 是实际 DOM 度量。生产改动 `src/appearance-panel.js` 和 `src/workspace-ui-v3.css`，改排版和可访问标题，不改变 CSS 写入、来源、历史、文件格式或渐变/描边定义。
- 新增 `tests/e2e-v3-ux-integration.mjs` 的鼠标和键盘验证：旧版线型在圆角之后、断言失败；候选焦点可命中、ArrowDown 写入，Undo 还原且保留右上角 2rem；多层摘要存在、原入口可展开。完整独立 Chromium 五套（集成、来源按钮、批准工作台、真实外观/导出、样式溯源）通过，构建校验 170 模块。Windows 全表原测试 `tests/blank-canvas-ui.mjs` 增加同一 1280 PX 真点击和紧凑排列断言；本地 Linux 跑过，对同 SHA 的 Windows Chrome/Edge 和 Linux 开发检查以后以托管终态为准。
- 用户指示 E2 交付与汇报后暂停，不开始 E3。不标记视觉签字、不部署。
