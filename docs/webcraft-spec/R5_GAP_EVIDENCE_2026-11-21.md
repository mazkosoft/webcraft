# R5 引导式布局：间距判定小切片（2026-11-21）

状态：局部修复，不代表 R5 或 R2–R6 完成。

- 发现 `guideFacts` 原来用 `parseFloat` 判断间距，并以原始字符串比较 `24px`，会把 `24.0px`、`24PX` 错算成已完成，也会把 `30bananas` 这类无效值算作完成。
- 修正 `src/guided-creation-model.js`：仅将明确合法的 px 数值与 24px 比较，容差 0.001px；非法值不计为完成。
- `tests/guided-creation.test.mjs` 新增 6 个等价/无效值及有效 30px 的回归断言。
- 本轮定向单测 6/6 PASS；构建 PASS（151 JS 模块）；全量单测 520/520 PASS，日志 `test-results/automation-r5-gap-unit.log`。
- 尝试 `node tests/e2e-guided-creation.mjs`，因本机未解析到 `playwright` 包而失败（MODULE_NOT_FOUND），见 `test-results/automation-r5-gap-browser.log`；没有声称浏览器回归通过。
- 已知限制：`rem`、`em`、CSS 变量、`calc()` 等合法表达式暂不能通过这条简化的 px 判定，未来必须在真实渲染宽度下通过 computed style 判断，而非把字符串匹配当作网站质量证明。
- 未执行 reset、clean、commit、push 或部署。保留现有工作树其他修改。

## 2026-11-21 16:02（本地）后续：CSS 间距轴覆盖修复

- 发现旧判定把 `gap:30px;row-gap:24px;column-gap:24px` 误判为已修改间距，虽然两个轴实际都被 longhand 覆盖为 24px；也无法识别 `gap:24px 32px` 第二个轴。
- `src/guided-creation-model.js` 现在根据 CSS gap shorthand 的 row/column 顺序和 longhand 覆盖选择有效轴；若浏览器测量可用，继续以 measuredGap 为准。
- `tests/guided-creation.test.mjs` 新增覆盖顺序、两个轴简写及无变化的回归测试，定向 8/8 PASS。
- 构建与全量单测已启动，完成状态以 test-results/r5-gap-shorthand-unit.log 和构建命令实际结果为准；GUI 尚未验证，不可声称 R5 或 R2–R6 完成。
- 所有既有未提交改动保留；无 reset/clean/commit/push/部署。

- 本次构建实际 PASS：151 JS 模块。全量单测实际 FAIL（退出码 1），日志 `test-results/r5-gap-shorthand-unit.log`；失败在 `tests/m5-ops-pack.test.mjs:127`，`M5 local style edits on a linked instance survive unrelated master updates`，组件实例 `componentRef.overrides.css` 为 undefined。该 M5 失败与本次 R5 间距解析修改不在同一模块，必须独立定位并修复后才能验收。GUI 尚未执行。

## 2026-11-21 M5 linked instance style regression fix
- Fixed `src/m5-component-model.js` sync path: before refreshing a master, record direct local edits for supported component override properties (`height`, `background-color`, `color`, `font-size`) into `componentRef.overrides.css` when they differ from the previous master. Preserve explicit overrides and unrelated CSS declarations.
- The pre-existing regression test `M5 local style edits on a linked instance survive unrelated master updates` in `tests/m5-ops-pack.test.mjs` now passes. Targeted run: 11/11 PASS (`test-results/automation-m5-local-override.log`).
- Build and complete unit regression initiated; see `test-results/automation-m5-build.log` and `test-results/automation-m5-full-unit.log` for actual results. Browser GUI not yet verified. R2-R6 remain incomplete.
- Existing uncommitted work preserved; no reset, clean, commit, push, or deployment.

- Final results for this slice: build PASS (151 JavaScript modules), full unit suite PASS (522/522), targeted M5 PASS (11/11). Browser `node tests/e2e-component-content.mjs` FAILED before test execution because `playwright` cannot be resolved (`MODULE_NOT_FOUND`); see `test-results/automation-m5-browser.log`. This is not a GUI acceptance pass.
