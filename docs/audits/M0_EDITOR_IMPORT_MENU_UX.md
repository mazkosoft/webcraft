# Webcraft M0｜编辑器内导入入口缺失可见文字（BUG-M0-IMPORT-01）

- 日期：2026-11-17
- 基线：`test/m0-compact-ux-20261117` / `7a21da5`
- 本轮分支：`test/m0-editor-import-ux-20261117`
- 用户现场反馈：导出网站 ZIP 后，找不到方便的导入入口；认为必须返回项目首页，操作不便
- 范围：**M0 现有入口的可发现性缺陷 + 自动化基线**；不提前开发 ZIP 直接导入 / 新原生工程格式 / 完整文件菜单重构

## 调查事实

1. 当前 HTML 工作台在 `src/source-ui.js` 中提供 `#source-new`，点击前会尝试保存现有项目，随后触发 `#source-folder` 的浏览器文件夹选择器。按钮被移到左上角「文件」下拉菜单；**无需关闭当前编辑器回到首页**。
2. `src/desktop-workflow.js` 的 `integrateDesktopWorkflow()` 将包括 `#source-new` 在内的原头部按钮转换成图标-only（`innerHTML=icon(...)`），通过 `title`/`aria-label` 补足无障碍名称。
3. 但图标-only 的 `#source-new` 随后被移动进文件菜单；**菜单视觉只剩一个小文件夹图标，没有可见文字**。完整截图实测确认：项目菜单中“新建文档”之后出现一个看不懂的文件夹图标行。
4. 当前 `#source-folder` 是 `webkitdirectory=true` 的目录选择器。它导入**已解压的网站文件夹**，不支持直接选择网站 `.zip`。顶部「导出网站 ZIP」属于静态站点交付，不等于原生工程备份；JSON 工程备份使用「打开项目备份」入口。
5. 上述混淆既有缺失的文字标签，又有导入格式差异；不能只靠既有导出流程成功就认为导入 UX 已合格。

## 本次 M0 最小修复

在 `src/source-ui.js` 完成菜单移动后，针对 `#source-new` 恢复：
- 可见文字：**「导入网站文件夹…」**
- `aria-label`：**「导入网站文件夹」**
- `title`：明确说明需要选择已解压 HTML 网站文件夹；ZIP 需先解压
- 移除只适用于原顶部图标按钮的 `workflow-icon` class；保留原来点击处理、保存、权限和导入语义

保留原有的菜单搬移源码调用，以兼容既有结构契约单元测试；**没有增加直接 ZIP 解析或修改数据模型**。

## 自动化验证

`tests/m0-acceptance-browser.mjs` 增加可选的 `WEBCRAFT_EDITOR_FOLDER_IMPORT=1` 场景，在原有 FIX-A/B/C 验收后：

1. 真实点击编辑器左上角「文件」菜单；从主页面实际截图，并校验可见菜单文字/ARIA 标签/ZIP 提示。
2. 使用真实点击触发菜单里的 `#source-new`。为避免控制系统原生文件对话框，测试**临时拦截隐藏文件夹 input 的 click** 并计数；验证在未提供任何选择时，原项目名字/当前页面/预览 URL 不发生替换，然后恢复 click。
3. 使用 CDP `DOM.setFileInputFiles` 向**同一个隐藏文件夹 input** 直接提供 FIX-B 文件夹；触发浏览器文件输入的真正 change 流程。验证导入新项目 `site-b`，有 `index.html`、`about.html`、`works.html` 三页，iframe DOM 正确显示首页标题。
4. 原有导入编辑、对象选择/多选、修改撤销、保存、JSON 备份、静态网站 ZIP 导出、资源导入和脚本隔离步骤继续执行。

**测试结论**：
- Chrome：**19/19 PASS**
- Edge：**19/19 PASS**
- Node 单元/契约：**223/223 PASS**
- 构建：**PASS**

**测试限制**：未驱动 Windows 原生系统文件夹选择窗口、未实测 OS 级“取消”按钮；第 2 步只证明点击入口而未提供文件时不会主动替换项目。第 3 步验证的是实际浏览器文件输入/change 与应用导入链，不等于直接选择网站 ZIP。

本地截图证据（`test-results` 被 Git 忽略）：
- 修复前：曾运行 `test-results/m0-editor-folder-import-chrome/10-in-editor-file-menu.png`，显示仅有文件夹图标；截图后被下一次同路径测试覆盖。
- 修复后：`test-results/m0-editor-folder-import-chrome/10-in-editor-file-menu.png` 显示「导入网站文件夹…」完整文字。
- Chrome/Edge 输出：`test-results/m0-editor-folder-import-*/interactive-report.json`。

## 后续阶段与验收边界

- **M0**：保留 BUG-M0-IMPORT-01 的原因、修复证据及用户反馈。五项人工 GUI 整体测试仍 **NOT_RUN**（一次使用反馈不能代替全程录屏和所有任务）。
- **M1**：按照既定路线图，统一项目/页面数据模型及可往返的原生工程导入、保存和导出；不能把“发布网站 ZIP”当成无损工程备份。
- **M2**：在专业工作区与全局文件菜单整理阶段统一“打开工程 / 导入网页 / 导出网站”的命名、位置与含义。
- **后续正式导入能力规划**：评估“直接选择网站 ZIP（无需手动解压）”的需求、数据安全限制和测试，纳入对应任务/ADR；**尚未实现，不能标记 PASS**。
- 用户已接受 Chrome/Edge 作为必须支持的浏览器，Zen/Firefox 不再是 M0 阻塞项。
- 保持 Draft PR，不修改 `main`，不提前进入 M1。

## 复测命令

```powershell
# 在 M:\git clone\webcraft 目录中，打开新终端
$env:PORT='43160'
node scripts/server.mjs

# 在另一个终端（Chrome）
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:43160'
$env:WEBCRAFT_EDITOR_FOLDER_IMPORT='1'
$env:WEBCRAFT_TEST_OUTPUT_DIR='test-results/m0-editor-folder-import-chrome'
node tests/m0-acceptance-browser.mjs

# Edge
$env:WEBCRAFT_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$env:WEBCRAFT_TEST_OUTPUT_DIR='test-results/m0-editor-folder-import-edge'
node tests/m0-acceptance-browser.mjs
```
