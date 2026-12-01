# E2a · 外观面板填充/描边速览，待总负责人验收

基线 `7ebd8ec3feadd6c88289e854b64df59380f0a6ae`。需求 UI-02、UI-03、UI-07、E-04；参照[提案 08 §09 主界面](../../../spec-v3/visual/approved/01_网页设计主界面.png)的视觉层级。更改外观控件排版，不改网页样式、交互、数据格式或预览的修改范围。

前后都在 Linux Chromium 151，浏览器 100%、DPR 1，同一个 ART STUDIO `index.html / #card`，画布适应窗口。各图仅转换 WebP，不修改画面。运行 `WC_URL=http://127.0.0.1:4173 WC_OUT=/tmp/e2a node qa/evidence/e2a/capture.cjs`（已有本地服务、Playwright、输出目录；或设 STUDIO_PLAYWRIGHT）。窗口字体声明 Segoe UI / Microsoft YaHei UI，中文实际回退 Noto Sans CJK SC。

| 场景 | 前 | 后 |
|----|----|----|
| 1280 默认停靠 | [前](before/1280-docked.webp) | [后](after/1280-docked.webp) |
| 1280 附加窄停靠（真实拖动至 249 CSS px） | [前](before/1280-narrow-docked.webp) | [后](after/1280-narrow-docked.webp) |
| 1440 默认停靠 | [前](before/1440-docked.webp) | [后](after/1440-docked.webp) |
| 1920 默认停靠 | [前](before/1920-docked.webp) | [后](after/1920-docked.webp) |
| 1280 浮窗 | [前](before/1280-floating.webp) | [后](after/1280-floating.webp) |

- 漆色区 121→103 CSS px。真正的输入仍为 28 px 高。短标题、数值、单位各分一列；248–249 px 面板下，底色输入约 39px、描边输入约 36px，窗口内容 251→249px，没有横向溢出。保留精确 CSS 单位编辑、画布实时结果、来源按钮、键盘进出，避免通过隐藏控件换空间。
- 窄停靠中，四角图上移 18 CSS px（y676→658），可见第一排；四角下排和描边线型仍要向下滚动。1440 停靠和独立浮窗也整体上移 18 px。[测量前](before/metrics.json) · [测量后](after/metrics.json)。下一小批处理四角图与线型/详细入口在窄窗中的顺序和滚动，不把此版当最终视觉。
- 源码：`src/appearance-panel.js` 仅组织和标注两项已有输入；`src/workspace-ui-v3.css` 用完整宽度、同角色控件样式替换旧的双行及覆盖，精确单位按钮保留。`tests/e2e-v3-ux-integration.mjs` 新增真实拖窄、位置/高度/空间断言、打开精确单位并 Escape 复原。原实现实际失败：121px 超限，槽位与标签不分、边界溢出；修改后该专项通过。
- 实际本地 Chromium 四专项 `v3-ux-integration`、`appearance-source-placement`、`s3-style-provenance`、`approved-workbench` 全过（含实时值、撤销、共享样式、来源和响应式）；候选的托管 CI 独立验收。基线 E1 的 Windows 72/72 × 2 不等于 E2 Windows。此批未部署，未签视觉。
