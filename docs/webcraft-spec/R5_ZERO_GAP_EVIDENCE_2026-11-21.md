# R5 引导间距判定：合法零值

本次是 R5 的局部修复，不代表 R2–R6 完成。

- 修改 `src/guided-creation-model.js`：CSS 的 `gap: 0` 和 `gap: 0.0` 是合法的无单位零长度，原先的 px-only 识别把它们误判为未修改间距。现在接受单位零与 px 数值，但仍拒绝无单位非零、负值与非法单位；保留已有 longhand 覆盖和浏览器测量优先的判断。
- 修改 `tests/guided-creation.test.mjs`：新增零值合法性与非法数值断言，不移除旧测试。
- 定向测试 8/8 PASS：`test-results/automation-r5-zero-gap-target.log`。
- 构建 PASS（151 JS 模块）：`test-results/automation-r5-zero-gap-build.log`。
- 全量单测日志：`test-results/automation-r5-zero-gap-units.log`（结果须以日志末尾为准）。
- 浏览器专项 `tests/e2e-guided-creation.mjs` 未能运行测试：本地 Node 无法解析 `playwright`，`MODULE_NOT_FOUND`，见 `test-results/automation-r5-zero-gap-browser.log`；不得记作 GUI 通过。
- 未执行 reset、clean、commit、push、部署；现有未提交修改保留。R2–R6 仍需继续实现与验收。
