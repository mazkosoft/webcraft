# M0｜AI 开发与独立验收交接

> **状态更新（2026-11-17）：** M0 工程事实基线在合并提交 `908f535` 上复验通过；完整 L3 人工体验与连续录屏尚未完成。最新结果请以 [M0_POST_MERGE_ACCEPTANCE.md](M0_POST_MERGE_ACCEPTANCE.md) 为准，下文原始基线信息保留作历史对照。不得将基线截图/静态样例当作 Webcraft 1.0 完成证据。

## 已处理

- TASK-M0-01：核心双引擎、保存/历史/导出、CSS 加载链及静态运行依赖审计。见 `M0_SOURCE_BASELINE.md`。
- TASK-M0-02：增加固定测试输入 A、B、C 及 `tests/m0-fixtures.test.mjs`；由浏览器探针独立载入并截屏。
- TASK-M0-03：成功从真实 Chrome CDP 获取编辑器首屏截图和状态；**尚欠完整操作过程录屏和设计师手感评价**。
- TASK-M0-04：在 Windows 本地实际测试，记录 Node、Chrome、Edge、Firefox/Playwright 受限范围。
- TASK-M0-05：`M0_REQUIREMENTS_MATRIX.md` 将 R-001 至 R-019 逐一对应当前证据。

## 本轮禁止的结论

- “工作区 UI 已达到 Photoshop/Illustrator 操作标准”——未验收。
- “静态 GitHub Pages 可直接运行完整 Webcraft”——已有 `/api/source-project` 依赖。
- “自动迁移所有外部 HTML/CSS/JS”——不存在该保证。
- “216/216 测试通过，因此全部功能完成”——单元测试仅覆盖其断言。

## 尚未解决的阻断

1. **ADR-01**：统一模型方案尚未确认。先建立可迁移的样例，避免删掉旧画布。
2. **ADR-04**：原生工程历史与存储策略需要跨会话/导出往返验证。
3. **iframe 安全**：明确可信脚本预览与不可信导入的实际同源边界。
4. **GUI 自动化**：需要可维护的真实操作场景测试；本轮已新增无依赖 CDP 渲染探针，但不等于完整 Playwright e2e。
5. **R-014 项目首页**：在现有程序中已经有页面代码，但入口被直接打开编辑器覆盖。

## 下一位开发 AI 的可执行任务建议

先做一个完整纵向切片：围绕 M1-01/M1-02，制定统一可编辑 Site/Page/Object ID 与单一事务模型的最小合同；通过 A 和 B 建立导入、画框、保存、重开、导出闭环。**不要直接删除旧引擎**。任何可见入口改变先和 02 UI 规范的交互合同对照，再验证 AT-10/AT-18。

## 独立验收者检查清单

- 从对应 Git SHA checkout，不信任开发者文字结论。
- 执行 `npm.cmd test`、`npm.cmd run build`、`node tests/m0-browser-probe.mjs`。
- 验证屏幕截图确为运行编辑器而非静态原型。
- 分别打开 A、B、C，并按 `M0_FIXTURE_GUIDE.md` 做 GUI-A/B/C。
- 报告每项 `PASS / FAIL / BLOCKED / NOT_RUN`，不能把“未检查”算通过。
