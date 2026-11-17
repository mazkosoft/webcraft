# Webcraft M0｜BUG-M0-01 修复与复验报告

> 日期：2026-11-17
> 基准：`refactor/m0-baseline` 的 `df27e20`
> 修复工作分支：`fix/m0-01-selection-null`
> 范围：仅修复 HTML 编辑工作区“空选中状态发布导致文字修改失败”的异常；不声明 M1–M7 已完成。

## 一、故障复现与根因

先前 M0 验收（见 [M0_ACCEPTANCE_REVIEW.md](M0_ACCEPTANCE_REVIEW.md)）中，在导入 A 样例、通过图层面板选中 `h1`、修改右侧文字后点击“应用”时，界面报错：

```text
Cannot read properties of null (reading 'ancestors')
```

根因位于 `src/dom-workspace.js` 的 `publishCurrentTarget()`：当 `lastSelectionInfo === null` 且 `selected = []`，表达式 `lastSelectionInfo?.selector === selected[0]` 两端均为 `undefined`，条件意外为 `true`，随后读取 `lastSelectionInfo.ancestors` 发生空引用异常。提交期间发生的选中状态变化因此阻断了后续编辑链路。

**修复：** 在 `src/designer-context.js` 增加纯函数 `selectionAncestors(info, keys)`，仅当元数据存在、恰好选中一个对象且 selector 匹配时返回祖先路径；否则一律返回空数组。工作区使用该函数发布当前编辑目标，避免把无选择误认为有效目标。

## 二、独立的测试脚本问题

初版 CDP 验收脚本直接点击元素屏幕坐标，没有先将右侧属性面板内的“应用”按钮滚入视口，导致按钮并未收到鼠标事件。该脚本错误与生产代码的空引用异常是两个不同的问题。

已更新 `tests/m0-acceptance-browser.mjs`：鼠标操作之前先滚动目标到视口内，校验真实命中对象，再派发浏览器鼠标事件；**没有靠直接调用 `.click()` 绕过 UI 来判定通过**。

另发现旧 `scripts/source-server.mjs` 最多保留 8 个预览服务会话，闲置清理时间为 30 分钟。连续测试若强制终止浏览器而不关闭文档，会遗留会话，导致后续 Chrome/Edge 预览停留在 `about:blank`，表现出大量连带超时。现在验收脚本在 `finally` 中尝试正常关闭编辑文档，等待 `DELETE /api/source-project/:id` 释放会话；本轮也重新启动干净的 Node 测试服务器。**该测试清理不等于产品层面已彻底解决异常断线的会话回收风险**，保留为 `M0-RISK-07`。

## 三、修复后的真实验证

| 检查项 | 结果 | 说明 |
|---|---|---|
| `npm.cmd test` | **PASS，222/222** | 新增 2 项空选中/匹配祖先路径单元测试 |
| `npm.cmd run build` | **PASS** | 现有构建流程成功 |
| Chrome CDP 真实 GUI | **PASS，15/15** | 新建、导入、选中标题、属性栏修改、撤销/重做、保存/恢复、备份下载和重导入、静态 ZIP 导出、三页面切换、外部脚本默认关闭 |
| Edge CDP 真实 GUI | **PASS，15/15** | 与 Chrome 同一套脚本，使用干净且可释放的预览会话 |
| 纯静态网站 ZIP | **PASS** | 解压导出的 ZIP，`index.html` 中确认存在修改后标题 `M0 验收测试标题` |
| `git diff --check` | 待提交前确认 | 必须通过再提交 |
| Firefox GUI | **BLOCKED** | 当前 Windows 环境未定位到 Firefox |
| 真实设计师五步观察 / 操作录屏 | **NOT_RUN** | 自动化截图和操作日志不等于真人 UX 评审或连续录屏 |

注意：某次重用同一个测试服务器后 Edge 出现 14/15 或 5/15，这些测试失败与预览会话泄漏相关。使用新启动服务器并由脚本释放会话后，Chrome 和 Edge 均为 15/15。保留这个环境限制的说明，不做虚假的“跨浏览器永久稳定”结论。

## 四、关键视觉证据

- [修复后选中并修改标题的编辑器画面（Edge）](m0-fix-edited-edge.png)
- [修复后的静态网站导出界面（Edge）](m0-fix-export-edge.png)
- 运行生成的报告：`test-results/m0-acceptance/interactive-report.json`（忽略提交，执行测试可重建）
- 自动复现命令：

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run dev
# 在另一终端，使用对应本地服务器端口
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:4173'
node tests/m0-acceptance-browser.mjs
# Edge 可使用 WEBCRAFT_CHROME 指定 msedge.exe 的完整路径
```

## 五、M0 验收状态和后续边界

**BUG-M0-01：已修复、通过 Chrome/Edge 的目标链路验证，待代码审查合并。**

本次只解决造成 M0 操作检查失败的已确认空值错误，不含工作区整体 UI 重做、静态化架构改造或统一对象模型。

M0 的源码基线、三套样例、需求追踪矩阵可复用；**完整 M0 验收仍有录屏/真实用户操作观察与 Firefox 范围未覆盖**。原有架构风险（双引擎、静态部署依赖、iframe 沙箱组合等）依然存在，应按后续里程碑或安全审计处理，不能因本次 BUG 已修复就标为已解决。

**合并建议：** 将本修复 PR 审查后合并至 `refactor/m0-baseline`，不要直接提交 `main`；最后由独立验收者在合并后的实际 SHA 上再次执行验收。
