# 当前任务：UX05 统一窗口系统验收

**仅验收；不要重构或改产品源码。** 首先读取 `COLLABORATION.md`、`UX05_RESULT.md`、`spec-v3/02_UI界面规范.md` 中 UI-01/UI-02/UI-05，以及 V08。

- 从 `origin/dev/chatgpt` 的最新确切提交建立独立 worktree；在报告中记录完整 SHA。原 `M:\git clone\webcraft` 工作树不能被覆盖。
- 优先读取对应 SHA 的 Actions 构建、单测、Chrome 定向 E2E 日志及截图；若没有可用结果，使用此前可工作的 `STUDIO_PLAYWRIGHT` 配置运行：
  ```powershell
  $env:STUDIO_SUITES='ux05-docking,v3-left-dock'
  npm run test:e2e
  ```
- 专项验收：默认上组页面/资源/样式，下组图层/路径；资源独立拖出、悬浮移动、调整尺寸、跨侧组合、拆分、取消、关闭/恢复、状态持久化；底部资源按钮指向同一真实资源视图；资源浮动后仍能正常拖到画布；窄屏与焦点模式、旧左栏路径编辑回归。Chrome 与 Edge 有条件时均验证。失败要区分旧测试选择器、时序和实际产品缺陷。
- UX05 已知未完范围：多个浮动窗口的标签组合、整体组拖动、右侧独立专业窗口，以及 UX04 其他缺陷。不要标 V08 完全通过，不把既知缺口当作新任务实施。
- 在 `qa/codex` 分支追加 `qa/results/<被测完整SHA>/AUDIT.md` 及必要截图，正常推送。只提交报告，不合并开发分支，不修改代码，不部署；不运行全部 V01–V40。
