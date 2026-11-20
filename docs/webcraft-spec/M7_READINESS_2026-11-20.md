# Webcraft · M7 发布前质量与开放发布门禁

日期：2026-11-20
工作区：本机 `M:\git clone\webcraft`
状态：**M7 进行中，不是正式公开发布签收**。

## 本轮纵向切片：M7-02 键盘 / 弹窗 / 窄屏可靠性

### 已落实到真实产品
- 项目首页的 `hidden` 优先于小屏媒体查询；在 600px 宽工作区中不允许后台首页重新显示。
- 首页主操作和 HTML 粘贴弹窗具有明确的 `:focus-visible` 轮廓。
- HTML 导入和发布弹窗使用 `aria-labelledby`，HTML 源码输入有明确可访问名称。
- 最近项目容器使用匹配真实动态子元素的 `role=group`，不再声明有不符合规范的 `role=list` 直接子项。
- 七阶段真实引导打开后将焦点移到当前步骤标题，步骤标题提供 `aria-live=polite`；可通过 Shift+Tab 找到隐藏引导按钮，关闭后返回入口控件。保留引导进度与原真实工程。

### 构建门禁
- 将 `scripts/build.mjs` 中的历史手动模块名单替换为完整遍历，自动 `node --check` 校验 `src`、`scripts` 下所有 `.js/.mjs`，本轮 **139 个生产 JavaScript 模块全部通过**，并继续输出原先的 `dist/index.html`、`dist/m1-migration.html`、`dist/src`。
- 不自动更改项目版本号、项目存储格式、Git 分支或发布 URL。

### 真浏览器可复验
```powershell
cd 'M:\git clone\webcraft'
$env:PORT='48135'; node scripts/server.mjs
# 另开终端：M7 定向验证
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:48135'
$env:WEBCRAFT_TEST_ONLY='M7 keyboard'
node tests/blank-canvas-ui.mjs
# Edge: 再设置 WEBCRAFT_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
# 全量回归: 删除 WEBCRAFT_TEST_ONLY 再运行
node --test --test-concurrency=1 'tests/*.test.mjs'
node scripts/build.mjs
```

## 发布阻断项与不应过度承诺的功能

| M7 子任务 | 当前状态 | 下一步发布门禁 |
|---|---|---|
| M7-01 无编程新手 + 熟悉 PS/AI 的设计师实际试用 | 未完成 | 使用 3 页真实站点，记录无法继续的操作与耗时；不能用自动浏览器脚本代替 |
| M7-02 Chrome / Edge GUI 与窄屏 / 键盘 | 本轮自动回归 | Firefox、真实屏幕阅读器、不同缩放 / 高对比度、端到端性能仍未全面验收 |
| M7-03 代码输入、安全、第三方许可证 | 部分完成 | 敏感导出扫描与跨源脚本测试已覆盖部分；公开许可证和第三方素材授权尚未签收。当前 package 是 private，仓库根目录无 LICENSE，不得自称已开源 |
| M7-04 真实线上部署与连续更新 | 未完成 | 需实际经用户授权的网站发布、线上 URL/移动端回读验证，不能把网站 ZIP 导出算作已上线 |

## 观察到的界面风险（非自动化失败）

以最新全流程 Chrome 截图 `test-results/ui-blank-canvas/chrome/03-new.png` 观察：空白编辑工作区仍有较密集的左右属性与技术区，部分禁用控件文字偏小、背景对比弱。虽不影响本轮脚本通过，仍建议在 M7-01 用户测试中重点观察首次使用者是否能找到插入内容、保存项目、网站发布及撤销。不要未经验证直接重做布局，以免破坏成熟编辑流程。

## 证据与限制
- `tests/blank-canvas-ui.mjs` 中新增 M7 真实浏览器案例，覆盖初始键盘 Tab 焦点、输入/发布对话框名称、600px 宽隐藏首页与引导焦点返回。
- Chrome 全流程日志：`test-results/m7-full-chrome-20261120.log`。
- Edge 全流程日志：`test-results/m7-full-edge-20261120.log`。
- 单元测试、完整构建以最终命令及日志为准；未手工修改用户已有项目和图片，没有执行部署或 Git push。

**签收结论：** M7-02 的这一片质量修复可单独回归和审查；M7 全阶段仍需用户任务、浏览器矩阵、公开许可证与真实部署验收。

## 同日第二批修复：M7-02 窄屏窗口

- 用真实浏览器测量确认 390px 宽下原版四栏实际需要约 534px、画布 180px 且右侧属性越界，属于功能可达性问题，而不只是观感问题。
- 已加入 650px 以下窄屏左右临时抽屉；可通过 UI 访问真实图层、文件和属性面板，支持 Escape 关闭及焦点恢复、短窗口属性滚动。不会污染桌面布局存储，视口恢复宽度后原停靠区域恢复。
- Chrome、Edge 的全套 GUI 各 **64/64 PASS**；单元 **478/478 PASS**；生产构建 **139 JS 语法检查 PASS**。专项技术与测试数据详见 [M7 窄屏工作区验收](M7_NARROW_WORKSPACE_2026-11-20.md) 和仓库根目录 `VALIDATION.md`。
- **仍不能视为 M7 全部完成：** 未进行真实手机触摸、Firefox、屏幕阅读器和人工用户试用；外网托管与材料许可证尚未签收。

## 同日第三批修复：M7-02 工具入口与对话框联动

- 已通过真实 M6 引导复现并修复：390px 窄屏下“打开布局工具”曾只激活属性页签，不会展开右侧属性抽屉；现在 `workspace.showPanel('properties')` 会同时展开真实面板，不触碰工程源数据和桌面尺寸设置。
- 点击宿主编辑器顶部工具栏会关闭抽屉；但从 `document.body` 挂载的独立取色器或其他对话框交互，**不会**误关闭当前属性栏。
- Chrome、Edge 完整 GUI **64/64 PASS × 2**；全量单元 **478/478 PASS**；构建 **PASS（139 个 JS 模块）**。详见 [M7 工具入口与独立弹窗验收](M7_PANEL_ACCESSIBILITY_2026-11-20.md) 和根目录 `VALIDATION.md`。
- 本机无 Firefox 可执行程序，**Firefox 验收仍是明确未完成项**，不把 Chrome/Edge 的结果替代 Firefox 结果。
